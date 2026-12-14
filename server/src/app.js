import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { uploadsDir } from './middleware/upload.js';

import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import staffRoutes from './routes/staff.js';
import plansRoutes from './routes/plans.js';
import membersRoutes from './routes/members.js';
import attendanceRoutes from './routes/attendance.js';
import paymentsRoutes from './routes/payments.js';
import razorpayRoutes from './routes/razorpay.js';
import enquiriesRoutes from './routes/enquiries.js';
import trainingRoutes from './routes/training.js';
import classesRoutes from './routes/classes.js';
import storeRoutes from './routes/store.js';
import equipmentRoutes from './routes/equipment.js';
import expensesRoutes from './routes/expenses.js';
import communicationsRoutes from './routes/communications.js';
import feedbackRoutes from './routes/feedback.js';
import reportsRoutes from './routes/reports.js';
import settingsRoutes from './routes/settings.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use('/uploads', express.static(uploadsDir));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timezone: env.tz, currency: 'INR' });
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/plans', plansRoutes);
app.use('/api/members', membersRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/razorpay', razorpayRoutes);
app.use('/api/enquiries', enquiriesRoutes);
app.use('/api/training', trainingRoutes);
app.use('/api/classes', classesRoutes);
app.use('/api/store', storeRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/expenses', expensesRoutes);
app.use('/api/communications', communicationsRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/settings', settingsRoutes);

// Serve built client in production if present
const clientDist = path.resolve(__dirname, '../../client/dist');
app.use(express.static(clientDist));

app.use((err, _req, res, _next) => {
  console.error(err);
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate entry detected. Please check unique fields.' });
  }
  const status = err.status || 500;
  res.status(status).json({ message: err.message || 'Internal server error' });
});

export default app;
