import React, { useEffect, useState } from 'react';
import { AlertTriangle, Ban, Plus, ShoppingBag, ShoppingCart } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatISTDate, hasRole } from '../utils/format';
import { ConfirmModal, EmptyState, ErrorState, GlassCard, LoadingState, Modal, StatusBadge } from '../components/UI';

export default function StorePage() {
  const { user } = useAuth();
  const canEditCatalog = hasRole(user, 'owner', 'manager');

  const [tab, setTab] = useState('products'); // products | sales
  const [products, setProducts] = useState([]);
  const [lowStockCount, setLowStockCount] = useState(0);
  const [sales, setSales] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Product modal
  const [prodOpen, setProdOpen] = useState(false);
  const [editingProd, setEditingProd] = useState(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    sku: '',
    category: 'Supplements',
    price: 0,
    costPrice: 0,
    stock: 10,
    lowStockThreshold: 5,
    unit: 'pcs',
  });

  // POS Sale modal
  const [saleOpen, setSaleOpen] = useState(false);
  const [saleMemberId, setSaleMemberId] = useState('');
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [method, setMethod] = useState('upi');
  const [cart, setCart] = useState([]);

  // Cancel sale
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [pRes, sRes, mRes] = await Promise.all([
        api.get('/store/products'),
        api.get('/store/sales'),
        api.get('/members?limit=100'),
      ]);
      setProducts(pRes.products || []);
      setLowStockCount(pRes.lowStockCount || 0);
      setSales(sRes.sales || []);
      setMembers(mRes.members || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (editingProd) {
      await api.put(`/store/products/${editingProd._id}`, prodForm);
    } else {
      await api.post('/store/products', prodForm);
    }
    setProdOpen(false);
    await load();
  };

  const addToCart = (prod) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === prod._id);
      if (existing) {
        return prev.map((i) => (i.productId === prod._id ? { ...i, qty: Math.min(prod.stock, i.qty + 1) } : i));
      }
      return [...prev, { productId: prod._id, name: prod.name, price: prod.price, maxStock: prod.stock, qty: 1 }];
    });
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return;
    await api.post('/store/sales', {
      memberId: saleMemberId || null,
      customerName: saleMemberId ? members.find((m) => m._id === saleMemberId)?.name || customerName : customerName,
      method,
      items: cart.map((c) => ({ productId: c.productId, qty: c.qty })),
    });
    setCart([]);
    setSaleOpen(false);
    await load();
  };

  const confirmCancelSale = async () => {
    if (!cancelTarget || cancelReason.trim().length < 3) return;
    await api.post(`/store/sales/${cancelTarget._id}/cancel`, { reason: cancelReason.trim() });
    setCancelTarget(null);
    setCancelReason('');
    await load();
  };

  if (loading) return <LoadingState label="Loading store & inventory..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const cartTotal = cart.reduce((s, c) => s + c.price * c.qty, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Supplement Store & POS</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Manage supplements, shakes & merchandise, track low stock, and record POS sales.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setSaleOpen(true)} className="btn-primary">
            <ShoppingCart className="w-4 h-4" /> New POS Sale
          </button>
          {canEditCatalog && (
            <button
              onClick={() => {
                setEditingProd(null);
                setProdForm({ name: '', sku: '', category: 'Supplements', price: 0, costPrice: 0, stock: 10, lowStockThreshold: 5, unit: 'pcs' });
                setProdOpen(true);
              }}
              className="btn-secondary"
            >
              <Plus className="w-4 h-4" /> Add Product
            </button>
          )}
        </div>
      </div>

      {lowStockCount > 0 && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          {lowStockCount} product(s) have reached or fallen below their low-stock threshold!
        </div>
      )}

      <div className="flex gap-2">
        <button onClick={() => setTab('products')} className={tab === 'products' ? 'btn-primary' : 'btn-secondary'}>
          <ShoppingBag className="w-4 h-4" /> Products ({products.length})
        </button>
        <button onClick={() => setTab('sales')} className={tab === 'sales' ? 'btn-primary' : 'btn-secondary'}>
          Sales History ({sales.length})
        </button>
      </div>

      {tab === 'products' ? (
        products.length === 0 ? (
          <EmptyState title="No products in store" />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {products.map((p) => {
              const isLow = p.stock <= p.lowStockThreshold;
              return (
                <GlassCard key={p._id} hover className="p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex justify-between items-start gap-2">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                        {p.category}
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          isLow ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {p.stock} {p.unit} left
                      </span>
                    </div>
                    <h3 className="font-bold text-base mt-2">{p.name}</h3>
                    <p className="text-xs text-slate-500">SKU: {p.sku}</p>
                    <p className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-2">
                      {formatINR(p.price)}
                    </p>
                  </div>
                  <div className="flex gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                    <button
                      disabled={p.stock <= 0}
                      onClick={() => {
                        addToCart(p);
                        setSaleOpen(true);
                      }}
                      className="btn-primary flex-1 py-1.5 text-xs"
                    >
                      Sell
                    </button>
                    {canEditCatalog && (
                      <button
                        onClick={() => {
                          setEditingProd(p);
                          setProdForm(p);
                          setProdOpen(true);
                        }}
                        className="btn-secondary py-1.5 px-3 text-xs"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )
      ) : sales.length === 0 ? (
        <EmptyState title="No store sales recorded yet" />
      ) : (
        <GlassCard className="p-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500 border-b border-slate-200/70 dark:border-slate-700/70">
                  <th className="pb-2">Receipt #</th>
                  <th className="pb-2">Customer</th>
                  <th className="pb-2">Items</th>
                  <th className="pb-2">Date</th>
                  <th className="pb-2 text-right">Total</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/60">
                {sales.map((s) => (
                  <tr key={s._id}>
                    <td className="py-2.5 font-mono text-xs font-bold">{s.receiptNumber}</td>
                    <td className="py-2.5 text-xs">
                      {s.memberId ? `${s.memberId.name} (${s.memberId.memberCode})` : s.customerName}
                    </td>
                    <td className="py-2.5 text-xs">{s.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}</td>
                    <td className="py-2.5 text-xs">{formatISTDate(s.saleDate, true)}</td>
                    <td className="py-2.5 text-right font-bold">{formatINR(s.totalAmount)}</td>
                    <td className="py-2.5"><StatusBadge status={s.status} /></td>
                    <td className="py-2.5 text-right">
                      {s.status === 'completed' && (
                        <button
                          onClick={() => {
                            setCancelTarget(s);
                            setCancelReason('');
                          }}
                          className="p-1.5 text-rose-600"
                          title="Cancel Sale"
                        >
                          <Ban className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {/* Product Modal */}
      <Modal open={prodOpen} onClose={() => setProdOpen(false)} title={editingProd ? 'Edit Product' : 'Add Product'}>
        <form onSubmit={handleSaveProduct} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input type="text" required placeholder="Product Name *" className="input-field col-span-2" value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} />
            <input type="text" required placeholder="SKU *" className="input-field" value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} />
            <select className="input-field" value={prodForm.category} onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}>
              {['Supplements', 'Beverages', 'Apparel', 'Accessories', 'Gear'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <div>
              <label className="block text-xs mb-1">Selling Price (₹)</label>
              <input type="number" required min={0} className="input-field" value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs mb-1">Stock Qty</label>
              <input type="number" required min={0} className="input-field" value={prodForm.stock} onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs mb-1">Low Stock Alert Threshold</label>
              <input type="number" min={0} className="input-field" value={prodForm.lowStockThreshold} onChange={(e) => setProdForm({ ...prodForm, lowStockThreshold: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs mb-1">Unit</label>
              <input type="text" className="input-field" value={prodForm.unit} onChange={(e) => setProdForm({ ...prodForm, unit: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setProdOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Product</button>
          </div>
        </form>
      </Modal>

      {/* POS Sale Modal */}
      <Modal open={saleOpen} onClose={() => setSaleOpen(false)} title="Store POS Checkout" maxWidth="max-w-lg">
        <form onSubmit={handleCheckout} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Member (Optional)</label>
              <select className="input-field" value={saleMemberId} onChange={(e) => setSaleMemberId(e.target.value)}>
                <option value="">Walk-in Customer</option>
                {members.map((m) => (
                  <option key={m._id} value={m._id}>{m.memberCode} — {m.name}</option>
                ))}
              </select>
            </div>
            {!saleMemberId && (
              <div>
                <label className="block text-xs font-semibold mb-1">Customer Name</label>
                <input type="text" className="input-field" value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Add Item to Cart</label>
            <select
              className="input-field"
              value=""
              onChange={(e) => {
                const p = products.find((x) => x._id === e.target.value);
                if (p) addToCart(p);
              }}
            >
              <option value="">-- Select Product --</option>
              {products
                .filter((p) => p.stock > 0)
                .map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} — {formatINR(p.price)} ({p.stock} left)
                  </option>
                ))}
            </select>
          </div>

          {cart.length > 0 && (
            <div className="space-y-2 p-3 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 text-xs">
              {cart.map((item) => (
                <div key={item.productId} className="flex items-center justify-between gap-2">
                  <span className="font-semibold flex-1">{item.name}</span>
                  <input
                    type="number"
                    min={1}
                    max={item.maxStock}
                    className="input-field w-16 py-1 text-center"
                    value={item.qty}
                    onChange={(e) =>
                      setCart((prev) =>
                        prev.map((c) => (c.productId === item.productId ? { ...c, qty: Number(e.target.value) } : c))
                      )
                    }
                  />
                  <span className="font-bold w-20 text-right">{formatINR(item.price * item.qty)}</span>
                </div>
              ))}
              <div className="pt-2 border-t border-slate-300 dark:border-slate-700 flex justify-between font-extrabold text-sm">
                <span>Total</span>
                <span>{formatINR(cartTotal)}</span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1">Payment Method</label>
            <select className="input-field" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
            </select>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSaleOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={cart.length === 0} className="btn-primary">
              Complete Sale ({formatINR(cartTotal)})
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancelSale}
        title={`Cancel Sale ${cancelTarget?.receiptNumber}`}
        message="Cancelling restores product stock without deleting the financial record."
        confirmLabel="Cancel Sale"
      >
        <input
          type="text"
          placeholder="Cancellation reason..."
          className="input-field"
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
        />
      </ConfirmModal>
    </div>
  );
}
