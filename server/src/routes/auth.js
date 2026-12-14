import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Member } from '../models/Member.js';
import {
  authenticate,
  clearAuthCookie,
  loginRateLimiter,
  setAuthCookie,
  signToken,
} from '../middleware/auth.js';
import { recordAudit } from '../utils/audit.js';
import { upload } from '../middleware/upload.js';
import { isEmailTestMode, isRazorpayTestMode, isSmsTestMode, isWhatsappTestMode } from '../config/env.js';

const router = express.Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

router.post('/login', loginRateLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Please enter a valid email and password.' });
    }
    const { email, password } = parsed.data;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(user);
    setAuthCookie(res, token);

    await recordAudit({
      req,
      actor: user,
      action: 'LOGIN',
      entityType: 'User',
      entityId: user._id,
      details: { email: user.email },
    });

    const safeUser = user.toObject();
    delete safeUser.passwordHash;
    res.json({ user: safeUser });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', authenticate, async (req, res) => {
  await recordAudit({
    req,
    action: 'LOGOUT',
    entityType: 'User',
    entityId: req.user._id,
  });
  clearAuthCookie(res);
  res.json({ message: 'Logged out successfully.' });
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    let memberProfile = null;
    if (req.user.role === 'member') {
      memberProfile = await Member.findOne({
        $or: [{ _id: req.user.memberProfile }, { userId: req.user._id }],
      })
        .populate('planId')
        .populate('assignedTrainer', 'name phone email')
        .lean();
    }
    res.json({
      user: req.user,
      memberProfile,
      integrationModes: {
        razorpayTestMode: isRazorpayTestMode(),
        smsTestMode: isSmsTestMode(),
        whatsappTestMode: isWhatsappTestMode(),
        emailTestMode: isEmailTestMode(),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', loginRateLimiter, async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ message: 'Email is required.' });

    const user = await User.findOne({ email });
    if (!user) {
      return res.json({
        message: 'If an account matches this email, password reset instructions have been prepared.',
      });
    }

    const rawToken = crypto.randomBytes(20).toString('hex');
    const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetToken = hashed;
    user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    await recordAudit({
      req,
      actor: user,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'User',
      entityId: user._id,
    });

    const testMode = isEmailTestMode();
    res.json({
      message: testMode
        ? 'SMTP keys are not configured (Test Mode). Use the reset token below within 30 minutes.'
        : 'Password reset link has been emailed.',
      testMode,
      ...(testMode ? { resetToken: rawToken } : {}),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const schema = z.object({
      token: z.string().min(10),
      newPassword: z.string().min(6, 'Password must be at least 6 characters'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid input' });
    }
    const hashed = crypto.createHash('sha256').update(parsed.data.token).digest('hex');
    const user = await User.findOne({
      resetToken: hashed,
      resetTokenExpires: { $gt: new Date() },
    }).select('+resetToken +resetTokenExpires +passwordHash');

    if (!user) {
      return res.status(400).json({ message: 'Reset token is invalid or has expired.' });
    }

    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    user.resetToken = undefined;
    user.resetTokenExpires = undefined;
    await user.save();

    await recordAudit({
      req,
      actor: user,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'User',
      entityId: user._id,
    });

    res.json({ message: 'Password updated successfully. You may now sign in.' });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', authenticate, async (req, res, next) => {
  try {
    const schema = z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(6, 'New password must be at least 6 characters'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Invalid input' });
    }
    const user = await User.findById(req.user._id).select('+passwordHash');
    const ok = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!ok) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }
    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await user.save();

    await recordAudit({
      req,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user._id,
    });

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

router.put('/me', authenticate, upload.single('avatar'), async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const { name, phone, designation } = req.body;
    if (name && String(name).trim().length >= 2) user.name = String(name).trim();
    if (phone !== undefined) user.phone = String(phone).trim();
    if (designation !== undefined && user.role !== 'member') {
      user.designation = String(designation).trim();
    }
    if (req.file) {
      user.avatar = `/uploads/${req.file.filename}`;
    }
    await user.save();

    await recordAudit({
      req,
      action: 'PROFILE_UPDATED',
      entityType: 'User',
      entityId: user._id,
      details: { name: user.name },
    });

    const safe = user.toObject();
    delete safe.passwordHash;
    res.json({ user: safe });
  } catch (err) {
    next(err);
  }
});

export default router;
