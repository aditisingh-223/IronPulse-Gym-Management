import express from 'express';
import { Feedback } from '../models/Feedback.js';
import { Member } from '../models/Member.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === 'member') {
      const member = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      if (!member) return res.json({ items: [] });
      query.memberId = member._id;
    } else if (req.query.status) {
      query.status = req.query.status;
    }

    const items = await Feedback.find(query)
      .populate('memberId', 'memberCode name phone')
      .populate('respondedBy', 'name role')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, async (req, res, next) => {
  try {
    let memberId = req.body.memberId;
    if (req.user.role === 'member') {
      const member = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      if (!member) return res.status(404).json({ message: 'Member profile not found.' });
      memberId = member._id;
    }
    if (!memberId) return res.status(400).json({ message: 'Member is required.' });
    if (!req.body.subject || !req.body.message) {
      return res.status(400).json({ message: 'Subject and message are required.' });
    }

    const item = await Feedback.create({
      memberId,
      category: req.body.category || 'Suggestion',
      rating: Math.min(5, Math.max(1, Number(req.body.rating) || 5)),
      subject: req.body.subject,
      message: req.body.message,
    });
    const populated = await Feedback.findById(item._id)
      .populate('memberId', 'memberCode name phone')
      .lean();
    res.status(201).json({ item: populated });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/respond', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const item = await Feedback.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Feedback item not found.' });
    if (req.body.status) item.status = req.body.status;
    if (req.body.response !== undefined) item.response = req.body.response;
    item.respondedBy = req.user._id;
    item.respondedAt = new Date();
    await item.save();

    const populated = await Feedback.findById(item._id)
      .populate('memberId', 'memberCode name phone')
      .populate('respondedBy', 'name role')
      .lean();
    res.json({ item: populated });
  } catch (err) {
    next(err);
  }
});

export default router;
