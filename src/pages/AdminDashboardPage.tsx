import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
  CartesianGrid,
} from 'recharts';
import {
  Activity,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  UserCog,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  ActivityLog,
  AuthSession,
  ManagerPermissions,
  Order,
  OrderStatus,
  Product,
  User,
} from '../types';
import { apiRequest, formatINR } from '../services/api';

const ORDER_STATUSES: OrderStatus[] = [
  'Order Placed',
  'Payment Confirmed',
  'Processing',
  'Lens Customization',
  'Quality Check',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
  'Refunded',
];

const PERMISSION_FIELDS: { key: keyof ManagerPermissions; label: string }[] = [
  { key: 'viewAnalytics', label: 'Analytics' },
  { key: 'manageProducts', label: 'Products' },
  { key: 'manageOrders', label: 'Orders' },
  { key: 'manageInventory', label: 'Inventory' },
  { key: 'viewCustomers', label: 'Customers' },
  { key: 'manageSupport', label: 'Support' },
];

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'customers'
  | 'managers'
  | 'activity'
  | 'coupons'
  | 'support';

interface ManagerSummary extends User {
  lastSession: AuthSession | null;
  activityCount: number;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(seconds?: number): string {
  if (!seconds) return 'Active';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export const AdminDashboardPage: React.FC = () => {
  const { user, products, refreshProducts, navigate, showToast } = useStore();
  const [tab, setTab] = useState<AdminTab>('overview');

  const [overview, setOverview] = useState<any>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [supportData, setSupportData] = useState<{ tickets: any[]; appointments: any[]; newsletter: any[] }>({
    tickets: [],
    appointments: [],
    newsletter: [],
  });
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Admin-only manager permissions & activity monitoring state
  const [managers, setManagers] = useState<ManagerSummary[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [authSessions, setAuthSessions] = useState<AuthSession[]>([]);
  const [activityUserFilter, setActivityUserFilter] = useState<string>('');
  const [activityCategoryFilter, setActivityCategoryFilter] = useState<string>('all');
  const [activityRoleFilter, setActivityRoleFilter] = useState<string>('all');
  const [loadingActivity, setLoadingActivity] = useState(false);

  const [newProduct, setNewProduct] = useState({
    name: '',
    brand: 'Royal Atelier',
    category: 'eyeglasses',
    gender: 'Unisex',
    price: 3290,
    originalPrice: 4490,
    stock: 25,
    frameShape: 'Rectangle',
    frameMaterial: 'Italian Acetate',
    description: 'Hand-finished optical frame crafted for balanced daily comfort.',
    primaryImage: '/src/assets/images/product_acetate_black_1798710653625.jpg',
  });

  const [newCoupon, setNewCoupon] = useState({
    code: '',
    title: '',
    type: 'percent' as 'percent' | 'flat',
    value: 15,
    minOrder: 2000,
    expiresAt: '2027-12-31',
  });

  const [newManager, setNewManager] = useState<{
    name: string;
    email: string;
    password: string;
    permissions: ManagerPermissions;
  }>({
    name: '',
    email: '',
    password: '',
    permissions: {
      manageProducts: true,
      manageOrders: true,
      manageInventory: true,
      viewCustomers: true,
      manageSupport: true,
      viewAnalytics: false,
    },
  });

  const loadActivity = useCallback(async () => {
    if (user?.role !== 'admin') return;
    setLoadingActivity(true);
    try {
      const qs = new URLSearchParams();
      if (activityUserFilter) qs.set('userId', activityUserFilter);
      if (activityCategoryFilter !== 'all') qs.set('category', activityCategoryFilter);
      if (activityRoleFilter !== 'all') qs.set('role', activityRoleFilter);
      const res = await apiRequest<{
        logs: ActivityLog[];
        sessions: AuthSession[];
        managers: ManagerSummary[];
      }>(`/api/admin/activity?${qs.toString()}`);
      setActivityLogs(res.logs || []);
      setAuthSessions(res.sessions || []);
      setManagers(res.managers || []);
    } catch {
      // ignore unauthorized
    } finally {
      setLoadingActivity(false);
    }
  }, [user, activityUserFilter, activityCategoryFilter, activityRoleFilter]);

  const loadData = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    const [ov, ord, cust, cp, sup] = await Promise.all([
      apiRequest('/api/admin/overview').catch(() => null),
      apiRequest<{ orders: Order[] }>('/api/admin/orders').catch(() => ({ orders: [] })),
      apiRequest<{ users: any[] }>('/api/admin/customers').catch(() => ({ users: [] })),
      apiRequest<{ coupons: any[] }>('/api/admin/coupons').catch(() => ({ coupons: [] })),
      apiRequest<any>('/api/admin/support').catch(() => ({ tickets: [], appointments: [], newsletter: [] })),
    ]);
    if (ov) setOverview(ov);
    setOrders(ord.orders || []);
    setCustomers(cust.users || []);
    setCoupons(cp.coupons || []);
    setSupportData(sup || { tickets: [], appointments: [], newsletter: [] });
  }, [user]);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadData();
    }
  }, [user, loadData]);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadActivity();
    }
  }, [user, loadActivity]);

  const activeSessionsCount = useMemo(
    () => authSessions.filter((s) => s.status === 'Active').length,
    [authSessions]
  );

  const loginsTodayCount = useMemo(() => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    return authSessions.filter((s) => new Date(s.loginAt).getTime() >= startOfDay.getTime()).length;
  }, [authSessions]);

  if (!user || user.role !== 'admin') {
    const isManager = user?.role === 'manager';
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <Shield className="w-10 h-10 mx-auto text-[#8C6D46]" />
        <h1 className="font-display text-4xl font-semibold text-neutral-950">
          {isManager ? 'Admin Console Restricted' : 'Admin Access Required'}
        </h1>
        <p className="text-sm text-neutral-500">
          {isManager
            ? 'Your account is assigned to the Manager Dashboard based on your admin-granted permissions.'
            : 'Sign in with an Admin account to manage Royal Optical operations, permissions, and audit logs.'}
        </p>
        <button
          type="button"
          onClick={() => navigate(isManager ? 'manager' : 'account')}
          className="px-6 py-2.5 bg-neutral-900 text-white text-xs font-medium rounded-lg"
        >
          {isManager ? 'Open Manager Dashboard' : 'Go to Sign In'}
        </button>
      </div>
    );
  }

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          ...newProduct,
          price: Number(newProduct.price),
          originalPrice: Number(newProduct.originalPrice),
          stock: Number(newProduct.stock),
        }),
      });
      await refreshProducts();
      await loadData();
      await loadActivity();
      setNewProduct({ ...newProduct, name: '' });
      showToast('Product added to live catalog.');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await apiRequest(`/api/admin/products/${id}`, { method: 'DELETE' });
      await refreshProducts();
      await loadActivity();
      showToast('Product removed.', 'info');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await apiRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadData();
      await loadActivity();
      showToast(`Order updated to ${status}.`);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          ...newCoupon,
          value: Number(newCoupon.value),
          minOrder: Number(newCoupon.minOrder),
          expiresAt: new Date(newCoupon.expiresAt).toISOString(),
        }),
      });
      await loadData();
      await loadActivity();
      setNewCoupon({ ...newCoupon, code: '', title: '' });
      showToast('Coupon created.');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleCoupon = async (couponId: string, active: boolean) => {
    try {
      await apiRequest(`/api/admin/coupons/${couponId}`, {
        method: 'PATCH',
        body: JSON.stringify({ active }),
      });
      await loadData();
      await loadActivity();
      showToast(`Coupon ${active ? 'activated' : 'paused'}.`, 'info');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleAddManager = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/managers', {
        method: 'POST',
        body: JSON.stringify(newManager),
      });
      await loadData();
      await loadActivity();
      setNewManager({
        name: '',
        email: '',
        password: '',
        permissions: {
          manageProducts: true,
          manageOrders: true,
          manageInventory: true,
          viewCustomers: true,
          manageSupport: true,
          viewAnalytics: false,
        },
      });
      showToast('Manager account provisioned.');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleManagerPermission = async (
    manager: ManagerSummary,
    key: keyof ManagerPermissions
  ) => {
    const current: ManagerPermissions = {
      manageProducts: Boolean(manager.permissions?.manageProducts),
      manageOrders: Boolean(manager.permissions?.manageOrders),
      manageInventory: Boolean(manager.permissions?.manageInventory),
      viewCustomers: Boolean(manager.permissions?.viewCustomers),
      manageSupport: Boolean(manager.permissions?.manageSupport),
      viewAnalytics: Boolean(manager.permissions?.viewAnalytics),
    };
    const nextPermissions: ManagerPermissions = {
      ...current,
      [key]: !current[key],
    };
    try {
      await apiRequest(`/api/admin/users/${manager.id}/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({ permissions: nextPermissions }),
      });
      await loadActivity();
      showToast(`${manager.name}: ${key} turned ${nextPermissions[key] ? 'ON' : 'OFF'}.`);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleManagerStatus = async (manager: ManagerSummary) => {
    try {
      await apiRequest(`/api/admin/users/${manager.id}/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({ active: !manager.active }),
      });
      await loadActivity();
      await loadData();
      showToast(`${manager.name} is now ${!manager.active ? 'Active' : 'Suspended'}.`, 'info');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleTicketUpdate = async (ticketId: string, status: string) => {
    try {
      await apiRequest(`/api/admin/support/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminReply: replyDrafts[ticketId] }),
      });
      await loadData();
      await loadActivity();
      showToast(`Ticket updated to ${status}.`);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleAppointmentUpdate = async (id: string, status: string) => {
    try {
      await apiRequest(`/api/admin/appointments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadData();
      await loadActivity();
      showToast(`Appointment marked ${status}.`);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const tabItems: { key: AdminTab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'products', label: 'Products' },
    { key: 'orders', label: 'Orders' },
    { key: 'customers', label: 'Customers' },
    { key: 'managers', label: `Managers (${managers.length})` },
    { key: 'activity', label: 'Activity & Logins' },
    { key: 'coupons', label: 'Coupons' },
    { key: 'support', label: 'Support' },
  ];

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <p className="text-xs font-medium text-[#8C6D46] tracking-wide">
            Royal Optical · Admin Console
          </p>
          <h1 className="font-display text-4xl font-semibold text-neutral-950">
            Operations, Permissions & Audit
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('manager')}
            className="px-4 py-2 border border-neutral-300 bg-white text-neutral-900 text-xs font-medium rounded-lg hover:bg-neutral-50"
          >
            Preview Manager Dashboard
          </button>
          <button
            type="button"
            onClick={() => navigate('account')}
            className="text-xs underline underline-offset-4 text-neutral-500 hover:text-neutral-900"
          >
            Back to profile
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-neutral-200">
        {tabItems.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              tab === t.key
                ? 'bg-neutral-900 text-white'
                : 'bg-neutral-100 text-neutral-600 hover:text-neutral-950'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && overview && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['Order Revenue', formatINR(overview.stats.totalRevenue)],
              ['Total Orders', String(overview.stats.totalOrders)],
              ['Active Products', String(overview.stats.totalProducts)],
              ['Low Stock Alerts', String(overview.stats.lowStockCount)],
              ['Customers', String(overview.stats.totalCustomers)],
              ['Pending Orders', String(overview.stats.pendingOrders)],
              ['Delivered', String(overview.stats.completedOrders)],
              ['Managers', String(managers.length)],
            ].map(([label, val]) => (
              <div key={label} className="p-5 rounded-xl bg-white border border-neutral-200">
                <p className="text-xs text-neutral-500">{label}</p>
                <p className="font-mono-num text-2xl font-semibold text-neutral-950 mt-1">{val}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-xl bg-white border border-neutral-200">
              <p className="text-sm font-semibold mb-4">Monthly Revenue (INR)</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overview.revenueSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="revenue" stroke="#8C6D46" fill="#C8A97E" fillOpacity={0.28} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="p-6 rounded-xl bg-white border border-neutral-200">
              <p className="text-sm font-semibold mb-4">Top Performing Frames (Units Sold)</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.topProducts}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="sold" fill="#1C1C1E" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'managers' && (
        <div className="space-y-8">
          {/* Create Manager Form */}
          <form onSubmit={handleAddManager} className="p-6 rounded-xl bg-[#F4F2EE] border border-neutral-200 space-y-5 text-xs">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-sm text-neutral-950 flex items-center gap-2">
                <UserCog className="w-4 h-4 text-[#8C6D46]" />
                Create Manager & Assign Initial Permissions
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                required
                placeholder="Manager Full Name"
                value={newManager.name}
                onChange={(e) => setNewManager({ ...newManager, name: e.target.value })}
                className="px-3 py-2 rounded border border-neutral-300 bg-white"
              />
              <input
                type="email"
                required
                placeholder="Manager Email"
                value={newManager.email}
                onChange={(e) => setNewManager({ ...newManager, email: e.target.value })}
                className="px-3 py-2 rounded border border-neutral-300 bg-white"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Temporary Password (min 8 chars)"
                value={newManager.password}
                onChange={(e) => setNewManager({ ...newManager, password: e.target.value })}
                className="px-3 py-2 rounded border border-neutral-300 bg-white"
              />
            </div>

            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-wide text-neutral-500">Permissions</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {PERMISSION_FIELDS.map(({ key, label }) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-neutral-300 cursor-pointer hover:border-neutral-500"
                  >
                    <input
                      type="checkbox"
                      checked={newManager.permissions[key]}
                      onChange={(e) =>
                        setNewManager({
                          ...newManager,
                          permissions: { ...newManager.permissions, [key]: e.target.checked },
                        })
                      }
                      className="accent-[#8C6D46]"
                    />
                    <span className="font-medium text-neutral-800">{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="px-5 py-2.5 bg-neutral-900 text-white font-medium rounded-lg hover:bg-neutral-800"
            >
              Create Manager Account
            </button>
          </form>

          {/* Manager Permissions Matrix */}
          <div className="bg-white rounded-xl border border-neutral-200 p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-neutral-950">Manager Permissions Matrix</h2>
                <p className="text-xs text-neutral-500">
                  Toggle permissions live. Changes apply immediately on the manager&apos;s API requests and dashboard.
                </p>
              </div>
              <button
                type="button"
                onClick={loadActivity}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-neutral-300 rounded-lg text-xs hover:bg-neutral-50 self-start"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingActivity ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            {managers.length === 0 ? (
              <p className="text-sm text-neutral-500 py-8 text-center">
                No manager accounts created yet. Use the form above to add your first store manager.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200 text-left text-neutral-500">
                      <th className="py-3 pr-4">Manager</th>
                      <th className="py-3 px-3">Account</th>
                      <th className="py-3 px-3">Last Login</th>
                      {PERMISSION_FIELDS.map(({ key, label }) => (
                        <th key={key} className="py-3 px-2 text-center">{label}</th>
                      ))}
                      <th className="py-3 pl-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {managers.map((m) => (
                      <tr key={m.id} className="border-b border-neutral-100 last:border-0">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-neutral-900">{m.name}</p>
                          <p className="text-neutral-500">{m.email}</p>
                          <p className="text-[11px] text-neutral-400 font-mono-num">{m.activityCount} actions logged</p>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`font-medium ${m.active ? 'text-emerald-700' : 'text-rose-600'}`}>
                            {m.active ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-neutral-600 whitespace-nowrap">
                          {m.lastSession ? (
                            <div>
                              <p className="font-mono-num text-[11px]">{formatDateTime(m.lastSession.loginAt)}</p>
                              <p className={`text-[11px] ${m.lastSession.status === 'Active' ? 'text-[#8C6D46] font-medium' : 'text-neutral-400'}`}>
                                {m.lastSession.status}
                              </p>
                            </div>
                          ) : (
                            <span className="text-neutral-400">Never</span>
                          )}
                        </td>
                        {PERMISSION_FIELDS.map(({ key, label }) => {
                          const enabled = Boolean(m.permissions?.[key]);
                          return (
                            <td key={key} className="py-3 px-2 text-center">
                              <input
                                type="checkbox"
                                checked={enabled}
                                aria-label={`${m.name} ${label} permission`}
                                onChange={() => handleToggleManagerPermission(m, key)}
                                className="w-4 h-4 accent-[#8C6D46] cursor-pointer"
                              />
                            </td>
                          );
                        })}
                        <td className="py-3 pl-4 text-right whitespace-nowrap space-x-3">
                          <button
                            type="button"
                            onClick={() => {
                              setActivityUserFilter(m.id);
                              setActivityRoleFilter('all');
                              setTab('activity');
                            }}
                            className="text-xs underline underline-offset-4 text-neutral-600 hover:text-neutral-950"
                          >
                            Activity
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleManagerStatus(m)}
                            className={`text-xs font-medium ${m.active ? 'text-rose-600 hover:text-rose-800' : 'text-emerald-700 hover:text-emerald-900'}`}
                          >
                            {m.active ? 'Suspend' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'activity' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              ['Managers', String(managers.length)],
              ['Active Sessions', String(activeSessionsCount)],
              ['Logins Today', String(loginsTodayCount)],
              ['Logged Events', String(activityLogs.length)],
            ].map(([label, val]) => (
              <div key={label} className="p-5 rounded-xl bg-white border border-neutral-200">
                <p className="text-xs text-neutral-500">{label}</p>
                <p className="font-mono-num text-2xl font-semibold text-neutral-950 mt-1">{val}</p>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="p-4 rounded-xl bg-[#F4F2EE] border border-neutral-200 flex flex-wrap items-center gap-3 text-xs">
            <select
              value={activityUserFilter}
              onChange={(e) => setActivityUserFilter(e.target.value)}
              className="px-3 py-2 rounded border border-neutral-300 bg-white"
            >
              <option value="">All Staff & Users</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>{m.name} (Manager)</option>
              ))}
            </select>
            <select
              value={activityRoleFilter}
              onChange={(e) => setActivityRoleFilter(e.target.value)}
              className="px-3 py-2 rounded border border-neutral-300 bg-white"
            >
              <option value="all">All Roles</option>
              <option value="manager">Managers Only</option>
              <option value="admin">Admins Only</option>
              <option value="customer">Customers Only</option>
            </select>
            <select
              value={activityCategoryFilter}
              onChange={(e) => setActivityCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded border border-neutral-300 bg-white capitalize"
            >
              <option value="all">All Categories</option>
              <option value="auth">Auth (Login / Logout)</option>
              <option value="products">Products</option>
              <option value="orders">Orders</option>
              <option value="inventory">Inventory</option>
              <option value="support">Support</option>
              <option value="permissions">Permissions</option>
              <option value="coupons">Coupons</option>
              <option value="reviews">Reviews</option>
            </select>
            {(activityUserFilter || activityCategoryFilter !== 'all' || activityRoleFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setActivityUserFilter('');
                  setActivityCategoryFilter('all');
                  setActivityRoleFilter('all');
                }}
                className="text-neutral-600 underline underline-offset-4 hover:text-neutral-950"
              >
                Reset filters
              </button>
            )}
            <button
              type="button"
              onClick={loadActivity}
              className="ml-auto inline-flex items-center gap-1.5 px-3 py-2 bg-neutral-900 text-white rounded font-medium hover:bg-neutral-800"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingActivity ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {/* Login & Logout Sessions */}
          <div className="bg-white rounded-xl border border-neutral-200 p-4 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-neutral-950">Login & Logout Sessions</h2>
            {authSessions.length === 0 ? (
              <p className="text-xs text-neutral-500 py-6 text-center">No login/logout sessions match this filter yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200 text-left text-neutral-500">
                      <th className="py-3 pr-4">User</th>
                      <th className="py-3 px-3">Role</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Login Time</th>
                      <th className="py-3 px-3">Logout Time</th>
                      <th className="py-3 px-3">Duration</th>
                      <th className="py-3 pl-3">IP & Client</th>
                    </tr>
                  </thead>
                  <tbody>
                    {authSessions.map((s) => (
                      <tr key={s.id} className="border-b border-neutral-100 last:border-0">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-neutral-900">{s.userName}</p>
                          <p className="text-neutral-500">{s.userEmail}</p>
                        </td>
                        <td className="py-3 px-3 capitalize text-neutral-700">{s.role}</td>
                        <td className="py-3 px-3">
                          <span className={`font-medium ${s.status === 'Active' ? 'text-emerald-700' : 'text-neutral-500'}`}>
                            {s.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono-num whitespace-nowrap">{formatDateTime(s.loginAt)}</td>
                        <td className="py-3 px-3 font-mono-num whitespace-nowrap text-neutral-600">{formatDateTime(s.logoutAt)}</td>
                        <td className="py-3 px-3 font-mono-num whitespace-nowrap">{formatDuration(s.durationSeconds)}</td>
                        <td className="py-3 pl-3 text-neutral-500 max-w-[220px]">
                          <p className="font-mono-num text-[11px]">{s.ip || 'unknown'}</p>
                          <p className="truncate text-[11px]">{s.userAgent || '—'}</p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Activity Audit Log */}
          <div className="bg-white rounded-xl border border-neutral-200 p-4 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-neutral-950 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#8C6D46]" />
              Staff Activity Audit Log
            </h2>
            {activityLogs.length === 0 ? (
              <p className="text-xs text-neutral-500 py-6 text-center">No activity events match this filter yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200 text-left text-neutral-500">
                      <th className="py-3 pr-4">Time</th>
                      <th className="py-3 px-3">Actor</th>
                      <th className="py-3 px-3">Category</th>
                      <th className="py-3 px-3">Action</th>
                      <th className="py-3 px-3">Details</th>
                      <th className="py-3 pl-3">IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activityLogs.map((l) => (
                      <tr key={l.id} className="border-b border-neutral-100 last:border-0">
                        <td className="py-3 pr-4 font-mono-num whitespace-nowrap text-neutral-600">{formatDateTime(l.timestamp)}</td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="font-semibold text-neutral-900">{l.userName}</span>
                          <span className="text-neutral-400"> · {l.role}</span>
                        </td>
                        <td className="py-3 px-3 capitalize text-neutral-600">{l.category}</td>
                        <td className="py-3 px-3 font-mono-num text-[11px] font-medium text-[#8C6D46] whitespace-nowrap">{l.action}</td>
                        <td className="py-3 px-3 text-neutral-700">{l.details}</td>
                        <td className="py-3 pl-3 font-mono-num text-[11px] text-neutral-500 whitespace-nowrap">{l.ip || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="space-y-8">
          <form onSubmit={handleAddProduct} className="p-6 rounded-xl bg-[#F4F2EE] border border-neutral-200 space-y-4 text-xs">
            <p className="font-semibold text-sm flex items-center gap-1.5"><Plus className="w-4 h-4" /> Add New Product</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input required placeholder="Product Name" value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} className="px-3 py-2 rounded border border-neutral-300 bg-white" />
              <input required placeholder="Brand" value={newProduct.brand} onChange={(e) => setNewProduct({ ...newProduct, brand: e.target.value })} className="px-3 py-2 rounded border border-neutral-300 bg-white" />
              <select value={newProduct.category} onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })} className="px-3 py-2 rounded border border-neutral-300 bg-white">
                <option value="eyeglasses">Eyeglasses</option>
                <option value="sunglasses">Sunglasses</option>
                <option value="computer-glasses">Computer Glasses</option>
                <option value="contact-lenses">Contact Lenses</option>
                <option value="kids-eyewear">Kids Eyewear</option>
                <option value="accessories">Accessories</option>
              </select>
              <select value={newProduct.frameShape} onChange={(e) => setNewProduct({ ...newProduct, frameShape: e.target.value })} className="px-3 py-2 rounded border border-neutral-300 bg-white">
                <option>Rectangle</option><option>Round</option><option>Square</option><option>Cat Eye</option><option>Aviator</option><option>Wayfarer</option><option>Rimless</option>
              </select>
              <input type="number" required placeholder="Price" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: Number(e.target.value) })} className="px-3 py-2 rounded border border-neutral-300 bg-white font-mono-num" />
              <input type="number" required placeholder="MRP" value={newProduct.originalPrice} onChange={(e) => setNewProduct({ ...newProduct, originalPrice: Number(e.target.value) })} className="px-3 py-2 rounded border border-neutral-300 bg-white font-mono-num" />
              <input type="number" required placeholder="Stock" value={newProduct.stock} onChange={(e) => setNewProduct({ ...newProduct, stock: Number(e.target.value) })} className="px-3 py-2 rounded border border-neutral-300 bg-white font-mono-num" />
              <select value={newProduct.primaryImage} onChange={(e) => setNewProduct({ ...newProduct, primaryImage: e.target.value })} className="px-3 py-2 rounded border border-neutral-300 bg-white">
                <option value="/src/assets/images/product_acetate_black_1798710653625.jpg">Matte Black Acetate Photo</option>
                <option value="/src/assets/images/product_titanium_round_1798710654693.jpg">Champagne Titanium Photo</option>
                <option value="/src/assets/images/product_cateye_tortoise_1798710654042.jpg">Amber Cat-Eye Photo</option>
                <option value="/src/assets/images/product_computer_clear_1798710654126.jpg">Smoke Blue-Light Photo</option>
              </select>
            </div>
            <input required value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} placeholder="Product description" className="w-full px-3 py-2 rounded border border-neutral-300 bg-white" />
            <button type="submit" className="px-5 py-2 bg-neutral-900 text-white font-medium rounded-md">Publish Product</button>
          </form>

          <div className="overflow-x-auto bg-white rounded-xl border border-neutral-200 p-4 sm:p-6">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-neutral-500">
                  <th className="py-3 pr-4">Frame</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Stock</th>
                  <th className="py-3 px-4">Sold</th>
                  <th className="py-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p: Product) => (
                  <tr key={p.id} className="border-b border-neutral-100 last:border-0">
                    <td className="py-3 pr-4 font-semibold">{p.name} <span className="font-normal text-neutral-400">· {p.brand}</span></td>
                    <td className="py-3 px-4 capitalize">{p.category}</td>
                    <td className="py-3 px-4 font-mono-num">{formatINR(p.price)}</td>
                    <td className={`py-3 px-4 font-mono-num ${p.stock <= 15 ? 'text-rose-600 font-semibold' : ''}`}>{p.stock}</td>
                    <td className="py-3 px-4 font-mono-num">{p.soldCount}</td>
                    <td className="py-3 pl-4 text-right">
                      <button type="button" onClick={() => handleDeleteProduct(p.id)} className="text-neutral-400 hover:text-rose-600" aria-label={`Delete ${p.name}`}>
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="overflow-x-auto bg-white rounded-xl border border-neutral-200 p-4 sm:p-6">
          {orders.length === 0 ? (
            <p className="text-sm text-neutral-500 py-8 text-center">No orders recorded yet.</p>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-neutral-500">
                  <th className="py-3 pr-4">Order</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 pl-4">Update Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-b border-neutral-100 last:border-0">
                    <td className="py-3 pr-4 font-mono-num font-semibold">{o.orderNumber}</td>
                    <td className="py-3 px-4">{o.customerName} <span className="text-neutral-400">· {o.shippingAddress.city}</span></td>
                    <td className="py-3 px-4 uppercase">{o.paymentMethod} · {o.paymentStatus}</td>
                    <td className="py-3 px-4 font-mono-num">{formatINR(o.totalAmount)}</td>
                    <td className="py-3 pl-4">
                      <select
                        value={o.orderStatus}
                        onChange={(e) => handleOrderStatus(o.id, e.target.value as OrderStatus)}
                        className="px-2.5 py-1.5 rounded border border-neutral-300 bg-white"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'customers' && (
        <div className="overflow-x-auto bg-white rounded-xl border border-neutral-200 p-4 sm:p-6">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-neutral-500">
                <th className="py-3 pr-4">Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Orders</th>
                <th className="py-3 pl-4">Spent</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id} className="border-b border-neutral-100 last:border-0">
                  <td className="py-3 pr-4 font-semibold">{c.name}</td>
                  <td className="py-3 px-4 text-neutral-500">{c.email}</td>
                  <td className="py-3 px-4 capitalize">{c.role}</td>
                  <td className="py-3 px-4">
                    <span className={c.active ? 'text-emerald-700' : 'text-rose-600'}>
                      {c.active ? 'Active' : 'Suspended'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono-num">{c.orderCount}</td>
                  <td className="py-3 pl-4 font-mono-num">{formatINR(c.totalSpent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'coupons' && (
        <div className="space-y-6">
          <form onSubmit={handleAddCoupon} className="p-5 rounded-xl bg-[#F4F2EE] border border-neutral-200 grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
            <input required placeholder="CODE" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} className="px-3 py-2 rounded border border-neutral-300 bg-white font-mono-num" />
            <input required placeholder="Title" value={newCoupon.title} onChange={(e) => setNewCoupon({ ...newCoupon, title: e.target.value })} className="px-3 py-2 rounded border border-neutral-300 bg-white" />
            <select value={newCoupon.type} onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value as any })} className="px-3 py-2 rounded border border-neutral-300 bg-white">
              <option value="percent">Percent %</option><option value="flat">Flat ₹</option>
            </select>
            <input type="number" required value={newCoupon.value} onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })} className="px-3 py-2 rounded border border-neutral-300 bg-white font-mono-num" />
            <input type="number" required value={newCoupon.minOrder} onChange={(e) => setNewCoupon({ ...newCoupon, minOrder: Number(e.target.value) })} className="px-3 py-2 rounded border border-neutral-300 bg-white font-mono-num" />
            <button type="submit" className="py-2 bg-neutral-900 text-white font-medium rounded-md">Create</button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {coupons.map((cp) => (
              <div key={cp.id} className="p-4 rounded-xl bg-white border border-neutral-200 text-xs flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-mono-num font-semibold text-sm text-[#8C6D46]">{cp.code}</p>
                  <p className="font-medium text-neutral-900">{cp.title}</p>
                  <p className="text-neutral-500">Min order {formatINR(cp.minOrder)} · Used {cp.usageCount} times</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleCoupon(cp.id, !cp.active)}
                  className={`text-xs font-medium underline underline-offset-4 ${cp.active ? 'text-neutral-600' : 'text-[#8C6D46]'}`}
                >
                  {cp.active ? 'Pause' : 'Activate'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-xs">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Support Tickets ({supportData.tickets.length})</h3>
            {supportData.tickets.map((t) => (
              <div key={t.id} className="p-4 rounded-xl bg-white border border-neutral-200 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-neutral-900">{t.subject}</p>
                    <p className="text-neutral-500">{t.name} ({t.email})</p>
                  </div>
                  <select
                    value={t.status}
                    onChange={(e) => handleTicketUpdate(t.id, e.target.value)}
                    className="px-2 py-1 rounded border border-neutral-300 bg-white text-[11px]"
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </div>
                <p className="text-neutral-700">{t.message}</p>
                <div className="flex gap-2">
                  <input
                    placeholder={t.adminReply || 'Write a reply note...'}
                    value={replyDrafts[t.id] ?? ''}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                    className="flex-1 px-2.5 py-1.5 rounded border border-neutral-300 bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleTicketUpdate(t.id, t.status)}
                    className="px-3 py-1.5 bg-neutral-900 text-white rounded font-medium"
                  >
                    Save
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Eye Test Appointments ({supportData.appointments.length})</h3>
            {supportData.appointments.map((a) => (
              <div key={a.id} className="p-4 rounded-xl bg-white border border-neutral-200 flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-semibold">{a.customerName} — {a.service}</p>
                  <p className="text-neutral-500">{a.storeName}</p>
                  <p className="font-mono-num">{a.date} · {a.timeSlot}</p>
                </div>
                <select
                  value={a.status}
                  onChange={(e) => handleAppointmentUpdate(a.id, e.target.value)}
                  className="px-2 py-1 rounded border border-neutral-300 bg-white text-[11px]"
                >
                  <option value="Scheduled">Scheduled</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            ))}
            <h3 className="text-sm font-semibold pt-4">Newsletter Subscribers ({supportData.newsletter.length})</h3>
            <div className="space-y-1 text-neutral-500">
              {supportData.newsletter.map((n) => (
                <p key={n.email}>{n.email}</p>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
