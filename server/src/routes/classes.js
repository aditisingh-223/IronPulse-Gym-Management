import express from 'express';
import { GymClass } from '../models/GymClass.js';
import { Member } from '../models/Member.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const query = {};
    if (req.query.upcoming === 'true') {
      query.startTime = { $gte: new Date(Date.now() - 2 * 60 * 60 * 1000) };
    }
    if (req.query.category) query.category = req.query.category;

    const classes = await GymClass.find(query)
      .populate('trainerId', 'name phone')
      .populate('bookings.memberId', 'memberCode name phone')
      .populate('waitlist.memberId', 'memberCode name phone')
      .sort({ startTime: 1 })
      .lean();

    const enriched = classes.map((c) => {
      const confirmedBookings = (c.bookings || []).filter((b) => b.status === 'confirmed');
      return {
        ...c,
        confirmedCount: confirmedBookings.length,
        spotsLeft: Math.max(0, c.capacity - confirmedBookings.length),
        waitlistCount: (c.waitlist || []).length,
      };
    });

    res.json({ classes: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    const { title, category, trainerId, startTime, durationMinutes, room, capacity, description } = req.body;
    if (!title || !startTime) {
      return res.status(400).json({ message: 'Class title and start time are required.' });
    }
    const created = await GymClass.create({
      title,
      category: category || 'Strength',
      trainerId: trainerId || req.user._id,
      startTime: new Date(startTime),
      durationMinutes: Number(durationMinutes) || 60,
      room: room || 'Main Studio',
      capacity: Math.max(1, Number(capacity) || 15),
      description: description || '',
    });

    const populated = await GymClass.findById(created._id).populate('trainerId', 'name phone').lean();
    res.status(201).json({ gymClass: populated });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    const updated = await GymClass.findByIdAndUpdate(req.params.id, req.body, { new: true })
      .populate('trainerId', 'name phone')
      .lean();
    if (!updated) return res.status(404).json({ message: 'Class not found.' });
    res.json({ gymClass: updated });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/cancel', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    const gymClass = await GymClass.findById(req.params.id);
    if (!gymClass) return res.status(404).json({ message: 'Class not found.' });
    gymClass.isCancelled = !gymClass.isCancelled;
    await gymClass.save();
    res.json({ gymClass });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/book', authenticate, async (req, res, next) => {
  try {
    const gymClass = await GymClass.findById(req.params.id);
    if (!gymClass) return res.status(404).json({ message: 'Class not found.' });
    if (gymClass.isCancelled) return res.status(400).json({ message: 'This class has been cancelled.' });

    let memberId = req.body.memberId;
    if (req.user.role === 'member') {
      const m = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      if (!m) return res.status(404).json({ message: 'Member profile not found.' });
      memberId = m._id;
    }
    if (!memberId) return res.status(400).json({ message: 'Member is required for booking.' });

    const alreadyBooked = gymClass.bookings.some(
      (b) => String(b.memberId) === String(memberId) && b.status === 'confirmed'
    );
    if (alreadyBooked) {
      return res.status(400).json({ message: 'Member is already booked into this class.' });
    }
    const alreadyWaitlisted = gymClass.waitlist.some((w) => String(w.memberId) === String(memberId));
    if (alreadyWaitlisted) {
      return res.status(400).json({ message: 'Member is already on the waiting list.' });
    }

    const confirmedCount = gymClass.bookings.filter((b) => b.status === 'confirmed').length;
    let outcome = 'booked';

    if (confirmedCount < gymClass.capacity) {
      gymClass.bookings.push({ memberId, status: 'confirmed' });
    } else {
      gymClass.waitlist.push({ memberId });
      outcome = 'waitlisted';
    }
    await gymClass.save();

    await recordAudit({
      req,
      action: outcome === 'booked' ? 'CLASS_BOOKED' : 'CLASS_WAITLISTED',
      entityType: 'GymClass',
      entityId: gymClass._id,
      details: { title: gymClass.title, memberId },
    });

    const populated = await GymClass.findById(gymClass._id)
      .populate('trainerId', 'name phone')
      .populate('bookings.memberId', 'memberCode name phone')
      .populate('waitlist.memberId', 'memberCode name phone')
      .lean();

    res.json({ gymClass: populated, outcome });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/cancel-booking', authenticate, async (req, res, next) => {
  try {
    const gymClass = await GymClass.findById(req.params.id);
    if (!gymClass) return res.status(404).json({ message: 'Class not found.' });

    let memberId = req.body.memberId;
    if (req.user.role === 'member') {
      const m = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      if (!m) return res.status(404).json({ message: 'Member profile not found.' });
      memberId = m._id;
    }

    const bookingIdx = gymClass.bookings.findIndex(
      (b) => String(b.memberId) === String(memberId) && b.status === 'confirmed'
    );

    let promotedMemberId = null;
    if (bookingIdx !== -1) {
      gymClass.bookings[bookingIdx].status = 'cancelled';
      // Auto-promote first person on waitlist
      if (gymClass.waitlist.length > 0) {
        const nextInLine = gymClass.waitlist.shift();
        gymClass.bookings.push({ memberId: nextInLine.memberId, status: 'confirmed' });
        promotedMemberId = nextInLine.memberId;
      }
    } else {
      gymClass.waitlist = gymClass.waitlist.filter((w) => String(w.memberId) !== String(memberId));
    }

    await gymClass.save();

    const populated = await GymClass.findById(gymClass._id)
      .populate('trainerId', 'name phone')
      .populate('bookings.memberId', 'memberCode name phone')
      .populate('waitlist.memberId', 'memberCode name phone')
      .lean();

    res.json({ gymClass: populated, promotedMemberId });
  } catch (err) {
    next(err);
  }
});

export default router;
