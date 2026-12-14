import express from 'express';
import { CommunicationLog } from '../models/CommunicationLog.js';
import { Member } from '../models/Member.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { isEmailTestMode, isSmsTestMode, isWhatsappTestMode } from '../config/env.js';
import { addDaysIST, endOfDayIST, startOfDayIST } from '../utils/time.js';
import { recordAudit } from '../utils/audit.js';

const router = express.Router();

function isChannelTestMode(channel) {
  if (channel === 'whatsapp') return isWhatsappTestMode();
  if (channel === 'sms') return isSmsTestMode();
  return isEmailTestMode();
}

function isOptedOut(member, channel) {
  const prefs = member.communicationPrefs || {};
  if (channel === 'whatsapp') return Boolean(prefs.whatsappOptOut);
  if (channel === 'sms') return Boolean(prefs.smsOptOut);
  if (channel === 'email') return Boolean(prefs.emailOptOut);
  return false;
}

router.get('/', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const logs = await CommunicationLog.find()
      .populate('recipientMemberId', 'memberCode name phone')
      .populate('sentBy', 'name')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      logs,
      channelModes: {
        whatsappTestMode: isWhatsappTestMode(),
        smsTestMode: isSmsTestMode(),
        emailTestMode: isEmailTestMode(),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/send', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const {
      type = 'reminder',
      channel = 'whatsapp',
      audience = 'single', // single | expiring_7_days | pending_dues | all_active
      memberId,
      subject = '',
      message,
    } = req.body;

    if (!message || String(message).trim().length < 3) {
      return res.status(400).json({ message: 'Message text is required.' });
    }

    let targets = [];
    const now = new Date();
    const todayStart = startOfDayIST(now);
    const in7DaysEnd = endOfDayIST(addDaysIST(now, 7));

    if (audience === 'single') {
      const m = await Member.findById(memberId).lean();
      if (!m) return res.status(404).json({ message: 'Selected member not found.' });
      targets = [m];
    } else if (audience === 'expiring_7_days') {
      targets = await Member.find({
        status: 'active',
        expiryDate: { $gte: todayStart, $lte: in7DaysEnd },
      }).lean();
    } else if (audience === 'pending_dues') {
      targets = await Member.find({
        currentCycleDue: { $gt: 0 },
        status: { $ne: 'inactive' },
      }).lean();
    } else if (audience === 'all_active') {
      targets = await Member.find({ status: 'active' }).lean();
    }

    const testMode = isChannelTestMode(channel);
    const createdLogs = [];
    let sentCount = 0;
    let skippedOptOut = 0;

    for (const member of targets) {
      const contact = channel === 'email' ? member.email : member.phone;
      const optedOut = isOptedOut(member, channel);

      let status = testMode ? 'test_sent' : 'sent';
      if (optedOut) {
        status = 'skipped_opt_out';
        skippedOptOut += 1;
      } else if (!contact) {
        status = 'failed';
      } else {
        sentCount += 1;
      }

      const personalized = String(message)
        .replace(/\{\{name\}\}/gi, member.name)
        .replace(/\{\{code\}\}/gi, member.memberCode)
        .replace(/\{\{due\}\}/gi, `₹${(member.currentCycleDue || 0).toLocaleString('en-IN')}`);

      const log = await CommunicationLog.create({
        type,
        channel,
        recipientMemberId: member._id,
        recipientName: member.name,
        recipientContact: contact || 'N/A',
        subject,
        message: personalized,
        status,
        isTestMode: testMode,
        sentBy: req.user._id,
      });
      createdLogs.push(log);
    }

    await recordAudit({
      req,
      action: 'COMMUNICATION_SENT',
      entityType: 'CommunicationLog',
      details: { channel, audience, sentCount, skippedOptOut, testMode },
    });

    res.status(201).json({
      sentCount,
      skippedOptOut,
      totalTargeted: targets.length,
      isTestMode: testMode,
      logs: createdLogs,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
