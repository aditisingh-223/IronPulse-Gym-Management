import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { Member } from '../models/Member.js';
import { Attendance } from '../models/Attendance.js';
import { Payment } from '../models/Payment.js';
import { BillingCycle } from '../models/BillingCycle.js';
import { Product } from '../models/Product.js';
import { Equipment } from '../models/Equipment.js';
import { Enquiry } from '../models/Enquiry.js';
import { GymClass } from '../models/GymClass.js';
import { WorkoutPlan } from '../models/WorkoutPlan.js';
import { DietPlan } from '../models/DietPlan.js';
import { ProgressLog } from '../models/ProgressLog.js';
import { StoreSale } from '../models/StoreSale.js';
import { Plan } from '../models/Plan.js';
import {
  addDaysIST,
  daysUntilExpiryIST,
  endOfDayIST,
  getISTDateString,
  getMonthRangeIST,
  startOfDayIST,
} from '../utils/time.js';

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const now = new Date();
    const todayStr = getISTDateString(now);
    const todayStart = startOfDayIST(now);
    const in7DaysEnd = endOfDayIST(addDaysIST(now, 7));
    const { start: monthStart, end: monthEnd } = getMonthRangeIST(now);

    if (req.user.role === 'member') {
      const member = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      })
        .populate('planId')
        .populate('assignedTrainer', 'name phone email')
        .lean();

      if (!member) {
        return res.json({ role: 'member', member: null });
      }

      const [monthCheckIns, upcomingClasses, latestProgress, activeWorkout, activeDiet, recentPayments] =
        await Promise.all([
          Attendance.countDocuments({
            memberId: member._id,
            checkInTime: { $gte: monthStart, $lte: monthEnd },
          }),
          GymClass.find({
            startTime: { $gte: now },
            isCancelled: false,
            'bookings.memberId': member._id,
          })
            .populate('trainerId', 'name')
            .sort({ startTime: 1 })
            .limit(5)
            .lean(),
          ProgressLog.findOne({ memberId: member._id }).sort({ date: -1 }).lean(),
          WorkoutPlan.findOne({ memberId: member._id, isActive: true }).lean(),
          DietPlan.findOne({ memberId: member._id, isActive: true }).lean(),
          Payment.find({ memberId: member._id }).sort({ paymentDate: -1 }).limit(5).lean(),
        ]);

      return res.json({
        role: 'member',
        member: {
          ...member,
          daysRemaining: daysUntilExpiryIST(member.expiryDate, now),
        },
        stats: {
          monthCheckIns,
          pendingDues: member.currentCycleDue || 0,
          upcomingClassesCount: upcomingClasses.length,
          latestWeightKg: latestProgress?.weightKg || null,
        },
        upcomingClasses,
        activeWorkout,
        activeDiet,
        recentPayments,
      });
    }

    if (req.user.role === 'trainer') {
      const assignedMembers = await Member.find({ assignedTrainer: req.user._id })
        .populate('planId', 'name')
        .lean();
      const memberIds = assignedMembers.map((m) => m._id);
      const [todayCheckIns, upcomingClasses, workoutCount, dietCount] = await Promise.all([
        Attendance.countDocuments({ memberId: { $in: memberIds }, dateString: todayStr }),
        GymClass.find({ trainerId: req.user._id, startTime: { $gte: todayStart }, isCancelled: false })
          .sort({ startTime: 1 })
          .limit(6)
          .lean(),
        WorkoutPlan.countDocuments({ trainerId: req.user._id, isTemplate: false }),
        DietPlan.countDocuments({ trainerId: req.user._id, isTemplate: false }),
      ]);

      return res.json({
        role: 'trainer',
        stats: {
          assignedMembers: assignedMembers.length,
          todayCheckIns,
          upcomingClassesCount: upcomingClasses.length,
          plansManaged: workoutCount + dietCount,
        },
        assignedMembers: assignedMembers.slice(0, 10),
        upcomingClasses,
      });
    }

    // Owner, Manager, Receptionist dashboard
    const [
      activeCount,
      expiredCount,
      frozenCount,
      expiringSoonList,
      todayCheckIns,
      monthPayments,
      monthStoreSales,
      duesMembers,
      lowStockCount,
      serviceDueCount,
      openEnquiriesCount,
    ] = await Promise.all([
      Member.countDocuments({ status: 'active', expiryDate: { $gte: todayStart } }),
      Member.countDocuments({
        $or: [{ status: 'expired' }, { status: 'active', expiryDate: { $lt: todayStart } }],
      }),
      Member.countDocuments({ status: 'frozen' }),
      Member.find({
        status: 'active',
        expiryDate: { $gte: todayStart, $lte: in7DaysEnd },
      })
        .populate('planId', 'name')
        .sort({ expiryDate: 1 })
        .limit(10)
        .lean(),
      Attendance.countDocuments({ subjectType: 'member', dateString: todayStr }),
      Payment.aggregate([
        { $match: { status: 'completed', paymentDate: { $gte: monthStart, $lte: monthEnd } } },
        { $group: { _id: null, total: { $sum: '$amountPaid' }, count: { $sum: 1 } } },
      ]),
      StoreSale.aggregate([
        { $match: { status: 'completed', saleDate: { $gte: monthStart, $lte: monthEnd } } },
        { $group: { _id: null, total: { $sum: '$totalAmount' } } },
      ]),
      Member.find({ currentCycleDue: { $gt: 0 }, status: { $ne: 'inactive' } })
        .select('memberCode name phone currentCycleDue currentCycleTotal planId')
        .populate('planId', 'name')
        .sort({ currentCycleDue: -1 })
        .limit(10)
        .lean(),
      Product.countDocuments({ isActive: true, $expr: { $lte: ['$stock', '$lowStockThreshold'] } }),
      Equipment.countDocuments({
        status: { $ne: 'Retired' },
        $or: [{ status: { $in: ['Needs Service', 'Under Repair'] } }, { nextServiceDate: { $lte: in7DaysEnd } }],
      }),
      Enquiry.countDocuments({ status: { $in: ['New', 'Contacted', 'Trial Scheduled'] } }),
    ]);

    const totalPendingDuesAgg = await BillingCycle.aggregate([
      { $match: { status: { $in: ['unpaid', 'partial'] }, dueAmount: { $gt: 0 } } },
      { $group: { _id: null, total: { $sum: '$dueAmount' } } },
    ]);

    // Last 6 months collection chart
    const monthlyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const ref = new Date(now.getFullYear(), now.getMonth() - i, 15);
      const { start, end } = getMonthRangeIST(ref);
      const label = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        month: 'short',
      }).format(ref);
      const [payAgg, storeAgg] = await Promise.all([
        Payment.aggregate([
          { $match: { status: 'completed', paymentDate: { $gte: start, $lte: end } } },
          { $group: { _id: null, total: { $sum: '$amountPaid' } } },
        ]),
        StoreSale.aggregate([
          { $match: { status: 'completed', saleDate: { $gte: start, $lte: end } } },
          { $group: { _id: null, total: { $sum: '$totalAmount' } } },
        ]),
      ]);
      monthlyTrend.push({
        label,
        membership: payAgg[0]?.total || 0,
        store: storeAgg[0]?.total || 0,
        total: (payAgg[0]?.total || 0) + (storeAgg[0]?.total || 0),
      });
    }

    // Last 7 days check-in trend
    const checkInTrend = [];
    for (let i = 6; i >= 0; i--) {
      const d = addDaysIST(now, -i);
      const dateStr = getISTDateString(d);
      const label = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        weekday: 'short',
      }).format(d);
      const count = await Attendance.countDocuments({ subjectType: 'member', dateString: dateStr });
      checkInTrend.push({ label, date: dateStr, count });
    }

    const membershipCollection = monthPayments[0]?.total || 0;
    const storeCollection = monthStoreSales[0]?.total || 0;

    res.json({
      role: req.user.role,
      stats: {
        activeMembers: activeCount,
        expiredMembers: expiredCount,
        frozenMembers: frozenCount,
        expiringIn7Days: expiringSoonList.length,
        todayCheckIns,
        monthlyCollection: membershipCollection + storeCollection,
        membershipCollection,
        storeCollection,
        pendingDues: totalPendingDuesAgg[0]?.total || 0,
        lowStockCount,
        serviceDueCount,
        openEnquiriesCount,
      },
      expiringSoon: expiringSoonList.map((m) => ({
        ...m,
        daysRemaining: daysUntilExpiryIST(m.expiryDate, now),
      })),
      pendingDuesList: duesMembers,
      monthlyTrend,
      checkInTrend,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/search', authenticate, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q || q.length < 2) {
      return res.json({ members: [], plans: [], enquiries: [] });
    }
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    if (req.user.role === 'member') {
      const plans = await Plan.find({ isActive: true, name: regex }).limit(5).lean();
      return res.json({ members: [], plans, enquiries: [] });
    }

    const memberFilter = {
      $or: [{ name: regex }, { phone: regex }, { memberCode: regex }, { email: regex }],
    };
    if (req.user.role === 'trainer') {
      memberFilter.assignedTrainer = req.user._id;
    }

    const [members, plans, enquiries] = await Promise.all([
      Member.find(memberFilter).select('memberCode name phone status expiryDate').limit(6).lean(),
      Plan.find({ name: regex }).select('name price durationDays').limit(4).lean(),
      req.user.role === 'trainer'
        ? []
        : Enquiry.find({ $or: [{ name: regex }, { phone: regex }] })
            .select('name phone status')
            .limit(4)
            .lean(),
    ]);

    res.json({ members, plans, enquiries });
  } catch (err) {
    next(err);
  }
});

