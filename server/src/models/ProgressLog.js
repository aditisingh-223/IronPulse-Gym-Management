import mongoose from 'mongoose';

const progressLogSchema = new mongoose.Schema(
  {
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    date: { type: Date, default: Date.now, index: true },
    weightKg: { type: Number, required: true, min: 20, max: 350 },
    heightCm: { type: Number, default: 170, min: 80, max: 250 },
    bmi: { type: Number, default: 0 },
    bodyFatPct: { type: Number, default: null },
    chestCm: { type: Number, default: null },
    waistCm: { type: Number, default: null },
    hipsCm: { type: Number, default: null },
    armCm: { type: Number, default: null },
    thighCm: { type: Number, default: null },
    photoUrl: { type: String, default: '' },
    photoConsent: { type: Boolean, default: false },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export const ProgressLog = mongoose.model('ProgressLog', progressLogSchema);
