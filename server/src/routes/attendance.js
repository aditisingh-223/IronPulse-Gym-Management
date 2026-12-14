import express from 'express';
import { Attendance } from '../models/Attendance.js';
import { Member } from '../models/Member.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { daysUntilExpiryIST, getISTDateString } from '../utils/time.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const dateString = String(req.query.date || '').trim();
    const subjectType = String(req.query.subjectType || '').trim();
    const search = String(req.query.search || '').trim();

    const query = {};
    if (dateString) query.dateString = dateString;
    if (subjectType) query.subjectType = subjectType;

    if (req.user.role === 'member') {
      const member = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      if (!member) return res.json({ logs: [], pagination: { page: 1, limit, total: 0, totalPages: 1 } });
      query.memberId = member._id;
    } else if (req.user.role === 'trainer') {
      const assigned = await Member.find({ assignedTrainer: req.user._id }).select('_id').lean();
      query.$or = [{ memberId: { $in: assigned.map((m) => m._id) } }, { userId: req.user._id }];
    }

    if (search && req.user.role !== 'member') {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const matchedMembers = await Member.find({
        $or: [{ name: regex }, { phone: regex }, { memberCode: regex }],
      })
        .select('_id')
        .lean();
      query.memberId = { $in: matchedMembers.map((m) => m._id) };
    }

    const [total, logs] = await Promise.all([
      Attendance.countDocuments(query),
      Attendance.find(query)
        .populate('memberId', 'memberCode name phone photo status expiryDate currentCycleDue')
        .populate('userId', 'name role phone')
        .populate('markedBy', 'name')
        .sort({ checkInTime: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      logs,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    next(err);
  }
});

// Quick lookup for attendance check-in bar
router.get('/lookup', authenticate, authorize('owner', 'manager', 'receptionist', 'trainer'), async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ members: [] });
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const members = await Member.find({
      $or: [{ memberCode: regex }, { phone: regex }, { name: regex }, { qrCodeToken: q }],
    })
      .populate('planId', 'name')
      .limit(8)
      .lean();

    const now = new Date();
    res.json({
      members: members.map((m) => ({
        ...m,
        daysRemaining: daysUntilExpiryIST(m.expiryDate, now),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/check-in', authenticate, authorize('owner', 'manager', 'receptionist', 'trainer'), async (req, res, next) => {
  try {
    const { memberId, query, qrToken, method = 'manual' } = req.body;
    let member = null;

    if (memberId) {
      member = await Member.findById(memberId).populate('planId', 'name');
    } else if (qrToken) {
      member = await Member.findOne({ qrCodeToken: String(qrToken).trim() }).populate('planId', 'name');
    } else if (query) {
      const q = String(query).trim();
      const regex = new RegExp(`^${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
      member = await Member.findOne({
        $or: [{ qrCodeToken: q }, { memberCode: regex }, { phone: q }, { name: regex }],
      }).populate('planId', 'name');
    }

    if (!member) {
      return res.status(404).json({ message: 'No matching member found for check-in.' });
    }

    const now = new Date();
    const dateString = getISTDateString(now);
    const daysLeft = daysUntilExpiryIST(member.expiryDate, now);

    let statusAtCheckIn = 'active';
    const warnings = [];

    if (member.status === 'inactive') {
      statusAtCheckIn = 'inactive';
      warnings.push('Membership is inactive.');
    } else if (member.status === 'frozen') {
      statusAtCheckIn = 'frozen';
      warnings.push('Membership is currently frozen.');
    } else if (daysLeft === null || daysLeft < 0 || member.status === 'expired') {
      statusAtCheckIn = 'expired';
      warnings.push(`Membership expired ${daysLeft !== null ? `${Math.abs(daysLeft)} day(s) ago` : ''}.`);
    } else if (daysLeft <= 7) {
      statusAtCheckIn = 'expiring_soon';
      warnings.push(`Plan expires in ${daysLeft} day(s).`);
    }

    if (member.currentCycleDue > 0) {
      warnings.push(`Pending dues: ₹${member.currentCycleDue.toLocaleString('en-IN')}.`);
    }

    const log = await Attendance.create({
      subjectType: 'member',
      memberId: member._id,
      checkInTime: now,
      dateString,
      method: qrToken ? 'qr' : method,
      statusAtCheckIn,
      warningNote: warnings.join(' '),
      markedBy: req.user._id,
    });

    await recordAudit({
      req,
      action: 'MEMBER_CHECK_IN',
      entityType: 'Attendance',
      entityId: log._id,
      details: { memberCode: member.memberCode, method: log.method, statusAtCheckIn },
    });

    const populated = await Attendance.findById(log._id)
      .populate('memberId', 'memberCode name phone photo status expiryDate currentCycleDue')
      .lean();

    res.status(201).json({
      attendance: populated,
      warnings,
      statusAtCheckIn,
      daysRemaining: daysLeft,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/staff-check-in', authenticate, authorize('owner', 'manager', 'receptionist', 'trainer'), async (req, res, next) => {
  try {
    const userId = req.body.userId && ['owner', 'manager'].includes(req.user.role) ? req.body.userId : req.user._id;
    const now = new Date();
    const dateString = getISTDateString(now);

    const existingToday = await Attendance.findOne({
      subjectType: 'staff',
      userId,
      dateString,
      checkOutTime: null,
    });

    if (existingToday && req.body.action === 'checkout') {
      existingToday.checkOutTime = now;
      await existingToday.save();
      return res.json({ attendance: existingToday, action: 'checked_out' });
    }

    const log = await Attendance.create({
      subjectType: 'staff',
      userId,
      checkInTime: now,
      dateString,
      method: 'manual',
      statusAtCheckIn: 'staff',
      markedBy: req.user._id,
    });

    res.status(201).json({ attendance: log, action: 'checked_in' });
  } catch (err) {
    next(err);
  }
});

export default router;
