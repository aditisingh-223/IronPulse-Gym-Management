import express from 'express';
import { Exercise } from '../models/Exercise.js';
import { WorkoutPlan } from '../models/WorkoutPlan.js';
import { DietPlan } from '../models/DietPlan.js';
import { ProgressLog } from '../models/ProgressLog.js';
import { Member } from '../models/Member.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

// --- Exercise Library ---
router.get('/exercises', authenticate, async (req, res, next) => {
  try {
    const query = {};
    if (req.query.muscleGroup) query.muscleGroup = req.query.muscleGroup;
    if (req.query.search) {
      query.name = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }
    const exercises = await Exercise.find(query).sort({ muscleGroup: 1, name: 1 }).lean();
    res.json({ exercises });
  } catch (err) {
    next(err);
  }
});

router.post('/exercises', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    if (!req.body.name) return res.status(400).json({ message: 'Exercise name is required.' });
    const exercise = await Exercise.create({ ...req.body, createdBy: req.user._id });
    res.status(201).json({ exercise });
  } catch (err) {
    next(err);
  }
});

router.put('/exercises/:id', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    const exercise = await Exercise.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!exercise) return res.status(404).json({ message: 'Exercise not found.' });
    res.json({ exercise });
  } catch (err) {
    next(err);
  }
});

router.delete('/exercises/:id', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    await Exercise.findByIdAndDelete(req.params.id);
    res.json({ message: 'Exercise deleted.' });
  } catch (err) {
    next(err);
  }
});

// --- Workout Plans & Templates ---
router.get('/workouts', authenticate, async (req, res, next) => {
  try {
    const query = {};
    if (req.query.isTemplate === 'true') query.isTemplate = true;
    if (req.query.isTemplate === 'false') query.isTemplate = false;

    if (req.user.role === 'member') {
      const member = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      if (!member) return res.json({ workouts: [] });
      query.memberId = member._id;
      query.isTemplate = false;
    } else if (req.user.role === 'trainer' && query.isTemplate !== true) {
      const assigned = await Member.find({ assignedTrainer: req.user._id }).select('_id').lean();
      query.$or = [
        { isTemplate: true },
        { memberId: { $in: assigned.map((m) => m._id) } },
        { trainerId: req.user._id },
      ];
    } else if (req.query.memberId) {
      query.memberId = req.query.memberId;
    }

    const workouts = await WorkoutPlan.find(query)
      .populate('memberId', 'memberCode name')
      .populate('trainerId', 'name')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ workouts });
  } catch (err) {
    next(err);
  }
});

router.post('/workouts', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    const { title, goal, level, isTemplate, memberId, days, notes } = req.body;
    if (!title) return res.status(400).json({ message: 'Plan title is required.' });
    if (!isTemplate && !memberId) {
      return res.status(400).json({ message: 'Select a member or save as a template.' });
    }
    const workout = await WorkoutPlan.create({
      title,
      goal: goal || 'General Fitness',
      level: level || 'Beginner',
      isTemplate: Boolean(isTemplate),
      memberId: isTemplate ? null : memberId,
      trainerId: req.user._id,
      days: Array.isArray(days) ? days : [],
      notes: notes || '',
    });
    const populated = await WorkoutPlan.findById(workout._id)
      .populate('memberId', 'memberCode name')
      .populate('trainerId', 'name')
      .lean();
    res.status(201).json({ workout: populated });
  } catch (err) {
    next(err);
  }
});

router.post('/workouts/:id/assign', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    const template = await WorkoutPlan.findById(req.params.id).lean();
    if (!template) return res.status(404).json({ message: 'Template not found.' });
    const { memberId } = req.body;
    if (!memberId) return res.status(400).json({ message: 'Target member is required.' });

    const assigned = await WorkoutPlan.create({
      title: template.title,
      goal: template.goal,
      level: template.level,
      isTemplate: false,
      memberId,
      trainerId: req.user._id,
      days: template.days,
      notes: template.notes,
      isActive: true,
    });
    const populated = await WorkoutPlan.findById(assigned._id)
      .populate('memberId', 'memberCode name')
      .populate('trainerId', 'name')
      .lean();
    res.status(201).json({ workout: populated });
  } catch (err) {
    next(err);
  }
});

