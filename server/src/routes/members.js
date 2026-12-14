import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { z } from 'zod';
import { Member } from '../models/Member.js';
import { User } from '../models/User.js';
import { Plan } from '../models/Plan.js';
import { BillingCycle } from '../models/BillingCycle.js';
import { Payment } from '../models/Payment.js';
import { Attendance } from '../models/Attendance.js';
import { ProgressLog } from '../models/ProgressLog.js';
import { WorkoutPlan } from '../models/WorkoutPlan.js';
import { DietPlan } from '../models/DietPlan.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { getOrCreateSettings, nextSequence, recordAudit } from '../utils/audit.js';
import { calculatePlanBilling, formatReceiptNumber, summarizePayments } from '../utils/billing.js';
import {
  addDaysIST,
  calculateRenewalDates,
  daysUntilExpiryIST,
  endOfDayIST,
  startOfDayIST,
} from '../utils/time.js';

const router = express.Router();

async function generateMemberCode() {
  const count = await Member.countDocuments();
  let seq = count + 1;
  while (true) {
    const code = `IP-${String(seq).padStart(4, '0')}`;
    const exists = await Member.exists({ memberCode: code });
    if (!exists) return code;
    seq += 1;
  }
}

export async function syncMemberBillingSummary(memberId) {
  const latestInvoice = await BillingCycle.findOne({ memberId, status: { $ne: 'cancelled' } })
    .sort({ createdAt: -1 })
    .lean();
  const unpaidAgg = await BillingCycle.aggregate([
    { $match: { memberId, status: { $in: ['unpaid', 'partial'] } } },
    { $group: { _id: null, total: { $sum: '$totalPayable' }, paid: { $sum: '$paidAmount' }, due: { $sum: '$dueAmount' } } },
  ]);

  const summary = unpaidAgg[0] || {
    total: latestInvoice?.totalPayable || 0,
    paid: latestInvoice?.paidAmount || 0,
    due: 0,
  };

  await Member.findByIdAndUpdate(memberId, {
    currentCycleTotal: summary.total,
    currentCyclePaid: summary.paid,
    currentCycleDue: summary.due,
  });
}

