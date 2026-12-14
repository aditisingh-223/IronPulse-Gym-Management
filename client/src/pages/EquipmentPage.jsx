import React, { useEffect, useState } from 'react';
import { Plus, Wrench } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatISTDate, hasRole } from '../utils/format';
import { EmptyState, ErrorState, GlassCard, LoadingState, Modal, StatusBadge } from '../components/UI';

export default function EquipmentPage() {
  const { user } = useAuth();
  const canEdit = hasRole(user, 'owner', 'manager');

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    assetCode: '',
    category: 'Cardio',
    brand: '',
    purchaseCost: 50000,
    nextServiceDate: '',
    status: 'Operational',
    location: 'Main Floor',
  });

  const [serviceTarget, setServiceTarget] = useState(null);
  const [serviceForm, setServiceForm] = useState({
    type: 'Service',
    cost: 1500,
    technician: '',
    notes: '',
    nextServiceDate: '',
    newStatus: 'Operational',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/equipment');
      setItems(res.equipment || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    await api.post('/equipment', form);
    setAddOpen(false);
    await load();
  };

  const handleServiceLog = async (e) => {
    e.preventDefault();
    await api.post(`/equipment/${serviceTarget._id}/service-log`, serviceForm);
    setServiceTarget(null);
    await load();
  };

  if (loading) return <LoadingState label="Loading equipment inventory..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Equipment & Maintenance</h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Track gym machines, warranties, upcoming service dates, and repair logs.
          </p>
        </div>
        {canEdit && (
          <button onClick={() => setAddOpen(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Equipment
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState title="No equipment registered" />
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((eq) => (
            <GlassCard key={eq._id} hover className="p-5 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <p className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-300">{eq.assetCode}</p>
                    <h3 className="font-extrabold text-base">{eq.name}</h3>
                    <p className="text-xs text-slate-500">
                      {eq.category} {eq.brand ? `• ${eq.brand}` : ''} • {eq.location}
                    </p>
                  </div>
                  <StatusBadge status={eq.status} />
                </div>
                <div className="mt-3 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                  <p>Last Service: {formatISTDate(eq.lastServiceDate)}</p>
                  <p>Next Service Due: <strong>{formatISTDate(eq.nextServiceDate)}</strong></p>
                  <p>Warranty Until: {formatISTDate(eq.warrantyExpiry)}</p>
                  <p>Purchase Value: {formatINR(eq.purchaseCost)}</p>
                </div>
                {eq.serviceLogs?.length > 0 && (
                  <div className="mt-3 p-2.5 rounded-xl bg-white/60 dark:bg-slate-800/60 text-[11px]">
                    <p className="font-bold">Latest Log: {eq.serviceLogs[0].type} ({formatISTDate(eq.serviceLogs[0].date)})</p>
                    <p className="text-slate-500">{eq.serviceLogs[0].notes} — {formatINR(eq.serviceLogs[0].cost)}</p>
                  </div>
                )}
              </div>
              {canEdit && (
                <button
                  onClick={() => {
                    setServiceTarget(eq);
                    setServiceForm({ type: 'Service', cost: 1500, technician: '', notes: '', nextServiceDate: '', newStatus: 'Operational' });
                  }}
                  className="btn-secondary w-full py-1.5 text-xs"
                >
                  <Wrench className="w-3.5 h-3.5" /> Log Service / Repair
                </button>
              )}
            </GlassCard>
          ))}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Equipment">
        <form onSubmit={handleAdd} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <input type="text" required placeholder="Equipment Name *" className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input type="text" required placeholder="Asset Code (e.g. EQ-TRD-01) *" className="input-field" value={form.assetCode} onChange={(e) => setForm({ ...form, assetCode: e.target.value })} />
            <select className="input-field" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {['Cardio', 'Strength', 'Free Weights', 'Machines', 'Functional', 'Other'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input type="text" placeholder="Brand" className="input-field" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            <input type="number" placeholder="Cost (INR)" className="input-field" value={form.purchaseCost} onChange={(e) => setForm({ ...form, purchaseCost: e.target.value })} />
            <div>
              <label className="block text-[10px] mb-0.5">Next Service Date</label>
              <input type="date" className="input-field" value={form.nextServiceDate} onChange={(e) => setForm({ ...form, nextServiceDate: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Equipment</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(serviceTarget)} onClose={() => setServiceTarget(null)} title={`Service / Repair — ${serviceTarget?.name}`} maxWidth="max-w-md">
        <form onSubmit={handleServiceLog} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select className="input-field" value={serviceForm.type} onChange={(e) => setServiceForm({ ...serviceForm, type: e.target.value })}>
              <option value="Service">Service</option>
              <option value="Repair">Repair</option>
              <option value="Inspection">Inspection</option>
            </select>
            <input type="number" placeholder="Cost (INR)" className="input-field" value={serviceForm.cost} onChange={(e) => setServiceForm({ ...serviceForm, cost: e.target.value })} />
          </div>
          <input type="text" placeholder="Technician Name" className="input-field" value={serviceForm.technician} onChange={(e) => setServiceForm({ ...serviceForm, technician: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] mb-0.5">Next Service Date</label>
              <input type="date" className="input-field" value={serviceForm.nextServiceDate} onChange={(e) => setServiceForm({ ...serviceForm, nextServiceDate: e.target.value })} />
            </div>
            <div>
              <label className="block text-[10px] mb-0.5">Updated Status</label>
              <select className="input-field" value={serviceForm.newStatus} onChange={(e) => setServiceForm({ ...serviceForm, newStatus: e.target.value })}>
                <option value="Operational">Operational</option>
                <option value="Needs Service">Needs Service</option>
                <option value="Under Repair">Under Repair</option>
                <option value="Retired">Retired</option>
              </select>
            </div>
          </div>
          <textarea rows={2} placeholder="Service notes" className="input-field" value={serviceForm.notes} onChange={(e) => setServiceForm({ ...serviceForm, notes: e.target.value })} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setServiceTarget(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Log</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