router.put('/workouts/:id', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    const workout = await WorkoutPlan.findByIdAndUpdate(req.params.id, req.body, { new: true })
      .populate('memberId', 'memberCode name')
      .populate('trainerId', 'name')
      .lean();
    if (!workout) return res.status(404).json({ message: 'Workout plan not found.' });
    res.json({ workout });
  } catch (err) {
    next(err);
  }
});

router.delete('/workouts/:id', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    await WorkoutPlan.findByIdAndDelete(req.params.id);
    res.json({ message: 'Workout plan deleted.' });
  } catch (err) {
    next(err);
  }
});

// --- Diet Plans & Templates ---
router.get('/diets', authenticate, async (req, res, next) => {
  try {
    const query = {};
    if (req.query.isTemplate === 'true') query.isTemplate = true;
    if (req.query.isTemplate === 'false') query.isTemplate = false;

    if (req.user.role === 'member') {
      const member = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      if (!member) return res.json({ diets: [] });
      query.memberId = member._id;
      query.isTemplate = false;
    } else if (req.user.role === 'trainer' && query.isTemplate !== true) {
      const assigned = await Member.find({ assignedTrainer: req.user._id }).select('_id').lean();
      query.$or = [
        { isTemplate: true },
        { memberId: { $in: assigned.map((m) => m._id) } },
        { trainerId: req.user._id },
      ];
    } else if (req.query.memberId) {
      query.memberId = req.query.memberId;
    }

    const diets = await DietPlan.find(query)
      .populate('memberId', 'memberCode name')
      .populate('trainerId', 'name')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ diets });
  } catch (err) {
    next(err);
  }
});

router.post('/diets', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    const { title, goal, dietType, isTemplate, memberId, dailyCalories, macros, waterLiters, meals, notes } =
      req.body;
    if (!title) return res.status(400).json({ message: 'Diet plan title is required.' });
    if (!isTemplate && !memberId) {
      return res.status(400).json({ message: 'Select a member or save as a template.' });
    }
    const diet = await DietPlan.create({
      title,
      goal: goal || 'Maintenance',
      dietType: dietType || 'Veg',
      isTemplate: Boolean(isTemplate),
      memberId: isTemplate ? null : memberId,
      trainerId: req.user._id,
      dailyCalories: Number(dailyCalories) || 2000,
      macros: macros || { proteinG: 120, carbsG: 220, fatsG: 60 },
      waterLiters: Number(waterLiters) || 3.5,
      meals: Array.isArray(meals) ? meals : [],
      notes: notes || '',
    });
    const populated = await DietPlan.findById(diet._id)
      .populate('memberId', 'memberCode name')
      .populate('trainerId', 'name')
      .lean();
    res.status(201).json({ diet: populated });
  } catch (err) {
    next(err);
  }
});

router.post('/diets/:id/assign', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    const template = await DietPlan.findById(req.params.id).lean();
    if (!template) return res.status(404).json({ message: 'Diet template not found.' });
    const { memberId } = req.body;
    if (!memberId) return res.status(400).json({ message: 'Target member is required.' });

    const assigned = await DietPlan.create({
      title: template.title,
      goal: template.goal,
      dietType: template.dietType,
      isTemplate: false,
      memberId,
      trainerId: req.user._id,
      dailyCalories: template.dailyCalories,
      macros: template.macros,
      waterLiters: template.waterLiters,
      meals: template.meals,
      notes: template.notes,
      isActive: true,
    });
    const populated = await DietPlan.findById(assigned._id)
      .populate('memberId', 'memberCode name')
      .populate('trainerId', 'name')
      .lean();
    res.status(201).json({ diet: populated });
  } catch (err) {
    next(err);
  }
});