router.get('/', authenticate, authorize('owner', 'manager', 'receptionist', 'trainer'), async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 15));
    const search = String(req.query.search || '').trim();
    const statusFilter = String(req.query.status || '').trim();
    const planId = String(req.query.planId || '').trim();
    const trainerId = String(req.query.trainerId || '').trim();

    const now = new Date();
    const todayStart = startOfDayIST(now);
    const in7DaysEnd = endOfDayIST(addDaysIST(now, 7));

    const query = {};
    if (req.user.role === 'trainer') {
      query.assignedTrainer = req.user._id;
    } else if (trainerId) {
      query.assignedTrainer = trainerId;
    }

    if (planId) query.planId = planId;

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: regex }, { phone: regex }, { memberCode: regex }, { email: regex }];
    }

    if (statusFilter === 'active') {
      query.status = 'active';
      query.expiryDate = { $gte: todayStart };
    } else if (statusFilter === 'expiring') {
      query.status = 'active';
      query.expiryDate = { $gte: todayStart, $lte: in7DaysEnd };
    } else if (statusFilter === 'expired') {
      query.$and = [
        ...(query.$and || []),
        { $or: [{ status: 'expired' }, { status: 'active', expiryDate: { $lt: todayStart } }] },
      ];
    } else if (statusFilter === 'frozen') {
      query.status = 'frozen';
    } else if (statusFilter === 'inactive') {
      query.status = 'inactive';
    } else if (statusFilter === 'dues') {
      query.currentCycleDue = { $gt: 0 };
    }

    const [total, members] = await Promise.all([
      Member.countDocuments(query),
      Member.find(query)
        .populate('planId', 'name price durationDays')
        .populate('assignedTrainer', 'name phone')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    const enriched = members.map((m) => {
      const daysRemaining = daysUntilExpiryIST(m.expiryDate, now);
      const effectiveStatus =
        m.status === 'active' && daysRemaining !== null && daysRemaining < 0 ? 'expired' : m.status;
      return { ...m, daysRemaining, effectiveStatus };
    });

    res.json({
      members: enriched,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.id)
      .populate('planId')
      .populate('assignedTrainer', 'name email phone shift')
      .lean();
    if (!member) return res.status(404).json({ message: 'Member not found.' });

    if (req.user.role === 'member') {
      const isOwn =
        String(req.user.memberProfile) === String(member._id) ||
        String(member.userId) === String(req.user._id);
      if (!isOwn) return res.status(403).json({ message: 'Access denied.' });
    }
    if (req.user.role === 'trainer' && String(member.assignedTrainer?._id || member.assignedTrainer) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only view members assigned to you.' });
    }

    const [invoices, payments, attendance, progressLogs, workoutPlans, dietPlans] = await Promise.all([
      BillingCycle.find({ memberId: member._id }).sort({ createdAt: -1 }).lean(),
      Payment.find({ memberId: member._id }).populate('receivedBy', 'name').sort({ paymentDate: -1 }).lean(),
      Attendance.find({ memberId: member._id }).sort({ checkInTime: -1 }).limit(30).lean(),
      ProgressLog.find({ memberId: member._id }).sort({ date: -1 }).limit(20).lean(),
      WorkoutPlan.find({ memberId: member._id }).sort({ createdAt: -1 }).lean(),
      DietPlan.find({ memberId: member._id }).sort({ createdAt: -1 }).lean(),
    ]);

    const qrDataUrl = await QRCode.toDataURL(member.qrCodeToken, { width: 220, margin: 1 });

    res.json({
      member: {
        ...member,
        daysRemaining: daysUntilExpiryIST(member.expiryDate),
        qrDataUrl,
      },
      invoices,
      payments,
      attendance,
      progressLogs,
      workoutPlans,
      dietPlans,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/qr', authenticate, async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.id).lean();
    if (!member) return res.status(404).json({ message: 'Member not found.' });
    if (
      req.user.role === 'member' &&
      String(req.user.memberProfile) !== String(member._id) &&
      String(member.userId) !== String(req.user._id)
    ) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    const qrDataUrl = await QRCode.toDataURL(member.qrCodeToken, { width: 260, margin: 1 });
    res.json({ qrCodeToken: member.qrCodeToken, memberCode: member.memberCode, qrDataUrl });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authenticate,
  authorize('owner', 'manager', 'receptionist'),
  upload.single('photo'),
  async (req, res, next) => {
    try {
      const body = { ...req.body };
      if (typeof body.healthNotes === 'string') {
        try {
          body.healthNotes = JSON.parse(body.healthNotes);
        } catch {
          body.healthNotes = {};
        }
      }

      const schema = z.object({
        name: z.string().min(2),
        phone: z.string().min(8),
        email: z.string().optional().default(''),
        gender: z.enum(['Male', 'Female', 'Other']).optional().default('Male'),
        dob: z.string().optional().nullable(),
        address: z.string().optional().default(''),
        planId: z.string().optional().nullable(),
        assignedTrainer: z.string().optional().nullable(),
        includeJoiningFee: z.union([z.boolean(), z.string()]).optional().default(true),
        customDiscount: z.coerce.number().min(0).optional().default(0),
        amountPaid: z.coerce.number().min(0).optional().default(0),
        paymentMethod: z.enum(['cash', 'upi', 'card', 'razorpay']).optional().default('cash'),
        referenceId: z.string().optional().default(''),
        createPortalLogin: z.union([z.boolean(), z.string()]).optional().default(false),
        portalPassword: z.string().optional().default('Member@123'),
        notes: z.string().optional().default(''),
      });

      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid member data' });
      }

      const data = parsed.data;
      const memberCode = await generateMemberCode();
      const qrCodeToken = `IPQR-${memberCode}-${crypto.randomBytes(6).toString('hex')}`;
      const photo = req.file ? `/uploads/${req.file.filename}` : body.photo || '';

      let plan = null;
      let dates = { startDate: null, expiryDate: null };
      if (data.planId) {
        plan = await Plan.findById(data.planId);
        if (!plan) return res.status(404).json({ message: 'Selected plan not found.' });
        dates = calculateRenewalDates({
          currentStartDate: null,
          currentExpiryDate: null,
          durationDays: plan.durationDays,
        });
      }

      const member = await Member.create({
        memberCode,
        name: data.name,
        phone: data.phone,
        email: data.email.toLowerCase(),
        gender: data.gender,
        dob: data.dob ? new Date(data.dob) : null,
        address: data.address,
        photo,
        qrCodeToken,
        planId: plan?._id || null,
        assignedTrainer: data.assignedTrainer || null,
        startDate: dates.startDate,
        expiryDate: dates.expiryDate,
        status: plan ? 'active' : 'inactive',
        healthNotes: body.healthNotes || {},
        notes: data.notes,
      });

      // Optional portal account
      const shouldCreatePortal =
        data.createPortalLogin === true || data.createPortalLogin === 'true';
      if (shouldCreatePortal && data.email) {
        const existingUser = await User.findOne({ email: data.email.toLowerCase() });
        if (!existingUser) {
          const passwordHash = await bcrypt.hash(data.portalPassword || 'Member@123', 10);
          const portalUser = await User.create({
            name: data.name,
            email: data.email.toLowerCase(),
            phone: data.phone,
            passwordHash,
            role: 'member',
            memberProfile: member._id,
          });
          member.userId = portalUser._id;
          await member.save();
        }
      }

      let invoice = null;
      let payment = null;
      if (plan) {
        const includeJoiningFee =
          data.includeJoiningFee === true || data.includeJoiningFee === 'true';
        const billing = calculatePlanBilling({
          price: plan.price,
          joiningFee: plan.joiningFee,
          discount: plan.discount,
          discountType: plan.discountType,
          includeJoiningFee,
          customDiscount: data.customDiscount,
        });

        const settings = await getOrCreateSettings();
        const invSeq = await nextSequence('invoiceNextSeq');
        const invoiceNumber = formatReceiptNumber('INV', invSeq);

        const paidAmt = Math.min(billing.totalPayable, Math.max(0, Number(data.amountPaid) || 0));
        const dueAmount = Math.max(0, billing.totalPayable - paidAmt);

        invoice = await BillingCycle.create({
          invoiceNumber,
          memberId: member._id,
          planId: plan._id,
          planName: plan.name,
          type: 'new',
          basePrice: billing.basePrice,
          joiningFee: billing.joiningFee,
          discountAmount: billing.discountAmount,
          totalPayable: billing.totalPayable,
          paidAmount: paidAmt,
          dueAmount,
          status: dueAmount === 0 ? 'paid' : paidAmt > 0 ? 'partial' : 'unpaid',
          startDate: dates.startDate,
          expiryDate: dates.expiryDate,
          createdBy: req.user._id,
        });

        if (paidAmt > 0) {
          const rcpSeq = await nextSequence('receiptNextSeq');
          const receiptNumber = formatReceiptNumber(settings.receiptPrefix || 'RCP', rcpSeq);
          payment = await Payment.create({
            receiptNumber,
            memberId: member._id,
            invoiceId: invoice._id,
            amountPaid: paidAmt,
            method: data.paymentMethod,
            referenceId: data.referenceId,
            receivedBy: req.user._id,
            notes: `Initial payment for ${plan.name}`,
          });
        }

        await syncMemberBillingSummary(member._id);
      }

      await recordAudit({
        req,
        action: 'MEMBER_CREATED',
        entityType: 'Member',
        entityId: member._id,
        details: { memberCode: member.memberCode, name: member.name, plan: plan?.name },
      });

      const refreshed = await Member.findById(member._id).populate('planId').lean();
      res.status(201).json({ member: refreshed, invoice, payment });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id',
  authenticate,
  upload.single('photo'),
  async (req, res, next) => {
    try {
      const member = await Member.findById(req.params.id);
      if (!member) return res.status(404).json({ message: 'Member not found.' });

      const isSelfMember =
        req.user.role === 'member' &&
        (String(req.user.memberProfile) === String(member._id) ||
          String(member.userId) === String(req.user._id));

      if (
        !['owner', 'manager', 'receptionist'].includes(req.user.role) &&
        !isSelfMember
      ) {
        return res.status(403).json({ message: 'Permission denied.' });
      }

      const body = { ...req.body };
      if (typeof body.healthNotes === 'string') {
        try {
          body.healthNotes = JSON.parse(body.healthNotes);
        } catch {
          // ignore
        }
      }
      if (typeof body.communicationPrefs === 'string') {
        try {
          body.communicationPrefs = JSON.parse(body.communicationPrefs);
        } catch {
          // ignore
        }
      }

      const selfEditable = ['phone', 'email', 'address', 'communicationPrefs'];
      const staffEditable = [
        'name',
        'phone',
        'email',
        'gender',
        'dob',
        'address',
        'assignedTrainer',
        'healthNotes',
        'communicationPrefs',
        'notes',
      ];

      const allowed = isSelfMember ? selfEditable : staffEditable;
      for (const field of allowed) {
        if (body[field] !== undefined) {
          if (field === 'assignedTrainer' && body[field] === '') {
            member.assignedTrainer = null;
          } else {
            member[field] = body[field];
          }
        }
      }
      if (req.file) {
        member.photo = `/uploads/${req.file.filename}`;
      }

      await member.save();

      await recordAudit({
        req,
        action: 'MEMBER_UPDATED',
        entityType: 'Member',
        entityId: member._id,
        details: { memberCode: member.memberCode, updatedByRole: req.user.role },
      });

      const populated = await Member.findById(member._id)
        .populate('planId')
        .populate('assignedTrainer', 'name phone')
        .lean();
      res.json({ member: populated });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/:id/freeze', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) return res.status(404).json({ message: 'Member not found.' });
    if (member.status === 'inactive') {
      return res.status(400).json({ message: 'Cannot freeze an inactive member.' });
    }

    const days = Math.max(1, Number(req.body.days) || 7);
    const reason = String(req.body.reason || 'Requested by member');
    const extendExpiry = req.body.extendExpiry !== false;

    const startDate = startOfDayIST(new Date());
    const endDate = endOfDayIST(addDaysIST(startDate, days));

    if (extendExpiry && member.expiryDate) {
      member.expiryDate = addDaysIST(member.expiryDate, days);
    }
    member.status = 'frozen';
    member.frozenUntil = endDate;
    member.freezeHistory.push({
      startDate,
      endDate,
      days,
      reason,
      extendedExpiry: extendExpiry,
      createdBy: req.user._id,
    });
    await member.save();

    await recordAudit({
      req,
      action: 'MEMBER_FROZEN',
      entityType: 'Member',
      entityId: member._id,
      details: { days, reason, extendExpiry },
    });

    res.json({ member });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/unfreeze', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) return res.status(404).json({ message: 'Member not found.' });

    const daysLeft = daysUntilExpiryIST(member.expiryDate);
    member.status = daysLeft !== null && daysLeft >= 0 ? 'active' : 'expired';
    member.frozenUntil = null;
    await member.save();

    await recordAudit({
      req,
      action: 'MEMBER_UNFROZEN',
      entityType: 'Member',
      entityId: member._id,
      details: { newStatus: member.status },
    });

    res.json({ member });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) return res.status(404).json({ message: 'Member not found.' });

    const targetStatus = req.body.status;
    if (!['active', 'inactive'].includes(targetStatus)) {
      return res.status(400).json({ message: 'Status must be active or inactive.' });
    }
    if (targetStatus === 'active') {
      const days = daysUntilExpiryIST(member.expiryDate);
      member.status = days !== null && days >= 0 ? 'active' : 'expired';
    } else {
      member.status = 'inactive';
    }
    await member.save();

    await recordAudit({
      req,
      action: targetStatus === 'inactive' ? 'MEMBER_DEACTIVATED' : 'MEMBER_REACTIVATED',
      entityType: 'Member',
      entityId: member._id,
      details: { status: member.status },
    });

    res.json({ member });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/renew', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) return res.status(404).json({ message: 'Member not found.' });

    const planId = req.body.planId || member.planId;
    const plan = await Plan.findById(planId);
    if (!plan) return res.status(404).json({ message: 'Membership plan not found.' });

    const dates = calculateRenewalDates({
      currentStartDate: member.startDate,
      currentExpiryDate: member.expiryDate,
      durationDays: plan.durationDays,
    });

    const billing = calculatePlanBilling({
      price: plan.price,
      joiningFee: plan.joiningFee,
      discount: plan.discount,
      discountType: plan.discountType,
      includeJoiningFee: Boolean(req.body.includeJoiningFee),
      customDiscount: req.body.customDiscount || 0,
    });

    const settings = await getOrCreateSettings();
    const invSeq = await nextSequence('invoiceNextSeq');
    const invoiceNumber = formatReceiptNumber('INV', invSeq);

    const paidAmt = Math.min(billing.totalPayable, Math.max(0, Number(req.body.amountPaid) || 0));
    const dueAmount = Math.max(0, billing.totalPayable - paidAmt);

    const invoice = await BillingCycle.create({
      invoiceNumber,
      memberId: member._id,
      planId: plan._id,
      planName: plan.name,
      type: 'renewal',
      basePrice: billing.basePrice,
      joiningFee: billing.joiningFee,
      discountAmount: billing.discountAmount,
      totalPayable: billing.totalPayable,
      paidAmount: paidAmt,
      dueAmount,
      status: dueAmount === 0 ? 'paid' : paidAmt > 0 ? 'partial' : 'unpaid',
      startDate: dates.startDate,
      expiryDate: dates.expiryDate,
      notes: `Extended from ${dates.extendedFrom}`,
      createdBy: req.user._id,
    });

    let payment = null;
    if (paidAmt > 0) {
      const rcpSeq = await nextSequence('receiptNextSeq');
      const receiptNumber = formatReceiptNumber(settings.receiptPrefix || 'RCP', rcpSeq);
      payment = await Payment.create({
        receiptNumber,
        memberId: member._id,
        invoiceId: invoice._id,
        amountPaid: paidAmt,
        method: req.body.method || 'cash',
        referenceId: req.body.referenceId || '',
        receivedBy: req.user._id,
        notes: `Renewal for ${plan.name}`,
      });
    }

    member.planId = plan._id;
    member.startDate = dates.startDate;
    member.expiryDate = dates.expiryDate;
    member.status = 'active';
    member.frozenUntil = null;
    await member.save();
    await syncMemberBillingSummary(member._id);

    await recordAudit({
      req,
      action: 'MEMBER_RENEWED',
      entityType: 'Member',
      entityId: member._id,
      details: {
        plan: plan.name,
        extendedFrom: dates.extendedFrom,
        newExpiryDate: dates.expiryDate,
        paidAmt,
      },
    });

    const updated = await Member.findById(member._id).populate('planId').lean();
    res.json({ member: updated, invoice, payment, extendedFrom: dates.extendedFrom });
  } catch (err) {
    next(err);
  }
});

export default router;
