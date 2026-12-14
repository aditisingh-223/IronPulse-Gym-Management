import express from 'express';
import { z } from 'zod';
import { Plan } from '../models/Plan.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

const planSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional().default(''),
  price: z.coerce.number().min(0),
  durationDays: z.coerce.number().int().min(1),
  joiningFee: z.coerce.number().min(0).optional().default(0),
  discount: z.coerce.number().min(0).optional().default(0),
  discountType: z.enum(['flat', 'percent']).optional().default('flat'),
  features: z.array(z.string()).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const filter = req.query.activeOnly === 'true' ? { isActive: true } : {};
    const plans = await Plan.find(filter).sort({ durationDays: 1, price: 1 }).lean();
    res.json({ plans });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const parsed = planSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid plan data' });
    }
    const plan = await Plan.create(parsed.data);
    await recordAudit({
      req,
      action: 'PLAN_CREATED',
      entityType: 'Plan',
      entityId: plan._id,
      details: { name: plan.name, price: plan.price, durationDays: plan.durationDays },
    });
    res.status(201).json({ plan });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const parsed = planSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid plan data' });
    }
    const plan = await Plan.findByIdAndUpdate(req.params.id, parsed.data, { new: true });
    if (!plan) return res.status(404).json({ message: 'Plan not found.' });
    await recordAudit({
      req,
      action: 'PLAN_UPDATED',
      entityType: 'Plan',
      entityId: plan._id,
      details: { name: plan.name, price: plan.price, durationDays: plan.durationDays },
    });
    res.json({ plan });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/toggle', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const plan = await Plan.findById(req.params.id);
    if (!plan) return res.status(404).json({ message: 'Plan not found.' });
    plan.isActive = !plan.isActive;
    await plan.save();
    await recordAudit({
      req,
      action: 'PLAN_TOGGLED',
      entityType: 'Plan',
      entityId: plan._id,
      details: { isActive: plan.isActive },
    });
    res.json({ plan });
  } catch (err) {
    next(err);
  }
});

export default router;
