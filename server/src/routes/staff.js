import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Member } from '../models/Member.js';
import { Attendance } from '../models/Attendance.js';
import { Payment } from '../models/Payment.js';
import { StaffSalaryLog } from '../models/StaffSalaryLog.js';
import { Expense } from '../models/Expense.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { recordAudit } from '../utils/audit.js';
import { getMonthRangeIST } from '../utils/time.js';

const router = express.Router();

// Lightweight trainer list for dropdowns (all staff roles)
router.get('/trainers', authenticate, authorize('owner', 'manager', 'receptionist', 'trainer'), async (_req, res, next) => {
  try {
    const trainers = await User.find({ role: 'trainer', isActive: true })
      .select('name email phone shift shiftStart shiftEnd designation')
      .sort({ name: 1 })
      .lean();
    res.json({ trainers });
  } catch (err) {
    next(err);
  }
});

router.get('/', authenticate, authorize('owner', 'manager', 'receptionist', 'trainer'), async (req, res, next) => {
  try {
    const filter = { role: { $ne: 'member' } };
    if (req.query.role) filter.role = req.query.role;
    if (req.user.role === 'trainer') filter._id = req.user._id;

    const staff = await User.find(filter)
      .select(req.user.role === 'receptionist' ? '-salary -commissionRate' : '')
      .sort({ createdAt: -1 })
      .lean();

    const memberCounts = await Member.aggregate([
      { $match: { assignedTrainer: { $ne: null }, status: { $ne: 'inactive' } } },
      { $group: { _id: '$assignedTrainer', count: { $sum: 1 } } },
    ]);
    const countMap = Object.fromEntries(memberCounts.map((c) => [String(c._id), c.count]));

    const enriched = staff.map((s) => ({
      ...s,
      assignedMembersCount: countMap[String(s._id)] || 0,
    }));

    res.json({ staff: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2),
      email: z.string().email(),
      phone: z.string().optional().default(''),
      password: z.string().min(6),
      role: z.enum(['owner', 'manager', 'receptionist', 'trainer']),
      designation: z.string().optional().default(''),
      shift: z.enum(['Morning', 'Evening', 'Full Day', 'Custom']).optional().default('Full Day'),
      shiftStart: z.string().optional().default('06:00'),
      shiftEnd: z.string().optional().default('21:00'),
      salary: z.coerce.number().min(0).optional().default(0),
      commissionRate: z.coerce.number().min(0).max(100).optional().default(0),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid staff details' });
    }
    if (parsed.data.role === 'owner' && req.user.role !== 'owner') {
      return res.status(403).json({ message: 'Only an Owner can create another Owner account.' });
    }

    const exists = await User.findOne({ email: parsed.data.email.toLowerCase() });
    if (exists) {
      return res.status(409).json({ message: 'A user with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const created = await User.create({
      ...parsed.data,
      email: parsed.data.email.toLowerCase(),
      passwordHash,
    });

    await recordAudit({
      req,
      action: 'STAFF_CREATED',
      entityType: 'User',
      entityId: created._id,
      details: { name: created.name, role: created.role },
    });

    const safe = created.toObject();
    delete safe.passwordHash;
    res.status(201).json({ staff: safe });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target || target.role === 'member') {
      return res.status(404).json({ message: 'Staff member not found.' });
    }
    if (target.role === 'owner' && req.user.role !== 'owner') {
      return res.status(403).json({ message: 'Only an Owner can modify an Owner account.' });
    }

    const allowedFields = [
      'name',
      'phone',
      'role',
      'isActive',
      'designation',
      'shift',
      'shiftStart',
      'shiftEnd',
      'salary',
      'commissionRate',
    ];
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        if (key === 'role' && req.body.role === 'owner' && req.user.role !== 'owner') {
          return res.status(403).json({ message: 'Only Owner can assign Owner role.' });
        }
        target[key] = req.body[key];
      }
    }
    if (req.body.newPassword && String(req.body.newPassword).length >= 6) {
      target.passwordHash = await bcrypt.hash(String(req.body.newPassword), 10);
    }
    await target.save();

    await recordAudit({
      req,
      action: 'STAFF_UPDATED',
      entityType: 'User',
      entityId: target._id,
      details: { name: target.name, role: target.role, isActive: target.isActive },
    });

    const safe = target.toObject();
    delete safe.passwordHash;
    res.json({ staff: safe });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/overview', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    if (req.user.role === 'trainer' && String(req.user._id) !== req.params.id) {
      return res.status(403).json({ message: 'You can only view your own staff overview.' });
    }
    const staff = await User.findById(req.params.id).lean();
    if (!staff) return res.status(404).json({ message: 'Staff member not found.' });

    const { start, end } = getMonthRangeIST(new Date());
    const [assignedMembers, attendanceLogs, salaryLogs] = await Promise.all([
      Member.find({ assignedTrainer: staff._id }).select('memberCode name phone status expiryDate').lean(),
      Attendance.find({ subjectType: 'staff', userId: staff._id }).sort({ checkInTime: -1 }).limit(30).lean(),
      StaffSalaryLog.find({ staffId: staff._id }).sort({ paidAt: -1 }).limit(12).lean(),
    ]);

    // Calculate commission from completed payments of assigned members this month
    const memberIds = assignedMembers.map((m) => m._id);
    const monthCollectionAgg = memberIds.length
      ? await Payment.aggregate([
          {
            $match: {
              memberId: { $in: memberIds },
              status: 'completed',
              paymentDate: { $gte: start, $lte: end },
            },
          },
          { $group: { _id: null, total: { $sum: '$amountPaid' } } },
        ])
      : [];
    const assignedCollection = monthCollectionAgg[0]?.total || 0;
    const estimatedCommission = Math.round((assignedCollection * (staff.commissionRate || 0)) / 100);

    res.json({
      staff,
      assignedMembers,
      attendanceLogs,
      salaryLogs,
      currentMonthStats: {
        assignedCollection,
        estimatedCommission,
        attendanceDays: attendanceLogs.filter((a) => a.checkInTime >= start && a.checkInTime <= end).length,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/salary', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const staff = await User.findById(req.params.id);
    if (!staff) return res.status(404).json({ message: 'Staff member not found.' });

    const baseSalary = Math.max(0, Number(req.body.baseSalary ?? staff.salary) || 0);
    const commissionAmount = Math.max(0, Number(req.body.commissionAmount) || 0);
    const bonus = Math.max(0, Number(req.body.bonus) || 0);
    const deductions = Math.max(0, Number(req.body.deductions) || 0);
    const netPaid = Math.max(0, baseSalary + commissionAmount + bonus - deductions);
    const month = String(req.body.month || new Date().toISOString().slice(0, 7));

    const log = await StaffSalaryLog.create({
      staffId: staff._id,
      month,
      baseSalary,
      commissionAmount,
      bonus,
      deductions,
      netPaid,
      method: req.body.method || 'bank_transfer',
      notes: req.body.notes || '',
      paidBy: req.user._id,
    });

    if (req.body.recordAsExpense !== false) {
      await Expense.create({
        title: `Salary Payout - ${staff.name} (${month})`,
        category: 'Salaries',
        amount: netPaid,
        date: new Date(),
        vendor: staff.name,
        paymentMethod: req.body.method || 'bank_transfer',
        notes: req.body.notes || `Base: ₹${baseSalary}, Commission: ₹${commissionAmount}`,
        createdBy: req.user._id,
      });
    }

    await recordAudit({
      req,
      action: 'SALARY_PAID',
      entityType: 'StaffSalaryLog',
      entityId: log._id,
      details: { staffName: staff.name, month, netPaid },
    });

    res.status(201).json({ salaryLog: log });
  } catch (err) {
    next(err);
  }
});

export default router;
