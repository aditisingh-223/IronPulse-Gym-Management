import mongoose from 'mongoose';

const enquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true, default: '' },
    source: {
      type: String,
      enum: ['Walk-in', 'Instagram', 'Google', 'Referral', 'Website', 'Other'],
      default: 'Walk-in',
    },
    interestedPlan: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', default: null },
    followUpDate: { type: Date, default: null },
    trialDate: { type: Date, default: null },
    trialCompleted: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['New', 'Contacted', 'Trial Scheduled', 'Trial Completed', 'Converted', 'Lost'],
      default: 'New',
      index: true,
    },
    notes: { type: String, default: '' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    convertedMemberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null },
  },
  { timestamps: true }
);

export const Enquiry = mongoose.model('Enquiry', enquirySchema);
