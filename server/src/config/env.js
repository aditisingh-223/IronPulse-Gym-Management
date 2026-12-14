import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

process.env.TZ = process.env.TZ || 'Asia/Kolkata';

export const env = {
  port: Number(process.env.PORT) || 5055,
  nodeEnv: process.env.NODE_ENV || 'development',
  tz: process.env.TZ || 'Asia/Kolkata',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/ironpulse_gym',
  jwtSecret: process.env.JWT_SECRET || 'ironpulse_dev_secret_key_change_in_production_2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  twilioSid: process.env.TWILIO_ACCOUNT_SID || '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || '',
  twilioSmsFrom: process.env.TWILIO_SMS_FROM || '',
  twilioWhatsappFrom: process.env.TWILIO_WHATSAPP_FROM || '',
  smtpHost: process.env.SMTP_HOST || '',
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'noreply@ironpulse.in',
};

export const isRazorpayTestMode = () => !env.razorpayKeyId || !env.razorpayKeySecret;
export const isSmsTestMode = () => !env.twilioSid || !env.twilioAuthToken || !env.twilioSmsFrom;
export const isWhatsappTestMode = () => !env.twilioSid || !env.twilioAuthToken || !env.twilioWhatsappFrom;
export const isEmailTestMode = () => !env.smtpHost || !env.smtpUser || !env.smtpPass;
