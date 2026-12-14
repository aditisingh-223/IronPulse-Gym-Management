import mongoose from 'mongoose';

const saleItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const storeSaleSchema = new mongoose.Schema(
  {
    receiptNumber: { type: String, required: true, unique: true },
    memberId: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null },
    customerName: { type: String, default: 'Walk-in Customer' },
    customerPhone: { type: String, default: '' },
    items: [saleItemSchema],
    totalAmount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: ['cash', 'upi', 'card', 'razorpay'], default: 'cash' },
    status: { type: String, enum: ['completed', 'cancelled'], default: 'completed' },
    cancelReason: { type: String, default: '' },
    soldBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    saleDate: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

export const StoreSale = mongoose.model('StoreSale', storeSaleSchema);
