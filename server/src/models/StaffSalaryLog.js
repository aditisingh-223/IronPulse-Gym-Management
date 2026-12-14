import mongoose from 'mongoose';

const staffSalaryLogSchema = new mongoose.Schema(
  {
    staffId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    month: { type: String, required: true }, // YYYY-MM
    baseSalary: { type: Number, default: 0, min: 0 },
    commissionAmount: { type: Number, default: 0, min: 0 },
    bonus: { type: Number, default: 0, min: 0 },
    deductions: { type: Number, default: 0, min: 0 },
    netPaid: { type: Number, required: true, min: 0 },
    method: { type: String, enum: ['bank_transfer', 'upi', 'cash'], default: 'bank_transfer' },
    paidAt: { type: Date, default: Date.now },
    notes: { type: String, default: '' },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const StaffSalaryLog = mongoose.model('StaffSalaryLog', staffSalaryLogSchema);
