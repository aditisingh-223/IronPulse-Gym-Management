import express from 'express';
import { z } from 'zod';
import { Payment } from '../models/Payment.js';
import { BillingCycle } from '../models/BillingCycle.js';
import { Member } from '../models/Member.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { getOrCreateSettings, nextSequence, recordAudit } from '../utils/audit.js';
import { formatReceiptNumber, summarizePayments } from '../utils/billing.js';
import { generateReceiptPDF } from '../utils/pdf.js';
import { syncMemberBillingSummary } from './members.js';

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const method = String(req.query.method || '').trim();
    const status = String(req.query.status || '').trim();
    const search = String(req.query.search || '').trim();

    const query = {};
    if (method) query.method = method;
    if (status) query.status = status;

    if (req.user.role === 'member') {
      const member = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      if (!member) return res.json({ payments: [], pagination: { page: 1, limit, total: 0, totalPages: 1 } });
      query.memberId = member._id;
    } else if (req.user.role === 'trainer') {
      return res.status(403).json({ message: 'Trainers do not have access to billing payments.' });
    } else if (req.query.memberId) {
      query.memberId = req.query.memberId;
    }

    if (search && req.user.role !== 'member') {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const matchedMembers = await Member.find({
        $or: [{ name: regex }, { phone: regex }, { memberCode: regex }],
      })
        .select('_id')
        .lean();
      query.$or = [{ receiptNumber: regex }, { memberId: { $in: matchedMembers.map((m) => m._id) } }];
    }

    const [total, payments] = await Promise.all([
      Payment.countDocuments(query),
      Payment.find(query)
        .populate('memberId', 'memberCode name phone email')
        .populate('invoiceId', 'invoiceNumber planName totalPayable dueAmount status')
        .populate('receivedBy', 'name')
        .populate('cancelledBy', 'name')
        .sort({ paymentDate: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      payments,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/dues', authenticate, authorize('owner', 'manager', 'receptionist'), async (_req, res, next) => {
  try {
    const invoices = await BillingCycle.find({
      status: { $in: ['unpaid', 'partial'] },
      dueAmount: { $gt: 0 },
    })
      .populate('memberId', 'memberCode name phone email status')
      .populate('planId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ dues: invoices });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const schema = z.object({
      memberId: z.string().min(1),
      invoiceId: z.string().optional().nullable(),
      amountPaid: z.coerce.number().positive('Amount must be greater than 0'),
      method: z.enum(['cash', 'upi', 'card', 'razorpay']),
      referenceId: z.string().optional().default(''),
      notes: z.string().optional().default(''),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid payment payload' });
    }

    const data = parsed.data;
    const member = await Member.findById(data.memberId);
    if (!member) return res.status(404).json({ message: 'Member not found.' });

    let invoice = null;
    if (data.invoiceId) {
      invoice = await BillingCycle.findById(data.invoiceId);
    } else {
      invoice = await BillingCycle.findOne({
        memberId: member._id,
        status: { $in: ['unpaid', 'partial'] },
        dueAmount: { $gt: 0 },
      }).sort({ createdAt: -1 });
    }

    if (invoice && data.amountPaid > invoice.dueAmount) {
      return res.status(400).json({
        message: `Payment exceeds remaining due of ₹${invoice.dueAmount.toLocaleString('en-IN')}.`,
      });
    }

    const settings = await getOrCreateSettings();
    const seq = await nextSequence('receiptNextSeq');
    const receiptNumber = formatReceiptNumber(settings.receiptPrefix || 'RCP', seq);

    const payment = await Payment.create({
      receiptNumber,
      memberId: member._id,
      invoiceId: invoice?._id || null,
      amountPaid: data.amountPaid,
      method: data.method,
      referenceId: data.referenceId,
      notes: data.notes || (invoice ? `Dues payment for ${invoice.invoiceNumber}` : 'Direct payment'),
      receivedBy: req.user._id,
    });

    if (invoice) {
      const invPayments = await Payment.find({ invoiceId: invoice._id }).lean();
      const summary = summarizePayments(invoice.totalPayable, invPayments);
      invoice.paidAmount = summary.paidAmount;
      invoice.dueAmount = summary.dueAmount;
      invoice.status = summary.paymentStatus;
      await invoice.save();
    }

    await syncMemberBillingSummary(member._id);

    await recordAudit({
      req,
      action: 'PAYMENT_RECORDED',
      entityType: 'Payment',
      entityId: payment._id,
      details: {
        receiptNumber,
        memberCode: member.memberCode,
        amountPaid: payment.amountPaid,
        method: payment.method,
      },
    });

    const populated = await Payment.findById(payment._id)
      .populate('memberId', 'memberCode name phone')
      .populate('invoiceId', 'invoiceNumber planName totalPayable dueAmount status')
      .lean();

    res.status(201).json({ payment: populated });
  } catch (err) {
    next(err);
  }
});

// Payments are NEVER deleted, only cancelled with a mandatory reason
router.post('/:id/cancel', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 3) {
      return res.status(400).json({ message: 'A cancellation reason (at least 3 characters) is required.' });
    }

    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ message: 'Payment receipt not found.' });
    if (payment.status === 'cancelled') {
      return res.status(400).json({ message: 'This payment is already cancelled.' });
    }

    payment.status = 'cancelled';
    payment.cancelReason = reason;
    payment.cancelledAt = new Date();
    payment.cancelledBy = req.user._id;
    await payment.save();

    if (payment.invoiceId) {
      const invoice = await BillingCycle.findById(payment.invoiceId);
      if (invoice) {
        const invPayments = await Payment.find({ invoiceId: invoice._id }).lean();
        const summary = summarizePayments(invoice.totalPayable, invPayments);
        invoice.paidAmount = summary.paidAmount;
        invoice.dueAmount = summary.dueAmount;
        invoice.status = summary.paymentStatus;
        await invoice.save();
      }
    }

    await syncMemberBillingSummary(payment.memberId);

    await recordAudit({
      req,
      action: 'PAYMENT_CANCELLED',
      entityType: 'Payment',
      entityId: payment._id,
      details: { receiptNumber: payment.receiptNumber, reason, amountPaid: payment.amountPaid },
    });

    const updated = await Payment.findById(payment._id)
      .populate('memberId', 'memberCode name phone')
      .populate('invoiceId', 'invoiceNumber planName totalPayable dueAmount status')
      .populate('cancelledBy', 'name')
      .lean();

    res.json({ payment: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/receipt', authenticate, async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id).lean();
    if (!payment) return res.status(404).json({ message: 'Receipt not found.' });

    if (req.user.role === 'member') {
      const member = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      if (!member || String(member._id) !== String(payment.memberId)) {
        return res.status(403).json({ message: 'Access denied.' });
      }
    } else if (req.user.role === 'trainer') {
      return res.status(403).json({ message: 'Trainers cannot access payment receipts.' });
    }

    const [member, invoice, settings] = await Promise.all([
      Member.findById(payment.memberId).lean(),
      payment.invoiceId ? BillingCycle.findById(payment.invoiceId).lean() : null,
      getOrCreateSettings(),
    ]);

    const pdfBuffer = await generateReceiptPDF({ payment, member, invoice, settings });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${payment.receiptNumber}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

export default router;
