import { AuditLog } from '../models/AuditLog.js';
import { GymSettings } from '../models/GymSettings.js';

export async function recordAudit({ req, actor, action, entityType = '', entityId = '', details = {} }) {
  try {
    const user = actor || req?.user;
    await AuditLog.create({
      actorId: user?._id || null,
      actorName: user?.name || 'System',
      actorRole: user?.role || 'system',
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      details,
      ip: req?.ip || '',
    });
  } catch (err) {
    // Audit logging should not crash the main request if non-critical
    console.error('Audit log error:', err.message);
  }
}

export async function getOrCreateSettings() {
  let settings = await GymSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await GymSettings.create({ key: 'default' });
  }
  return settings;
}

export async function nextSequence(field = 'receiptNextSeq') {
  const settings = await GymSettings.findOneAndUpdate(
    { key: 'default' },
    { $inc: { [field]: 1 }, $setOnInsert: { key: 'default' } },
    { new: true, upsert: true }
  );
  return (settings[field] || 1) - 1;
}