router.get('/notifications', authenticate, async (req, res, next) => {
  try {
    const now = new Date();
    const todayStart = startOfDayIST(now);
    const in7DaysEnd = endOfDayIST(addDaysIST(now, 7));

    if (req.user.role === 'member') {
      const member = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      const items = [];
      if (member) {
        const days = daysUntilExpiryIST(member.expiryDate, now);
        if (days !== null && days <= 7) {
          items.push({
            id: 'expiry',
            type: days < 0 ? 'danger' : 'warning',
            title: days < 0 ? 'Membership Expired' : `Membership expiring in ${days} day(s)`,
            path: '/portal/plan',
          });
        }
        if (member.currentCycleDue > 0) {
          items.push({
            id: 'dues',
            type: 'warning',
            title: `Pending balance: ₹${member.currentCycleDue.toLocaleString('en-IN')}`,
            path: '/portal/payments',
          });
        }
      }
      return res.json({ notifications: items });
    }

    const [expiringCount, duesCount, lowStockCount, serviceDueCount, followUpCount] = await Promise.all([
      Member.countDocuments({ status: 'active', expiryDate: { $gte: todayStart, $lte: in7DaysEnd } }),
      Member.countDocuments({ currentCycleDue: { $gt: 0 }, status: { $ne: 'inactive' } }),
      Product.countDocuments({ isActive: true, $expr: { $lte: ['$stock', '$lowStockThreshold'] } }),
      Equipment.countDocuments({
        status: { $ne: 'Retired' },
        $or: [{ status: { $in: ['Needs Service', 'Under Repair'] } }, { nextServiceDate: { $lte: in7DaysEnd } }],
      }),
      Enquiry.countDocuments({
        status: { $in: ['New', 'Contacted', 'Trial Scheduled'] },
        followUpDate: { $lte: in7DaysEnd },
      }),
    ]);

    const notifications = [];
    if (expiringCount > 0) {
      notifications.push({
        id: 'expiring',
        type: 'warning',
        title: `${expiringCount} member(s) expiring within 7 days`,
        path: '/members?filter=expiring',
      });
    }
    if (duesCount > 0) {
      notifications.push({
        id: 'dues',
        type: 'danger',
        title: `${duesCount} member(s) have pending dues`,
        path: '/payments?tab=dues',
      });
    }
    if (lowStockCount > 0 && ['owner', 'manager', 'receptionist'].includes(req.user.role)) {
      notifications.push({
        id: 'low-stock',
        type: 'warning',
        title: `${lowStockCount} store product(s) are low on stock`,
        path: '/store',
      });
    }
    if (serviceDueCount > 0 && ['owner', 'manager'].includes(req.user.role)) {
      notifications.push({
        id: 'equipment',
        type: 'info',
        title: `${serviceDueCount} equipment item(s) need service/repair`,
        path: '/equipment',
      });
    }
    if (followUpCount > 0 && ['owner', 'manager', 'receptionist'].includes(req.user.role)) {
      notifications.push({
        id: 'enquiries',
        type: 'info',
        title: `${followUpCount} enquiry follow-up(s) due soon`,
        path: '/enquiries',
      });
    }

    res.json({ notifications });
  } catch (err) {
    next(err);
  }
});

export default router;
