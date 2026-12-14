import express from 'express';
import { GymSettings } from '../models/GymSettings.js';
import { AuditLog } from '../models/AuditLog.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { getOrCreateSettings, recordAudit } from '../utils/audit.js';

const router = express.Router();

router.get('/', authenticate, async (_req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

router.put('/', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    const updatable = [
      'gymName',
      'tagline',
      'phone',
      'email',
      'address',
      'gstin',
      'timings',
      'receiptPrefix',
      'receiptFooter',
      'termsAndConditions',
    ];
    for (const key of updatable) {
      if (req.body[key] !== undefined) settings[key] = req.body[key];
    }
    await settings.save();

    await recordAudit({
      req,
      action: 'SETTINGS_UPDATED',
      entityType: 'GymSettings',
      entityId: settings._id,
      details: { gymName: settings.gymName, receiptPrefix: settings.receiptPrefix },
    });

    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

router.post('/logo', authenticate, authorize('owner', 'manager'), upload.single('logo'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Please upload an image file.' });
    const settings = await getOrCreateSettings();
    settings.logoUrl = `/uploads/${req.file.filename}`;
    await settings.save();
    await recordAudit({ req, action: 'GYM_LOGO_UPDATED', entityType: 'GymSettings', entityId: settings._id });
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

router.post('/holidays', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const { date, name } = req.body;
    if (!date || !name) return res.status(400).json({ message: 'Holiday date and name are required.' });
    const settings = await getOrCreateSettings();
    settings.holidays.push({ date, name });
    await settings.save();
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

router.delete('/holidays/:holidayId', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    settings.holidays = settings.holidays.filter((h) => String(h._id) !== req.params.holidayId);
    await settings.save();
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const [total, logs] = await Promise.all([
      AuditLog.countDocuments(),
      AuditLog.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    ]);
    res.json({
      logs,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
