import express from 'express';
import { Product } from '../models/Product.js';
import { StoreSale } from '../models/StoreSale.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { nextSequence, recordAudit } from '../utils/audit.js';
import { formatReceiptNumber } from '../utils/billing.js';

const router = express.Router();

router.get('/products', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const query = {};
    if (req.query.lowStockOnly === 'true') {
      query.$expr = { $lte: ['$stock', '$lowStockThreshold'] };
    }
    if (req.query.search) {
      const regex = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: regex }, { sku: regex }, { category: regex }];
    }
    const products = await Product.find(query).sort({ name: 1 }).lean();
    const lowStockCount = products.filter((p) => p.isActive && p.stock <= p.lowStockThreshold).length;
    res.json({ products, lowStockCount });
  } catch (err) {
    next(err);
  }
});

router.post('/products', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const { name, sku, category, price, costPrice, stock, lowStockThreshold, unit } = req.body;
    if (!name || !sku) return res.status(400).json({ message: 'Product name and SKU are required.' });
    const product = await Product.create({
      name,
      sku: String(sku).toUpperCase(),
      category: category || 'Supplements',
      price: Number(price) || 0,
      costPrice: Number(costPrice) || 0,
      stock: Math.max(0, Number(stock) || 0),
      lowStockThreshold: Math.max(0, Number(lowStockThreshold) || 5),
      unit: unit || 'pcs',
    });
    res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
});

router.put('/products/:id', authenticate, authorize('owner', 'manager'), async (req, res, next) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true }).lean();
    if (!product) return res.status(404).json({ message: 'Product not found.' });
    res.json({ product });
  } catch (err) {
    next(err);
  }
});

router.get('/sales', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const [total, sales] = await Promise.all([
      StoreSale.countDocuments(),
      StoreSale.find()
        .populate('memberId', 'memberCode name phone')
        .populate('soldBy', 'name')
        .sort({ saleDate: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);
    res.json({
      sales,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/sales', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const { items = [], memberId, customerName, customerPhone, method = 'cash' } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Select at least one product to sell.' });
    }

    const saleItems = [];
    let totalAmount = 0;

    for (const item of items) {
      const qty = Math.max(1, Number(item.qty) || 1);
      const product = await Product.findById(item.productId);
      if (!product || !product.isActive) {
        return res.status(404).json({ message: 'Product not found or inactive.' });
      }
      if (product.stock < qty) {
        return res.status(400).json({ message: `Insufficient stock for ${product.name} (${product.stock} left).` });
      }
      const lineTotal = product.price * qty;
      totalAmount += lineTotal;
      saleItems.push({
        productId: product._id,
        name: product.name,
        qty,
        unitPrice: product.price,
        lineTotal,
      });
    }

    // Deduct stock
    for (const item of saleItems) {
      await Product.findByIdAndUpdate(item.productId, { $inc: { stock: -item.qty } });
    }

    const seq = await nextSequence('storeReceiptNextSeq');
    const receiptNumber = formatReceiptNumber('STR', seq);

    const sale = await StoreSale.create({
      receiptNumber,
      memberId: memberId || null,
      customerName: customerName || 'Walk-in Customer',
      customerPhone: customerPhone || '',
      items: saleItems,
      totalAmount,
      method,
      soldBy: req.user._id,
    });

    await recordAudit({
      req,
      action: 'STORE_SALE_RECORDED',
      entityType: 'StoreSale',
      entityId: sale._id,
      details: { receiptNumber, totalAmount, itemCount: saleItems.length },
    });

    const populated = await StoreSale.findById(sale._id)
      .populate('memberId', 'memberCode name')
      .populate('soldBy', 'name')
      .lean();
    res.status(201).json({ sale: populated });
  } catch (err) {
    next(err);
  }
});

router.post('/sales/:id/cancel', authenticate, authorize('owner', 'manager', 'receptionist'), async (req, res, next) => {
  try {
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 3) {
      return res.status(400).json({ message: 'Cancellation reason is required.' });
    }
    const sale = await StoreSale.findById(req.params.id);
    if (!sale) return res.status(404).json({ message: 'Sale not found.' });
    if (sale.status === 'cancelled') return res.status(400).json({ message: 'Already cancelled.' });

    sale.status = 'cancelled';
    sale.cancelReason = reason;
    await sale.save();

    // Restore stock
    for (const item of sale.items) {
      await Product.findByIdAndUpdate(item.productId, { $inc: { stock: item.qty } });
    }

    await recordAudit({
      req,
      action: 'STORE_SALE_CANCELLED',
      entityType: 'StoreSale',
      entityId: sale._id,
      details: { receiptNumber: sale.receiptNumber, reason },
    });

    res.json({ sale });
  } catch (err) {
    next(err);
  }
});

export default router;
