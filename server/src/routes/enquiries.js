import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Enquiry } from '../models/Enquiry.js';
import { Member } from '../models/Member.js';
import { User } from '../models/User.js';
import { Plan } from '../models/Plan.js';
import { BillingCycle } from '../models/BillingCycle.js';
import { Payment } from '../models/Payment.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { getOrCreateSettings, nextSequence, recordAudit } from '../utils/audit.js';
import { calculatePlanBilling, formatReceiptNumber } from '../utils/billing.js';
import { calculateRenewalDates } from '../utils/time.js';
import { syncMemberBillingSummary } from './members.js';

const router = express.Router();

const enquirySchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(8),
  email: z.string().optional().default(''),
  source: z.enum(['Walk-in', 'Instagram', 'Google', 'Referral', 'Website', 'Other']).optional().default('Walk-in'),
  interestedPlan: z.string().optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  trialDate: z.string().optional().nullable(),
  trialCompleted: z.boolean().optional().default(false),
  status: z.enum(['New', 'Contacted', 'Trial Scheduled', 'Trial Completed', 'Converted', 'Lost']).optional().default('New'),
  notes: z.string().optional().default(''),
  assignedTo: z.string().optional().nullable(),
});

router.get('/', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const status = String(req.query.status || '').trim();
    const search = String(req.query.search || '').trim();

    const query = {};
    if (status) query.status = status;
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: regex }, { phone: regex }, { email: regex }];
    }

    const [total, enquiries] = await Promise.all([
      Enquiry.countDocuments(query),
      Enquiry.find(query)
        .populate('interestedPlan', 'name price durationDays')
        .populate('assignedTo', 'name')
        .populate('convertedMemberId', 'memberCode name')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      enquiries,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const parsed = enquirySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid enquiry details' });
    }
    const d = parsed.data;
    const enquiry = await Enquiry.create({
      ...d,
      interestedPlan: d.interestedPlan || null,
      assignedTo: d.assignedTo || req.user._id,
      followUpDate: d.followUpDate ? new Date(d.followUpDate) : null,
      trialDate: d.trialDate ? new Date(d.trialDate) : null,
    });

    await recordAudit({
      req,
      action: 'ENQUIRY_CREATED',
      entityType: 'Enquiry',
      entityId: enquiry._id,
      details: { name: enquiry.name, source: enquiry.source },
    });

    const populated = await Enquiry.findById(enquiry._id)
      .populate('interestedPlan', 'name price durationDays')
      .populate('assignedTo', 'name')
      .lean();
    res.status(201).json({ enquiry: populated });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const parsed = enquirySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid enquiry update' });
    }
    const update = { ...parsed.data };
    if (update.interestedPlan === '') update.interestedPlan = null;
    if (update.assignedTo === '') update.assignedTo = null;
    if (update.followUpDate) update.followUpDate = new Date(update.followUpDate);
    if (update.trialDate) update.trialDate = new Date(update.trialDate);

    const enquiry = await Enquiry.findByIdAndUpdate(req.params.id, update, { new: true })
      .populate('interestedPlan', 'name price durationDays')
      .populate('assignedTo', 'name')
      .lean();
    if (!enquiry) return res.status(404).json({ message: 'Enquiry not found.' });

    res.json({ enquiry });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/convert', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) return res.status(404).json({ message: 'Enquiry not found.' });
    if (enquiry.status === 'Converted' && enquiry.convertedMemberId) {
      return res.status(400).json({ message: 'This enquiry is already converted to a member.' });
    }

    const planId = req.body.planId || enquiry.interestedPlan;
    const plan = planId ? await Plan.findById(planId) : null;
    if (!plan) {
      return res.status(400).json({ message: 'Please select a valid membership plan to convert.' });
    }

    const count = await Member.countDocuments();
    let seq = count + 1;
    let memberCode = `IP-${String(seq).padStart(4, '0')}`;
    while (await Member.exists({ memberCode })) {
      seq += 1;
      memberCode = `IP-${String(seq).padStart(4, '0')}`;
    }

    const dates = calculateRenewalDates({
      currentStartDate: null,
      currentExpiryDate: null,
      durationDays: plan.durationDays,
    });

    const member = await Member.create({
      memberCode,
      name: enquiry.name,
      phone: enquiry.phone,
      email: enquiry.email || '',
      qrCodeToken: `IPQR-${memberCode}-${crypto.randomBytes(6).toString('hex')}`,
      planId: plan._id,
      assignedTrainer: req.body.assignedTrainer || null,
      startDate: dates.startDate,
      expiryDate: dates.expiryDate,
      status: 'active',
      notes: enquiry.notes,
    });

    if (req.body.createPortalLogin && member.email) {
      const exists = await User.findOne({ email: member.email.toLowerCase() });
      if (!exists) {
        const portalUser = await User.create({
          name: member.name,
          email: member.email.toLowerCase(),
          phone: member.phone,
          passwordHash: await bcrypt.hash(req.body.portalPassword || 'Member@123', 10),
          role: 'member',
          memberProfile: member._id,
        });
        member.userId = portalUser._id;
        await member.save();
      }
    }

    const billing = calculatePlanBilling({
      price: plan.price,
      joiningFee: plan.joiningFee,
      discount: plan.discount,
      discountType: plan.discountType,
      includeJoiningFee: req.body.includeJoiningFee !== false,
    });

    const settings = await getOrCreateSettings();
    const invSeq = await nextSequence('invoiceNextSeq');
    const paidAmt = Math.min(billing.totalPayable, Math.max(0, Number(req.body.amountPaid) || 0));
    const dueAmt = Math.max(0, billing.totalPayable - paidAmt);

    const invoice = await BillingCycle.create({
      invoiceNumber: formatReceiptNumber('INV', invSeq),
      memberId: member._id,
      planId: plan._id,
      planName: plan.name,
      type: 'new',
      basePrice: billing.basePrice,
      joiningFee: billing.joiningFee,
      discountAmount: billing.discountAmount,
      totalPayable: billing.totalPayable,
      paidAmount: paidAmt,
      dueAmount: dueAmt,
      status: dueAmt === 0 ? 'paid' : paidAmt > 0 ? 'partial' : 'unpaid',
      startDate: dates.startDate,
      expiryDate: dates.expiryDate,
      createdBy: req.user._id,
    });

    let payment = null;
    if (paidAmt > 0) {
      const rcpSeq = await nextSequence('receiptNextSeq');
      payment = await Payment.create({
        receiptNumber: formatReceiptNumber(settings.receiptPrefix || 'RCP', rcpSeq),
        memberId: member._id,
        invoiceId: invoice._id,
        amountPaid: paidAmt,
        method: req.body.method || 'cash',
        receivedBy: req.user._id,
        notes: `Converted from enquiry (${plan.name})`,
      });
    }

    await syncMemberBillingSummary(member._id);

    enquiry.status = 'Converted';
    enquiry.convertedMemberId = member._id;
    await enquiry.save();

    await recordAudit({
      req,
      action: 'ENQUIRY_CONVERTED',
      entityType: 'Enquiry',
      entityId: enquiry._id,
      details: { memberCode: member.memberCode, plan: plan.name },
    });

    res.json({ enquiry, member, invoice, payment });
  } catch (err) {
    next(err);
  }
});

export default router;
