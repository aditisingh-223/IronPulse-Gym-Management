import express from 'express';
import { Equipment } from '../models/Equipment.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

router.get('/', authenticate, authorize('owner', 'manager', 'receptionist', 'trainer'), async (req, res, next) => {
  try {
    const query = {};
    if (req.query.status) query.status = req.query.status;
    const equipment = await Equipment.find(query).sort({ nextServiceDate: 1, name: 1 }).lean();
    res.json({ equipment });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const { name, assetCode, category, brand, purchaseDate, purchaseCost, warrantyExpiry, nextServiceDate, status, location } =
      req.body;
    if (!name || !assetCode) {
      return res.status(400).json({ message: 'Equipment name and asset code are required.' });
    }
    const item = await Equipment.create({
      name,
      assetCode: String(assetCode).toUpperCase(),
      category: category || 'Strength',
      brand: brand || '',
      purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
      purchaseCost: Number(purchaseCost) || 0,
      warrantyExpiry: warrantyExpiry ? new Date(warrantyExpiry) : null,
      nextServiceDate: nextServiceDate ? new Date(nextServiceDate) : null,
      status: status || 'Operational',
      location: location || 'Main Floor',
    });
    res.status(201).json({ equipment: item });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const item = await Equipment.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
    if (!item) return res.status(404).json({ message: 'Equipment not found.' });
    res.json({ equipment: item });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/service-log', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const item = await Equipment.findById(req.params.id);
    if (!item) return res.status(404).json({ message: 'Equipment not found.' });

    const { type = 'Service', cost = 0, technician = '', notes = '', nextServiceDate, newStatus } = req.body;
    const now = new Date();
    item.serviceLogs.unshift({
      date: now,
      type,
      cost: Number(cost) || 0,
      technician,
      notes,
      recordedBy: req.user._id,
    });
    item.lastServiceDate = now;
    if (nextServiceDate) item.nextServiceDate = new Date(nextServiceDate);
    if (newStatus) item.status = newStatus;
    await item.save();

    await recordAudit({
      req,
      action: 'EQUIPMENT_SERVICED',
      entityType: 'Equipment',
      entityId: item._id,
      details: { assetCode: item.assetCode, type, cost },
    });

    res.json({ equipment: item });
  } catch (err) {
    next(err);
  }
});

export default router;
