import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { Payment } from '../models/Payment.js';
import { BillingCycle } from '../models/BillingCycle.js';
import { Member } from '../models/Member.js';
import { Attendance } from '../models/Attendance.js';
import { User } from '../models/User.js';
import { Expense } from '../models/Expense.js';
import { StoreSale } from '../models/StoreSale.js';
import { getOrCreateSettings } from '../utils/audit.js';
import { generateReportPDF } from '../utils/pdf.js';
import { addDaysIST, daysUntilExpiryIST, endOfDayIST, formatISTDate, getMonthRangeIST, startOfDayIST } from '../utils/time.js';

const router = express.Router();

async function buildReportData(type, { from, to }) {
  const now = new Date();
  const { start: defStart, end: defEnd } = getMonthRangeIST(now);
  const start = from ? startOfDayIST(from) : defStart;
  const end = to ? endOfDayIST(to) : defEnd;

  if (type === 'revenue') {
    const payments = await Payment.find({
      paymentDate: { $gte: start, $lte: end },
      status: 'completed',
    })
      .populate('memberId', 'memberCode name phone')
      .sort({ paymentDate: -1 })
      .lean();

    const total = payments.reduce((s, p) => s + p.amountPaid, 0);
    return {
      title: 'Revenue & Collection Report',
      subtitle: `Period: ${formatISTDate(start)} to ${formatISTDate(end)} (IST)`,
      summary: [`Total Receipts: ${payments.length}`, `Total Collected: INR ${total.toLocaleString('en-IN')}`],
      columns: [
        { key: 'receiptNumber', label: 'Receipt #' },
        { key: 'date', label: 'Date (IST)' },
        { key: 'memberCode', label: 'Member ID' },
        { key: 'memberName', label: 'Member Name' },
        { key: 'method', label: 'Method' },
        { key: 'amount', label: 'Amount (INR)' },
      ],
      rows: payments.map((p) => ({
        receiptNumber: p.receiptNumber,
        date: formatISTDate(p.paymentDate, true),
        memberCode: p.memberId?.memberCode || '—',
        memberName: p.memberId?.name || '—',
        method: p.method.toUpperCase(),
        amount: p.amountPaid,
      })),
    };
  }

  if (type === 'dues') {
    const invoices = await BillingCycle.find({
      status: { $in: ['unpaid', 'partial'] },
      dueAmount: { $gt: 0 },
    })
      .populate('memberId', 'memberCode name phone')
      .sort({ dueAmount: -1 })
      .lean();

    const totalDue = invoices.reduce((s, i) => s + i.dueAmount, 0);
    return {
      title: 'Pending Dues Report',
      subtitle: `As of ${formatISTDate(now, true)} (IST)`,
      summary: [`Pending Invoices: ${invoices.length}`, `Total Dues: INR ${totalDue.toLocaleString('en-IN')}`],
      columns: [
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'memberCode', label: 'Member ID' },
        { key: 'memberName', label: 'Member' },
        { key: 'phone', label: 'Phone' },
        { key: 'planName', label: 'Plan' },
        { key: 'totalPayable', label: 'Total (INR)' },
        { key: 'paidAmount', label: 'Paid (INR)' },
        { key: 'dueAmount', label: 'Due (INR)' },
      ],
      rows: invoices.map((i) => ({
        invoiceNumber: i.invoiceNumber,
        memberCode: i.memberId?.memberCode || '—',
        memberName: i.memberId?.name || '—',
        phone: i.memberId?.phone || '—',
        planName: i.planName,
        totalPayable: i.totalPayable,
        paidAmount: i.paidAmount,
        dueAmount: i.dueAmount,
      })),
    };
  }

  if (type === 'expiring') {
    const todayStart = startOfDayIST(now);
    const in14Days = endOfDayIST(addDaysIST(now, 14));
    const members = await Member.find({
      status: 'active',
      expiryDate: { $gte: todayStart, $lte: in14Days },
    })
      .populate('planId', 'name price')
      .sort({ expiryDate: 1 })
      .lean();

    return {
      title: 'Upcoming Expiries (Next 14 Days)',
      subtitle: `Generated: ${formatISTDate(now, true)} (IST)`,
      summary: [`Members Expiring: ${members.length}`],
      columns: [
        { key: 'memberCode', label: 'Member ID' },
        { key: 'name', label: 'Name' },
        { key: 'phone', label: 'Phone' },
        { key: 'plan', label: 'Plan' },
        { key: 'expiryDate', label: 'Expiry Date' },
        { key: 'daysLeft', label: 'Days Left' },
      ],
      rows: members.map((m) => ({
        memberCode: m.memberCode,
        name: m.name,
        phone: m.phone,
        plan: m.planId?.name || '—',
        expiryDate: formatISTDate(m.expiryDate),
        daysLeft: daysUntilExpiryIST(m.expiryDate, now),
      })),
    };
  }

  if (type === 'attendance') {
    const logs = await Attendance.find({
      subjectType: 'member',
      checkInTime: { $gte: start, $lte: end },
    })
      .populate('memberId', 'memberCode name phone')
      .sort({ checkInTime: -1 })
      .limit(500)
      .lean();

    return {
      title: 'Member Attendance Report',
      subtitle: `Period: ${formatISTDate(start)} to ${formatISTDate(end)} (IST)`,
      summary: [`Total Check-ins: ${logs.length}`],
      columns: [
        { key: 'date', label: 'Check-In Time (IST)' },
        { key: 'memberCode', label: 'Member ID' },
        { key: 'name', label: 'Member Name' },
        { key: 'method', label: 'Method' },
        { key: 'status', label: 'Status' },
        { key: 'warning', label: 'Warning' },
      ],
      rows: logs.map((l) => ({
        date: formatISTDate(l.checkInTime, true),
        memberCode: l.memberId?.memberCode || '—',
        name: l.memberId?.name || '—',
        method: l.method.toUpperCase(),
        status: l.statusAtCheckIn,
        warning: l.warningNote || 'OK',
      })),
    };
  }

  if (type === 'trainers') {
    const trainers = await User.find({ role: 'trainer' }).lean();
    const rows = [];
    for (const t of trainers) {
      const assigned = await Member.find({ assignedTrainer: t._id }).select('_id').lean();
      const ids = assigned.map((m) => m._id);
      const colAgg = ids.length
        ? await Payment.aggregate([
            { $match: { memberId: { $in: ids }, status: 'completed', paymentDate: { $gte: start, $lte: end } } },
            { $group: { _id: null, total: { $sum: '$amountPaid' } } },
          ])
        : [];
      const collection = colAgg[0]?.total || 0;
      const commission = Math.round((collection * (t.commissionRate || 0)) / 100);
      rows.push({
        name: t.name,
        shift: t.shift,
        assignedMembers: ids.length,
        salary: t.salary || 0,
        commissionRate: `${t.commissionRate || 0}%`,
        memberCollection: collection,
        commissionEarned: commission,
      });
    }
    return {
      title: 'Trainer Performance & Commission Report',
      subtitle: `Period: ${formatISTDate(start)} to ${formatISTDate(end)} (IST)`,
      summary: [`Active Trainers: ${rows.length}`],
      columns: [
        { key: 'name', label: 'Trainer' },
        { key: 'shift', label: 'Shift' },
        { key: 'assignedMembers', label: 'Members' },
        { key: 'salary', label: 'Base Salary (INR)' },
        { key: 'commissionRate', label: 'Comm. %' },
        { key: 'memberCollection', label: 'Member Revenue (INR)' },
        { key: 'commissionEarned', label: 'Est. Commission (INR)' },
      ],
      rows,
    };
  }

  // profit report
  const [memRev, strRev, exps] = await Promise.all([
    Payment.aggregate([
      { $match: { status: 'completed', paymentDate: { $gte: start, $lte: end } } },
      { $group: { _id: null, total: { $sum: '$amountPaid' } } },
    ]),
    StoreSale.aggregate([
      { $match: { status: 'completed', saleDate: { $gte: start, $lte: end } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]),
    Expense.find({ date: { $gte: start, $lte: end } }).sort({ date: -1 }).lean(),
  ]);
  const totalIncome = (memRev[0]?.total || 0) + (strRev[0]?.total || 0);
  const totalExp = exps.reduce((s, e) => s + e.amount, 0);
  return {
    title: 'Profit & Loss Report',
    subtitle: `Period: ${formatISTDate(start)} to ${formatISTDate(end)} (IST)`,
    summary: [
      `Total Income: INR ${totalIncome.toLocaleString('en-IN')}`,
      `Total Expenses: INR ${totalExp.toLocaleString('en-IN')}`,
      `Net Profit: INR ${(totalIncome - totalExp).toLocaleString('en-IN')}`,
    ],
    columns: [
      { key: 'date', label: 'Date' },
      { key: 'title', label: 'Expense Item' },
      { key: 'category', label: 'Category' },
      { key: 'vendor', label: 'Vendor' },
      { key: 'method', label: 'Method' },
      { key: 'amount', label: 'Amount (INR)' },
    ],
    rows: exps.map((e) => ({
      date: formatISTDate(e.date),
      title: e.title,
      category: e.category,
      vendor: e.vendor || '—',
      method: e.paymentMethod.toUpperCase(),
      amount: e.amount,
    })),
  };
}

router.get('/:type', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const report = await buildReportData(req.params.type, req.query);
    res.json(report);
  } catch (err) {
    next(err);
  }
});

router.get('/:type/export', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const format = req.query.format === 'pdf' ? 'pdf' : 'csv';
    const report = await buildReportData(req.params.type, req.query);

    if (format === 'pdf') {
      const settings = await getOrCreateSettings();
      const buf = await generateReportPDF({ ...report, settings });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${req.params.type}-report.pdf"`);
      return res.send(buf);
    }

    const escapeCsv = (val) => {
      const str = String(val ?? '');
      if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
      return str;
    };

    const header = report.columns.map((c) => escapeCsv(c.label)).join(',');
    const body = report.rows
      .map((row) => report.columns.map((c) => escapeCsv(row[c.key])).join(','))
      .join('\n');
    const csv = `${header}\n${body}`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.type}-report.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

export default router;
