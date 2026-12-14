import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    subjectType: { type: String, enum: ['member', 'staff'], default: 'member', index: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    checkInTime: { type: Date, default: Date.now, index: true },
    checkOutTime: { type: Date, default: null },
    dateString: { type: String, required: true, index: true }, // YYYY-MM-DD in Asia/Kolkata
    method: { type: String, enum: ['manual', 'qr'], default: 'manual' },
    statusAtCheckIn: {
      type: String,
      enum: ['active', 'expiring_soon', 'expired', 'frozen', 'inactive', 'staff'],
      default: 'active',
    },
    warningNote: { type: String, default: '' },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const Attendance = mongoose.model('Attendance', attendanceSchema);
