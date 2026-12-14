import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema(
  {
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    category: {
      type: String,
      enum: ['Facility', 'Trainer', 'Equipment', 'Cleanliness', 'Billing', 'Classes', 'Suggestion', 'Other'],
      default: 'Suggestion',
    },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    status: { type: String, enum: ['Open', 'In Progress', 'Resolved'], default: 'Open', index: true },
    response: { type: String, default: '' },
    respondedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Feedback = mongoose.model('Feedback', feedbackSchema);
