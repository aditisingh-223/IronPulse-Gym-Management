import mongoose from 'mongoose';

const freezeSchema = new mongoose.Schema(
  {
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    days: { type: Number, required: true, min: 1 },
    reason: { type: String, default: '' },
    extendedExpiry: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const memberSchema = new mongoose.Schema(
  {
    memberCode: { type: String, required: true, unique: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, required: true, trim: true, index: true },
    phone: { type: String, required: true, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    gender: { type: String, enum: ['Male', 'Female', 'Other'], default: 'Male' },
    dob: { type: Date, default: null },
    address: { type: String, default: '' },
    photo: { type: String, default: '' },
    qrCodeToken: { type: String, required: true, unique: true, index: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', default: null },
    assignedTrainer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    startDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null, index: true },
    status: {
      type: String,
      enum: ['active', 'expired', 'frozen', 'inactive'],
      default: 'active',
      index: true,
    },
    frozenUntil: { type: Date, default: null },
    freezeHistory: [freezeSchema],
    healthNotes: {
      bloodGroup: { type: String, default: '' },
      medicalConditions: { type: String, default: '' },
      allergies: { type: String, default: '' },
      injuries: { type: String, default: '' },
      fitnessGoal: { type: String, default: '' },
      emergencyContactName: { type: String, default: '' },
      emergencyContactPhone: { type: String, default: '' },
    },
    communicationPrefs: {
      whatsappOptOut: { type: Boolean, default: false },
      smsOptOut: { type: Boolean, default: false },
      emailOptOut: { type: Boolean, default: false },
    },
    currentCycleTotal: { type: Number, default: 0, min: 0 },
    currentCyclePaid: { type: Number, default: 0, min: 0 },
    currentCycleDue: { type: Number, default: 0, min: 0 },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

export const Member = mongoose.model('Member', memberSchema);
