import React, { useEffect, useState } from 'react';
import { LogOut, Plus, Trash2, FileText, Gift, Copy, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Order, Prescription } from '../types';
import { apiRequest, formatINR } from '../services/api';

const ORDER_MILESTONES = [
  'Order Placed',
  'Payment Confirmed',
  'Processing',
  'Lens Customization',
  'Quality Check',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

export const AccountPage: React.FC = () => {
  const { user, authLogin, authLogout, refreshUser, accountTab, navigate, showToast, notifications } = useStore();

  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot' | 'admin-setup'>('login');
  const [adminSetupRequired, setAdminSetupRequired] = useState(false);
  const [envPasscodeSet, setEnvPasscodeSet] = useState(false);

  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', referralCode: '', passcode: '' });
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<string>(accountTab || 'orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);

  const [rxForm, setRxForm] = useState({
    label: 'Everyday Distance Rx',
    type: 'Single Vision' as Prescription['type'],
    patientName: '',
    odSph: '-1.25',
    odCyl: '-0.25',
    odAxis: '90',
    odAdd: '',
    odPd: '31.5',
    osSph: '-1.50',
    osCyl: '0.00',
    osAxis: '0',
    osAdd: '',
    osPd: '31.5',
    pdTotal: '63',
    dualPd: false,
    notes: '',
    fileName: '',
    fileMimeType: '',
    fileBase64: '',
  });
  const [showRxForm, setShowRxForm] = useState(false);

  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    pincode: '',
  });

  useEffect(() => {
    setTab(accountTab || 'orders');
  }, [accountTab]);

  useEffect(() => {
    apiRequest<{ adminSetupRequired: boolean; envPasscodeConfigured: boolean }>('/api/auth/setup-status')
      .then((res) => {
        setAdminSetupRequired(res.adminSetupRequired);
        setEnvPasscodeSet(res.envPasscodeConfigured);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ orders: Order[] }>('/api/orders/mine').then((r) => setOrders(r.orders || [])).catch(() => {});
    apiRequest<{ prescriptions: Prescription[] }>('/api/prescriptions').then((r) => setPrescriptions(r.prescriptions || [])).catch(() => {});
    setRxForm((prev) => ({ ...prev, patientName: prev.patientName || user.name }));
    setAddrForm((prev) => ({ ...prev, fullName: prev.fullName || user.name, phone: prev.phone || user.phone || '' }));
  }, [user]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      if (authMode === 'login') {
        const res = await apiRequest('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: form.email, password: form.password }),
        });
        await authLogin(res.token, res.user);
        if (res.user?.role === 'admin') navigate('admin');
        else if (res.user?.role === 'manager') navigate('manager');
      } else if (authMode === 'register') {
        const res = await apiRequest('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            password: form.password,
            phone: form.phone,
            referralCode: form.referralCode || undefined,
          }),
        });
        await authLogin(res.token, res.user);
      } else if (authMode === 'admin-setup') {
        const res = await apiRequest('/api/auth/setup-admin', {
          method: 'POST',
          body: JSON.stringify({
            name: form.name,
            email: form.email,
            password: form.password,
            passcode: form.passcode || undefined,
          }),
        });
        await authLogin(res.token, res.user);
        navigate('admin');
      } else {
        const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: form.email }),
        });
        showToast(res.message, 'info');
      }
    } catch (err: any) {
      setAuthError(err.message || 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRxFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('File must be under 5 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setRxForm((prev) => ({
        ...prev,
        fileName: file.name,
        fileMimeType: file.type,
        fileBase64: String(reader.result),
      }));
    };
    reader.readAsDataURL(file);
  };

  const savePrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ prescription: Prescription }>('/api/prescriptions', {
        method: 'POST',
        body: JSON.stringify({
          label: rxForm.label,
          type: rxForm.type,
          patientName: rxForm.patientName,
          od: { sph: rxForm.odSph, cyl: rxForm.odCyl, axis: rxForm.odAxis, add: rxForm.odAdd, pd: rxForm.odPd },
          os: { sph: rxForm.osSph, cyl: rxForm.osCyl, axis: rxForm.osAxis, add: rxForm.osAdd, pd: rxForm.osPd },
          pdTotal: rxForm.pdTotal,
          dualPd: rxForm.dualPd,
          notes: rxForm.notes,
          fileName: rxForm.fileName || undefined,
          fileMimeType: rxForm.fileMimeType || undefined,
          fileBase64: rxForm.fileBase64 || undefined,
        }),
      });
      setPrescriptions((prev) => [res.prescription, ...prev]);
      setShowRxForm(false);
      showToast('Prescription saved securely.');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const deleteRx = async (id: string) => {
    try {
      await apiRequest(`/api/prescriptions/${id}`, { method: 'DELETE' });
      setPrescriptions((prev) => prev.filter((r) => r.id !== id));
      showToast('Prescription removed.', 'info');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const saveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/profile/addresses', { method: 'POST', body: JSON.stringify(addrForm) });
      await refreshUser();
      setAddrForm({ label: 'Home', fullName: user?.name || '', phone: user?.phone || '', line1: '', city: '', state: '', pincode: '' });
      showToast('Address saved.');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const cancelOrder = async (orderId: string) => {
    try {
      const res = await apiRequest<{ order: Order }>(`/api/orders/${orderId}/cancel`, { method: 'POST' });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      showToast('Order cancelled.');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="p-8 bg-white dark:bg-[#121214] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-6">
          <div className="text-center">
            <h1 className="font-display text-4xl font-semibold text-neutral-950 dark:text-white">
              {authMode === 'login'
                ? 'Sign In'
                : authMode === 'register'
                ? 'Create Account'
                : authMode === 'admin-setup'
                ? 'Claim Admin Access'
                : 'Reset Password'}
            </h1>
            <p className="text-xs text-neutral-500 mt-1.5">
              Access orders, private prescriptions, loyalty points, and saved try-ons.
            </p>
          </div>

          <div className="flex gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-lg text-xs">
            <button type="button" onClick={() => setAuthMode('login')} className={`flex-1 py-1.5 rounded-md ${authMode === 'login' ? 'bg-white dark:bg-neutral-800 shadow-sm font-medium' : 'text-neutral-500'}`}>Sign In</button>
            <button type="button" onClick={() => setAuthMode('register')} className={`flex-1 py-1.5 rounded-md ${authMode === 'register' ? 'bg-white dark:bg-neutral-800 shadow-sm font-medium' : 'text-neutral-500'}`}>Register</button>
            {(adminSetupRequired || envPasscodeSet) && (
              <button type="button" onClick={() => setAuthMode('admin-setup')} className={`flex-1 py-1.5 rounded-md ${authMode === 'admin-setup' ? 'bg-white dark:bg-neutral-800 shadow-sm font-medium' : 'text-neutral-500'}`}>Admin Setup</button>
            )}
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            {(authMode === 'register' || authMode === 'admin-setup') && (
              <div>
                <label className="block text-xs text-neutral-500 mb-1">Full Name</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
              </div>
            )}
            <div>
              <label className="block text-xs text-neutral-500 mb-1">Email Address</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
            </div>
            {authMode !== 'forgot' && (
              <div>
                <label className="block text-xs text-neutral-500 mb-1">Password</label>
                <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
              </div>
            )}
            {authMode === 'register' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">Phone (optional)</label>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </div>
                <div>
                  <label className="block text-xs text-neutral-500 mb-1">Referral Code</label>
                  <input value={form.referralCode} onChange={(e) => setForm({ ...form, referralCode: e.target.value })} placeholder="Optional" className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
                </div>
              </div>
            )}
            {authMode === 'admin-setup' && envPasscodeSet && (
              <div>
                <label className="block text-xs text-neutral-500 mb-1">Admin Setup Passcode</label>
                <input type="password" required value={form.passcode} onChange={(e) => setForm({ ...form, passcode: e.target.value })} className="w-full px-3 py-2.5 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent" />
              </div>
            )}
            <button type="submit" disabled={authBusy} className="w-full py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-sm font-medium rounded-lg disabled:opacity-50">
              {authBusy ? 'Please wait...' : authMode === 'login' ? 'Sign In' : authMode === 'register' ? 'Create Account' : authMode === 'admin-setup' ? 'Claim Admin Account' : 'Send Reset Link'}
            </button>
          </form>

          {authMode === 'login' && (
            <button type="button" onClick={() => setAuthMode('forgot')} className="block mx-auto text-xs text-neutral-500 hover:underline">
              Forgot password?
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1300px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-neutral-800 mb-8">
        <div>
          <p className="text-xs text-[#8C6D46] dark:text-[#C8A97E] capitalize">{user.role} Account · {user.email}</p>
          <h1 className="font-display text-4xl font-semibold text-neutral-950 dark:text-white">
            Welcome, {user.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(user.role === 'admin' || user.role === 'manager') && (
            <button
              type="button"
              onClick={() => navigate(user.role === 'admin' ? 'admin' : 'manager')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#8C6D46] text-white text-xs font-medium rounded-lg"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {user.role === 'admin' ? 'Admin Dashboard' : 'Manager Dashboard'}
            </button>
          )}
          <button
            type="button"
            onClick={authLogout}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-neutral-300 dark:border-neutral-700 text-xs font-medium rounded-lg"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-4 mb-8 border-b border-neutral-200 dark:border-neutral-800 scrollbar-none">
        {[
          { key: 'orders', label: `Orders (${orders.length})` },
          { key: 'prescriptions', label: `Prescriptions (${prescriptions.length})` },
          { key: 'addresses', label: `Addresses (${user.addresses.length})` },
          { key: 'tryons', label: `Saved Try-Ons (${user.savedTryOns.length})` },
          { key: 'rewards', label: `Rewards (${user.loyaltyPoints} pts)` },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              tab === item.key
                ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'orders' && (
        <div className="space-y-6">
          {orders.length === 0 ? (
            <p className="text-sm text-neutral-500 py-10">No orders placed yet. Explore our eyewear collection to get started.</p>
          ) : (
            orders.map((order) => {
              const stageIdx = ORDER_MILESTONES.indexOf(order.orderStatus);
              return (
                <div key={order.id} className="p-6 bg-white dark:bg-[#121214] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-100 dark:border-neutral-800 pb-4">
                    <div>
                      <p className="font-mono-num text-sm font-semibold text-neutral-900 dark:text-white">{order.orderNumber}</p>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {new Date(order.createdAt).toLocaleDateString('en-IN')} · {order.orderStatus} · {order.paymentStatus.toUpperCase()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num text-sm font-semibold">{formatINR(order.totalAmount)}</span>
                      {['Order Placed', 'Payment Confirmed', 'Processing'].includes(order.orderStatus) && (
                        <button type="button" onClick={() => cancelOrder(order.id)} className="text-xs text-rose-600 hover:underline">
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                  {stageIdx >= 0 && (
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 text-[10px]">
                      {ORDER_MILESTONES.map((st, idx) => (
                        <div key={st} className={`pt-2 border-t-2 ${idx <= stageIdx ? 'border-[#8C6D46] text-neutral-900 dark:text-white font-medium' : 'border-neutral-200 dark:border-neutral-800 text-neutral-400'}`}>
                          {st}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="space-y-2 text-xs">
                    {order.items.map((item, i) => (
                      <div key={i} className="flex justify-between text-neutral-600 dark:text-neutral-300">
                        <span>{item.productName} × {item.quantity} · {item.lensPackageName}</span>
                        <span className="font-mono-num">{formatINR((item.unitPrice + item.lensPrice) * item.quantity)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'prescriptions' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-xs text-neutral-500">Prescriptions are private and visible only to you and authorized optometrists.</p>
            <button type="button" onClick={() => setShowRxForm(!showRxForm)} className="inline-flex items-center gap-1.5 px-4 py-2 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg">
              <Plus className="w-3.5 h-3.5" />
              Add Prescription
            </button>
          </div>

          {showRxForm && (
            <form onSubmit={savePrescription} className="p-6 bg-[#F4F2EE] dark:bg-[#121214] rounded-xl space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input required value={rxForm.label} onChange={(e) => setRxForm({ ...rxForm, label: e.target.value })} placeholder="Label (e.g. Office Reading)" className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
                <input required value={rxForm.patientName} onChange={(e) => setRxForm({ ...rxForm, patientName: e.target.value })} placeholder="Patient name" className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
                <select value={rxForm.type} onChange={(e) => setRxForm({ ...rxForm, type: e.target.value as any })} className="px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900">
                  <option>Single Vision</option>
                  <option>Bifocal</option>
                  <option>Progressive</option>
                  <option>Computer / Zero Power</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3 bg-white dark:bg-neutral-900 rounded-lg space-y-2">
                  <p className="font-semibold">Right Eye (OD)</p>
                  <div className="grid grid-cols-4 gap-2 font-mono-num">
                    <input value={rxForm.odSph} onChange={(e) => setRxForm({ ...rxForm, odSph: e.target.value })} placeholder="SPH" className="px-2 py-1.5 border border-neutral-300 dark:border-neutral-700 rounded" />
                    <input value={rxForm.odCyl} onChange={(e) => setRxForm({ ...rxForm, odCyl: e.target.value })} placeholder="CYL" className="px-2 py-1.5 border border-neutral-300 dark:border-neutral-700 rounded" />
                    <input value={rxForm.odAxis} onChange={(e) => setRxForm({ ...rxForm, odAxis: e.target.value })} placeholder="AXIS" className="px-2 py-1.5 border border-neutral-300 dark:border-neutral-700 rounded" />
                    <input value={rxForm.odAdd} onChange={(e) => setRxForm({ ...rxForm, odAdd: e.target.value })} placeholder="ADD" className="px-2 py-1.5 border border-neutral-300 dark:border-neutral-700 rounded" />
                  </div>
                </div>
                <div className="p-3 bg-white dark:bg-neutral-900 rounded-lg space-y-2">
                  <p className="font-semibold">Left Eye (OS)</p>
                  <div className="grid grid-cols-4 gap-2 font-mono-num">
                    <input value={rxForm.osSph} onChange={(e) => setRxForm({ ...rxForm, osSph: e.target.value })} placeholder="SPH" className="px-2 py-1.5 border border-neutral-300 dark:border-neutral-700 rounded" />
                    <input value={rxForm.osCyl} onChange={(e) => setRxForm({ ...rxForm, osCyl: e.target.value })} placeholder="CYL" className="px-2 py-1.5 border border-neutral-300 dark:border-neutral-700 rounded" />
                    <input value={rxForm.osAxis} onChange={(e) => setRxForm({ ...rxForm, osAxis: e.target.value })} placeholder="AXIS" className="px-2 py-1.5 border border-neutral-300 dark:border-neutral-700 rounded" />
                    <input value={rxForm.osAdd} onChange={(e) => setRxForm({ ...rxForm, osAdd: e.target.value })} placeholder="ADD" className="px-2 py-1.5 border border-neutral-300 dark:border-neutral-700 rounded" />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <input value={rxForm.pdTotal} onChange={(e) => setRxForm({ ...rxForm, pdTotal: e.target.value })} placeholder="PD (mm), e.g. 63" className="w-40 px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 font-mono-num" />
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" checked={rxForm.dualPd} onChange={(e) => setRxForm({ ...rxForm, dualPd: e.target.checked })} />
                  Dual PD values
                </label>
                <label className="inline-flex items-center gap-2 px-3 py-2 border border-neutral-300 dark:border-neutral-700 rounded-md cursor-pointer bg-white dark:bg-neutral-900">
                  <FileText className="w-3.5 h-3.5" />
                  {rxForm.fileName || 'Upload Rx Image / PDF'}
                  <input type="file" accept="image/*,application/pdf" onChange={handleRxFile} className="hidden" />
                </label>
              </div>
              <textarea value={rxForm.notes} onChange={(e) => setRxForm({ ...rxForm, notes: e.target.value })} rows={2} placeholder="Notes for our opticians..." className="w-full px-3 py-2 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
              <div className="flex gap-2">
                <button type="submit" className="px-5 py-2 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-medium rounded-md">Save Prescription</button>
                <button type="button" onClick={() => setShowRxForm(false)} className="px-4 py-2 border border-neutral-300 dark:border-neutral-700 rounded-md">Cancel</button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {prescriptions.map((rx) => (
              <div key={rx.id} className="p-5 bg-white dark:bg-[#121214] rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-semibold text-sm text-neutral-900 dark:text-white">{rx.label}</p>
                    <p className="text-neutral-500">{rx.patientName} · {rx.type}</p>
                  </div>
                  <button type="button" onClick={() => deleteRx(rx.id)} className="text-neutral-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
                </div>
                <div className="font-mono-num text-[11px] bg-[#F4F2EE] dark:bg-neutral-900 p-3 rounded-lg space-y-1">
                  <p>OD: SPH {rx.od.sph} · CYL {rx.od.cyl} · AXIS {rx.od.axis}</p>
                  <p>OS: SPH {rx.os.sph} · CYL {rx.os.cyl} · AXIS {rx.os.axis}</p>
                  <p>PD: {rx.pdTotal} mm</p>
                </div>
                {rx.fileName && <p className="text-[#8C6D46] dark:text-[#C8A97E]">Attached: {rx.fileName}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-3">
            {user.addresses.map((a) => (
              <div key={a.id} className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs space-y-1">
                <p className="font-semibold text-neutral-900 dark:text-white">{a.label} · {a.fullName}</p>
                <p className="text-neutral-600 dark:text-neutral-400">{a.line1}, {a.city}, {a.state} — {a.pincode}</p>
                <p className="text-neutral-500">{a.phone}</p>
              </div>
            ))}
          </div>
          <form onSubmit={saveAddress} className="lg:col-span-6 p-5 rounded-xl bg-[#F4F2EE] dark:bg-[#121214] space-y-3 text-xs">
            <p className="font-semibold text-sm">Add New Address</p>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Label (Home/Work)" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} className="px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
              <input required placeholder="Phone" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} className="px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
            </div>
            <input required placeholder="Full Name" value={addrForm.fullName} onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })} className="w-full px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
            <input required placeholder="Street Address" value={addrForm.line1} onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })} className="w-full px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
            <div className="grid grid-cols-3 gap-2">
              <input required placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} className="px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
              <input required placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} className="px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900" />
              <input required maxLength={6} placeholder="PIN Code" value={addrForm.pincode} onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value.replace(/\D/g, '') })} className="px-3 py-2 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 font-mono-num" />
            </div>
            <button type="submit" className="px-5 py-2 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 font-medium rounded-md">Save Address</button>
          </form>
        </div>
      )}

      {tab === 'tryons' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {user.savedTryOns.length === 0 ? (
            <p className="text-sm text-neutral-500 col-span-full py-10">No saved try-on snapshots yet. Visit Virtual Try-On to save your favorite frames.</p>
          ) : (
            user.savedTryOns.map((t) => (
              <div key={t.id} className="rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800">
                <img src={t.imageDataUrl} alt={t.productName} className="w-full aspect-[4/3] object-cover" />
                <div className="p-3 text-xs">
                  <p className="font-semibold">{t.productName}</p>
                  <p className="text-neutral-500">{t.colorName}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'rewards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-xl bg-[#F4F2EE] dark:bg-[#121214] space-y-3">
            <Gift className="w-6 h-6 text-[#8C6D46] dark:text-[#C8A97E]" />
            <p className="text-xs text-neutral-500">Royal Privilege Balance</p>
            <p className="font-display text-5xl font-semibold text-neutral-950 dark:text-white font-mono-num">
              {user.loyaltyPoints} pts
            </p>
            <p className="text-xs text-neutral-500">Worth ₹{user.loyaltyPoints} toward future eyewear orders at checkout.</p>
          </div>
          <div className="p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 space-y-3">
            <p className="font-semibold text-sm">Invite Friends & Earn 250 pts</p>
            <p className="text-xs text-neutral-500">Share your personal referral code so friends earn 250 bonus points on registration.</p>
            <div className="flex items-center gap-2 pt-1">
              <span className="px-4 py-2 bg-neutral-100 dark:bg-neutral-900 font-mono-num text-sm rounded-lg">{user.referralCode}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(user.referralCode);
                  showToast('Referral code copied.');
                }}
                className="p-2 border border-neutral-300 dark:border-neutral-700 rounded-lg"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            {notifications.length > 0 && (
              <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
                <p className="text-xs font-medium text-neutral-500">Recent Updates</p>
                {notifications.slice(0, 3).map((n) => (
                  <p key={n.id} className="text-xs text-neutral-600 dark:text-neutral-400">· {n.title}: {n.message}</p>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
