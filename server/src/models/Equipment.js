import mongoose from 'mongoose';

const serviceLogSchema = new mongoose.Schema(
  {
    date: { type: Date, default: Date.now },
    type: { type: String, enum: ['Service', 'Repair', 'Inspection'], default: 'Service' },
    cost: { type: Number, default: 0, min: 0 },
    technician: { type: String, default: '' },
    notes: { type: String, default: '' },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const equipmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    assetCode: { type: String, required: true, unique: true, trim: true },
    category: {
      type: String,
      enum: ['Cardio', 'Strength', 'Free Weights', 'Machines', 'Functional', 'Other'],
      default: 'Strength',
    },
    brand: { type: String, default: '' },
    purchaseDate: { type: Date, default: Date.now },
    purchaseCost: { type: Number, default: 0, min: 0 },
    warrantyExpiry: { type: Date, default: null },
    lastServiceDate: { type: Date, default: null },
    nextServiceDate: { type: Date, default: null, index: true },
    status: {
      type: String,
      enum: ['Operational', 'Needs Service', 'Under Repair', 'Retired'],
      default: 'Operational',
    },
    location: { type: String, default: 'Main Floor' },
    serviceLogs: [serviceLogSchema],
  },
  { timestamps: true }
);

export const Equipment = mongoose.model('Equipment', equipmentSchema);