router.put('/diets/:id', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    const diet = await DietPlan.findByIdAndUpdate(req.params.id, req.body, { new: true })
      .populate('memberId', 'memberCode name')
      .populate('trainerId', 'name')
      .lean();
    if (!diet) return res.status(404).json({ message: 'Diet plan not found.' });
    res.json({ diet });
  } catch (err) {
    next(err);
  }
});

router.delete('/diets/:id', authenticate, authorize('owner', 'manager', 'trainer'), async (req, res, next) => {
  try {
    await DietPlan.findByIdAndDelete(req.params.id);
    res.json({ message: 'Diet plan deleted.' });
  } catch (err) {
    next(err);
  }
});

// --- Progress Logs (with Photo Consent check) ---
router.get('/progress', authenticate, async (req, res, next) => {
  try {
    const query = {};
    if (req.user.role === 'member') {
      const member = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      if (!member) return res.json({ logs: [] });
      query.memberId = member._id;
    } else if (req.query.memberId) {
      query.memberId = req.query.memberId;
    } else if (req.user.role === 'trainer') {
      const assigned = await Member.find({ assignedTrainer: req.user._id }).select('_id').lean();
      query.memberId = { $in: assigned.map((m) => m._id) };
    }

    const logs = await ProgressLog.find(query)
      .populate('memberId', 'memberCode name')
      .populate('recordedBy', 'name')
      .sort({ date: 1 })
      .lean();
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

router.post('/progress', authenticate, upload.single('photo'), async (req, res, next) => {
  try {
    let targetMemberId = req.body.memberId;
    if (req.user.role === 'member') {
      const member = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      }).lean();
      if (!member) return res.status(404).json({ message: 'Member profile not found.' });
      targetMemberId = member._id;
    } else if (!['owner', 'manager', 'trainer'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Permission denied.' });
    }

    if (!targetMemberId) return res.status(400).json({ message: 'Member is required.' });
    const weightKg = Number(req.body.weightKg);
    const heightCm = Number(req.body.heightCm) || 170;
    if (!weightKg || weightKg < 20) {
      return res.status(400).json({ message: 'Valid weight in kg is required.' });
    }

    const photoConsent = req.body.photoConsent === true || req.body.photoConsent === 'true';
    const hasPhoto = Boolean(req.file || req.body.photoUrl);
    if (hasPhoto && !photoConsent) {
      return res.status(400).json({ message: 'Member photo consent is required before saving progress photos.' });
    }

    const bmi = Math.round((weightKg / ((heightCm / 100) * (heightCm / 100))) * 10) / 10;
    const photoUrl = hasPhoto ? (req.file ? `/uploads/${req.file.filename}` : req.body.photoUrl) : '';

    const log = await ProgressLog.create({
      memberId: targetMemberId,
      recordedBy: req.user._id,
      date: req.body.date ? new Date(req.body.date) : new Date(),
      weightKg,
      heightCm,
      bmi,
      bodyFatPct: req.body.bodyFatPct ? Number(req.body.bodyFatPct) : null,
      chestCm: req.body.chestCm ? Number(req.body.chestCm) : null,
      waistCm: req.body.waistCm ? Number(req.body.waistCm) : null,
      hipsCm: req.body.hipsCm ? Number(req.body.hipsCm) : null,
      armCm: req.body.armCm ? Number(req.body.armCm) : null,
      thighCm: req.body.thighCm ? Number(req.body.thighCm) : null,
      photoUrl,
      photoConsent,
      notes: req.body.notes || '',
    });

    await recordAudit({
      req,
      action: 'PROGRESS_RECORDED',
      entityType: 'ProgressLog',
      entityId: log._id,
      details: { memberId: targetMemberId, weightKg, photoConsent },
    });

    const populated = await ProgressLog.findById(log._id)
      .populate('memberId', 'memberCode name')
      .populate('recordedBy', 'name')
      .lean();
    res.status(201).json({ log: populated });
  } catch (err) {
    next(err);
  }
});

export default router;
