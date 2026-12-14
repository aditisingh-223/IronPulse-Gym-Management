import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, default: '' },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['owner', 'manager', 'receptionist', 'trainer', 'member'],
      default: 'member',
      index: true,
    },
    isActive: { type: Boolean, default: true },
    avatar: { type: String, default: '' },
    designation: { type: String, default: '' },
    shift: { type: String, enum: ['Morning', 'Evening', 'Full Day', 'Custom'], default: 'Full Day' },
    shiftStart: { type: String, default: '06:00' },
    shiftEnd: { type: String, default: '21:00' },
    salary: { type: Number, default: 0, min: 0 },
    commissionRate: { type: Number, default: 0, min: 0, max: 100 },
    joiningDate: { type: Date, default: Date.now },
    memberProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null },
    resetToken: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
