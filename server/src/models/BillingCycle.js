import mongoose from 'mongoose';

const billingCycleSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true, index: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', required: true },
    planName: { type: String, required: true },
    type: { type: String, enum: ['new', 'renewal'], default: 'new' },
    basePrice: { type: Number, required: true, min: 0 },
    joiningFee: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    totalPayable: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    dueAmount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['paid', 'partial', 'unpaid', 'cancelled'], default: 'unpaid' },
    startDate: { type: Date, required: true },
    expiryDate: { type: Date, required: true },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const BillingCycle = mongoose.model('BillingCycle', billingCycleSchema);
