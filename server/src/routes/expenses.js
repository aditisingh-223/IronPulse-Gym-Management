import express from 'express';
import { Expense } from '../models/Expense.js';
import { Payment } from '../models/Payment.js';
import { StoreSale } from '../models/StoreSale.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { recordAudit } from '../utils/audit.js';
import { endOfDayIST, getMonthRangeIST, startOfDayIST } from '../utils/time.js';

const router = express.Router();

router.get('/', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const query = {};
    if (req.query.category) query.category = req.query.category;
    if (req.query.from || req.query.to) {
      query.date = {};
      if (req.query.from) query.date.$gte = startOfDayIST(req.query.from);
      if (req.query.to) query.date.$lte = endOfDayIST(req.query.to);
    }

    const expenses = await Expense.find(query)
      .populate('createdBy', 'name')
      .sort({ date: -1 })
      .lean();
    res.json({ expenses });
  } catch (err) {
    next(err);
  }
});

router.get('/profit-summary', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const { start: defaultStart, end: defaultEnd } = getMonthRangeIST(new Date());
    const start = req.query.from ? startOfDayIST(req.query.from) : defaultStart;
    const end = req.query.to ? endOfDayIST(req.query.to) : defaultEnd;

    const [membershipAgg, storeAgg, expenseAgg, categoryBreakdown] = await Promise.all([
      Payment.aggregate([
        { $match: { status: 'completed', paymentDate: { $gte: start, $lte: end } } },
        { $group: { _id: null, total: { $sum: '$amountPaid' } } },
      ]),
      StoreSale.aggregate([
        { $match: { status: 'completed', saleDate: { $gte: start, $lte: end } } },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } },
      ]),
      Expense.aggregate([
        { $match: { date: { $gte: start, $lte: end } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Expense.aggregate([
        { $match: { date: { $gte: start, $lte: end } } },
        { $group: { _id: '$category', total: { $sum: '$amount' } } },
        { $sort: { total: -1 } },
      ]),
    ]);

    const membershipRevenue = membershipAgg[0]?.total || 0;
    const storeRevenue = storeAgg[0]?.total || 0;
    const totalRevenue = membershipRevenue + storeRevenue;
    const totalExpenses = expenseAgg[0]?.total || 0;
    const netProfit = totalRevenue - totalExpenses;

    res.json({
      period: { start, end },
      membershipRevenue,
      storeRevenue,
      totalRevenue,
      totalExpenses,
      netProfit,
      categoryBreakdown: categoryBreakdown.map((c) => ({ category: c._id, total: c.total })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('owner', 'manager'), upload.single('bill'), async (req, res, next) => {
  try {
    const { title, category, amount, date, vendor, paymentMethod, notes } = req.body;
    if (!title || Number(amount) <= 0) {
      return res.status(400).json({ message: 'Expense title and valid amount are required.' });
    }
    const expense = await Expense.create({
      title,
      category: category || 'Other',
      amount: Number(amount),
      date: date ? new Date(date) : new Date(),
      vendor: vendor || '',
      paymentMethod: paymentMethod || 'upi',
      billUrl: req.file ? `/uploads/${req.file.filename}` : '',
      notes: notes || '',
      createdBy: req.user._id,
    });

    await recordAudit({
      req,
      action: 'EXPENSE_CREATED',
      entityType: 'Expense',
      entityId: expense._id,
      details: { title: expense.title, amount: expense.amount, category: expense.category },
    });

    res.status(201).json({ expense });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const expense = await Expense.findByIdAndDelete(req.params.id);
    if (!expense) return res.status(404).json({ message: 'Expense not found.' });
    await recordAudit({
      req,
      action: 'EXPENSE_DELETED',
      entityType: 'Expense',
      entityId: req.params.id,
      details: { title: expense.title, amount: expense.amount },
    });
    res.json({ message: 'Expense deleted.' });
  } catch (err) {
    next(err);
  }
});

export default router;
