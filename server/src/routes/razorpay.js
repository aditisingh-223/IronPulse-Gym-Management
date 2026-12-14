import express from 'express';
import crypto from 'crypto';
import { authenticate } from '../middleware/auth.js';
import { env, isRazorpayTestMode } from '../config/env.js';
import { Member } from '../models/Member.js';
import { Plan } from '../models/Plan.js';
import { BillingCycle } from '../models/BillingCycle.js';
import { Payment } from '../models/Payment.js';
import { getOrCreateSettings, nextSequence, recordAudit } from '../utils/audit.js';
import { calculatePlanBilling, formatReceiptNumber, summarizePayments } from '../utils/billing.js';
import { calculateRenewalDates } from '../utils/time.js';
import { syncMemberBillingSummary } from './members.js';

const router = express.Router();
const TEST_SECRET = 'ironpulse_razorpay_test_mode_secret';

router.get('/config', authenticate, (_req, res) => {
  const testMode = isRazorpayTestMode();
  res.json({
    isTestMode: testMode,
    keyId: testMode ? 'rzp_test_ironpulse_demo' : env.razorpayKeyId,
    currency: 'INR',
  });
});

router.post('/create-order', authenticate, async (req, res, next) => {
  try {
    const amountInr = Number(req.body.amount);
    if (!amountInr || amountInr <= 0) {
      return res.status(400).json({ message: 'Valid payment amount in INR is required.' });
    }
    const amountPaise = Math.round(amountInr * 100);
    const testMode = isRazorpayTestMode();

    if (testMode) {
      const orderId = `order_test_${crypto.randomBytes(6).toString('hex')}`;
      return res.json({
        isTestMode: true,
        orderId,
        amount: amountPaise,
        amountInr,
        currency: 'INR',
        keyId: 'rzp_test_ironpulse_demo',
      });
    }

    // Live Razorpay Order API call via Basic Auth fetch
    const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: `rcpt_${Date.now()}`,
      }),
    });
    const orderData = await rzpRes.json();
    if (!rzpRes.ok) {
      return res.status(400).json({ message: orderData.error?.description || 'Failed to create Razorpay order.' });
    }

    res.json({
      isTestMode: false,
      orderId: orderData.id,
      amount: orderData.amount,
      amountInr,
      currency: 'INR',
      keyId: env.razorpayKeyId,
    });
  } catch (err) {
    next(err);
  }
});

// Helper used by Test Mode checkout simulation & verification
router.post('/verify', authenticate, async (req, res, next) => {
  try {
    const {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      memberId,
      invoiceId,
      renewPlanId,
      amountInr,
      simulateTestSuccess,
    } = req.body;

    if (!razorpayOrderId) {
      return res.status(400).json({ message: 'Razorpay order ID is required.' });
    }

    let resolvedMemberId = memberId;
    if (req.user.role === 'member') {
      const m = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      if (!m) return res.status(404).json({ message: 'Member profile not found.' });
      resolvedMemberId = m._id;
    }

    const member = await Member.findById(resolvedMemberId);
    if (!member) return res.status(404).json({ message: 'Member not found.' });

    const testMode = isRazorpayTestMode();
    let paymentId = razorpayPaymentId || `pay_test_${crypto.randomBytes(6).toString('hex')}`;
    let signature = razorpaySignature || '';

    if (testMode) {
      if (simulateTestSuccess) {
        signature = crypto
          .createHmac('sha256', TEST_SECRET)
          .update(`${razorpayOrderId}|${paymentId}`)
          .digest('hex');
      }
      const expected = crypto
        .createHmac('sha256', TEST_SECRET)
        .update(`${razorpayOrderId}|${paymentId}`)
        .digest('hex');
      if (signature !== expected) {
        return res.status(400).json({ message: 'Razorpay Test Mode signature verification failed.' });
      }
    } else {
      const expected = crypto
        .createHmac('sha256', env.razorpayKeySecret)
        .update(`${razorpayOrderId}|${paymentId}`)
        .digest('hex');
      if (signature !== expected) {
        return res.status(400).json({ message: 'Invalid Razorpay signature.' });
      }
    }

    const settings = await getOrCreateSettings();
    let invoice = invoiceId ? await BillingCycle.findById(invoiceId) : null;
    const paidAmount = Math.max(1, Number(amountInr) || 0);

    // If renewing a plan via Razorpay
    if (renewPlanId) {
      const plan = await Plan.findById(renewPlanId);
      if (!plan) return res.status(404).json({ message: 'Plan not found.' });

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
        includeJoiningFee: false,
      });
      const invSeq = await nextSequence('invoiceNextSeq');
      invoice = await BillingCycle.create({
        invoiceNumber: formatReceiptNumber('INV', invSeq),
        memberId: member._id,
        planId: plan._id,
        planName: plan.name,
        type: 'renewal',
        basePrice: billing.basePrice,
        joiningFee: billing.joiningFee,
        discountAmount: billing.discountAmount,
        totalPayable: billing.totalPayable,
        paidAmount: 0,
        dueAmount: billing.totalPayable,
        status: 'unpaid',
        startDate: dates.startDate,
        expiryDate: dates.expiryDate,
        notes: `Razorpay renewal (${testMode ? 'Test Mode' : 'Live'})`,
        createdBy: req.user._id,
      });

      member.planId = plan._id;
      member.startDate = dates.startDate;
      member.expiryDate = dates.expiryDate;
      member.status = 'active';
      member.frozenUntil = null;
      await member.save();
    } else if (!invoice) {
      invoice = await BillingCycle.findOne({
        memberId: member._id,
        status: { $in: ['unpaid', 'partial'] },
        dueAmount: { $gt: 0 },
      }).sort({ createdAt: -1 });
    }

    const rcpSeq = await nextSequence('receiptNextSeq');
    const receiptNumber = formatReceiptNumber(settings.receiptPrefix || 'RCP', rcpSeq);

    const payment = await Payment.create({
      receiptNumber,
      memberId: member._id,
      invoiceId: invoice?._id || null,
      amountPaid: paidAmount,
      method: 'razorpay',
      referenceId: paymentId,
      razorpayOrderId,
      razorpaySignature: signature,
      isTestMode: testMode,
      receivedBy: req.user._id,
      notes: testMode ? 'Razorpay Test Mode Payment' : 'Razorpay Online Payment',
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
      action: 'RAZORPAY_PAYMENT_VERIFIED',
      entityType: 'Payment',
      entityId: payment._id,
      details: { receiptNumber, paidAmount, isTestMode: testMode, razorpayOrderId },
    });

    res.status(201).json({ payment, invoice, isTestMode: testMode });
  } catch (err) {
    next(err);
  }
});

export default router;
