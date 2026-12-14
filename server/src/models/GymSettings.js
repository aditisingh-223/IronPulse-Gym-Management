import mongoose from 'mongoose';

const holidaySchema = new mongoose.Schema(
  {
    date: { type: String, required: true }, // YYYY-MM-DD
    name: { type: String, required: true },
  },
  { _id: true }
);

const gymSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    gymName: { type: String, default: 'IronPulse Fitness Studio' },
    tagline: { type: String, default: 'Strength • Conditioning • Recovery' },
    phone: { type: String, default: '+91 98765 43210' },
    email: { type: String, default: 'hello@ironpulse.in' },
    address: { type: String, default: '42 Indiranagar 100 Feet Road, Bengaluru, Karnataka 560038' },
    gstin: { type: String, default: '29AABCI1234F1Z5' },
    logoUrl: { type: String, default: '' },
    currency: { type: String, default: 'INR' },
    timezone: { type: String, default: 'Asia/Kolkata' },
    timings: {
      weekdays: { type: String, default: '05:30 AM – 10:30 PM' },
      saturday: { type: String, default: '06:00 AM – 09:30 PM' },
      sunday: { type: String, default: '07:00 AM – 02:00 PM' },
    },
    holidays: [holidaySchema],
    receiptPrefix: { type: String, default: 'RCP' },
    receiptNextSeq: { type: Number, default: 1001 },
    invoiceNextSeq: { type: Number, default: 5001 },
    storeReceiptNextSeq: { type: Number, default: 2001 },
    receiptFooter: {
      type: String,
      default: 'Thank you for training with IronPulse! Fees once paid are non-refundable and non-transferable.',
    },
    termsAndConditions: {
      type: String,
      default: 'Membership is valid only for the registered individual. Please carry your QR pass for entry.',
    },
  },
  { timestamps: true }
);

export const GymSettings = mongoose.model('GymSettings', gymSettingsSchema);
