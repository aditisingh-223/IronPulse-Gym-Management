import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    bookedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
  },
  { _id: false }
);

const waitlistSchema = new mongoose.Schema(
  {
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const gymClassSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Yoga', 'HIIT', 'Strength', 'CrossFit', 'Zumba', 'Spinning', 'Mobility', 'Boxing'],
      default: 'Strength',
    },
    trainerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    startTime: { type: Date, required: true, index: true },
    durationMinutes: { type: Number, default: 60, min: 15 },
    room: { type: String, default: 'Main Studio' },
    capacity: { type: Number, default: 15, min: 1 },
    description: { type: String, default: '' },
    bookings: [bookingSchema],
    waitlist: [waitlistSchema],
    isCancelled: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const GymClass = mongoose.model('GymClass', gymClassSchema);
