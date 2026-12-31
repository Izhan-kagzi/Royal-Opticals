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
  Check,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ManagerPermissions, Order, OrderStatus, Product } from '../types';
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

const PERMISSION_META: { key: keyof ManagerPermissions; label: string }[] = [
  { key: 'viewAnalytics', label: 'Analytics' },
  { key: 'manageOrders', label: 'Orders' },
  { key: 'manageInventory', label: 'Inventory' },
  { key: 'manageProducts', label: 'Products' },
  { key: 'viewCustomers', label: 'Customers' },
  { key: 'manageSupport', label: 'Support' },
];

type ManagerTab = 'overview' | 'orders' | 'inventory' | 'products' | 'customers' | 'support';

export const ManagerDashboardPage: React.FC = () => {
  const { user, products, refreshProducts, refreshUser, authLogout, navigate, showToast } = useStore();

  const effectivePerms = useMemo<ManagerPermissions>(() => {
    if (user?.role === 'admin') {
      return {
        manageProducts: true,
        manageOrders: true,
        manageInventory: true,
        viewCustomers: true,
        manageSupport: true,
        viewAnalytics: true,
      };
    }
    return {
      manageProducts: Boolean(user?.permissions?.manageProducts),
      manageOrders: Boolean(user?.permissions?.manageOrders),
      manageInventory: Boolean(user?.permissions?.manageInventory),
      viewCustomers: Boolean(user?.permissions?.viewCustomers),
      manageSupport: Boolean(user?.permissions?.manageSupport),
      viewAnalytics: Boolean(user?.permissions?.viewAnalytics),
    };
  }, [user]);

  const availableTabs = useMemo<ManagerTab[]>(() => {
    const tabs: ManagerTab[] = [];
    if (effectivePerms.viewAnalytics) tabs.push('overview');
    if (effectivePerms.manageOrders) tabs.push('orders');
    if (effectivePerms.manageInventory) tabs.push('inventory');
    if (effectivePerms.manageProducts) tabs.push('products');
    if (effectivePerms.viewCustomers) tabs.push('customers');
    if (effectivePerms.manageSupport) tabs.push('support');
    return tabs;
  }, [effectivePerms]);

  const [tab, setTab] = useState<ManagerTab>('overview');
  const [refreshing, setRefreshing] = useState(false);

  const [overview, setOverview] = useState<any>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [supportData, setSupportData] = useState<{ tickets: any[]; appointments: any[]; newsletter: any[] }>({
    tickets: [],
    appointments: [],
    newsletter: [],
  });
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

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

  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.includes(tab)) {
      setTab(availableTabs[0]);
    }
  }, [availableTabs, tab]);

  useEffect(() => {
    const drafts: Record<string, string> = {};
    products.forEach((p) => {
      drafts[p.id] = String(p.stock);
    });
    setStockDrafts(drafts);
  }, [products]);

  const loadData = useCallback(async () => {
    if (!user || (user.role !== 'manager' && user.role !== 'admin')) return;
    setRefreshing(true);
    try {
      const [ov, ord, cust, sup] = await Promise.all([
        effectivePerms.viewAnalytics ? apiRequest('/api/admin/overview').catch(() => null) : Promise.resolve(null),
        effectivePerms.manageOrders
          ? apiRequest<{ orders: Order[] }>('/api/admin/orders').catch(() => ({ orders: [] }))
          : Promise.resolve({ orders: [] }),
        effectivePerms.viewCustomers
          ? apiRequest<{ users: any[] }>('/api/admin/customers').catch(() => ({ users: [] }))
          : Promise.resolve({ users: [] }),
        effectivePerms.manageSupport
          ? apiRequest<any>('/api/admin/support').catch(() => ({ tickets: [], appointments: [], newsletter: [] }))
          : Promise.resolve({ tickets: [], appointments: [], newsletter: [] }),
      ]);
      setOverview(ov);
      setOrders(ord.orders || []);
      setCustomers(cust.users || []);
      setSupportData(sup || { tickets: [], appointments: [], newsletter: [] });
    } finally {
      setRefreshing(false);
    }
  }, [user, effectivePerms]);

  useEffect(() => {
    if (user && (user.role === 'manager' || user.role === 'admin')) {
      refreshUser();
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!user || (user.role !== 'manager' && user.role !== 'admin')) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <Shield className="w-10 h-10 mx-auto text-[#8C6D46]" />
        <h1 className="font-display text-4xl font-semibold text-neutral-950">
          Manager Access Required
        </h1>
        <p className="text-sm text-neutral-500">
          Sign in with an authorized Manager or Admin account to open operations.
        </p>
        <button
          type="button"
          onClick={() => navigate('account')}
          className="px-6 py-2.5 bg-neutral-900 text-white text-xs font-medium rounded-lg"
        >
          Go to Sign In
        </button>
      </div>
    );
  }

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    try {
      await apiRequest(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadData();
      showToast(`Order updated to ${status}.`);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveStock = async (product: Product) => {
    const raw = Number(stockDrafts[product.id]);
    if (!Number.isInteger(raw) || raw < 0 || raw > 10000) {
      showToast('Enter a whole number between 0 and 10,000.', 'error');
      return;
    }
    try {
      await apiRequest(`/api/admin/products/${product.id}/stock`, {
        method: 'PATCH',
        body: JSON.stringify({ stock: raw }),
      });
      await refreshProducts();
      await loadData();
      showToast(`Updated stock for ${product.name} to ${raw}.`);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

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
      setNewProduct({ ...newProduct, name: '' });
      showToast('Product published to catalog.');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await apiRequest(`/api/admin/products/${id}`, { method: 'DELETE' });
      await refreshProducts();
      showToast('Product removed.', 'info');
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
      showToast(`Appointment marked ${status}.`);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSync = async () => {
    await refreshUser();
    await refreshProducts();
    await loadData();
    showToast('Permissions and operations refreshed.', 'info');
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <p className="text-xs font-medium text-[#8C6D46] tracking-wide">
            Royal Optical · {user.role === 'admin' ? 'Manager View (Admin Preview)' : 'Manager Operations'}
          </p>
          <h1 className="font-display text-4xl font-semibold text-neutral-950">
            Manager Dashboard
          </h1>
          <p className="text-xs text-neutral-500 mt-1">
            Signed in as {user.name} ({user.email}). Actions are recorded in the admin activity log.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="px-3.5 py-2 border border-neutral-300 bg-white text-neutral-800 text-xs font-medium rounded-lg hover:bg-neutral-50"
            >
              Admin Console
            </button>
          )}
          <button
            type="button"
            onClick={handleSync}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-neutral-300 bg-white text-neutral-800 text-xs font-medium rounded-lg hover:bg-neutral-50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => navigate('account')}
            className="px-3.5 py-2 text-xs text-neutral-600 underline underline-offset-4 hover:text-neutral-950"
          >
            Profile
          </button>
          <button
            type="button"
            onClick={authLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-neutral-900 text-white text-xs font-medium rounded-lg hover:bg-neutral-800"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Live Permissions Summary */}
      <section className="p-4 sm:p-5 rounded-xl bg-[#F4F2EE] border border-neutral-200/80">
        <p className="text-[11px] font-medium text-neutral-500 mb-3 tracking-wide uppercase">
          Assigned Permissions
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          {PERMISSION_META.map(({ key, label }) => {
            const enabled = effectivePerms[key];
            return (
              <div
                key={key}
                className={`flex items-center gap-2 py-2 px-3 rounded-lg border ${
                  enabled
                    ? 'bg-white border-neutral-300 text-neutral-900'
                    : 'bg-neutral-100/70 border-neutral-200 text-neutral-400'
                }`}
              >
                {enabled ? (
                  <Check className="w-3.5 h-3.5 text-[#8C6D46] shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                )}
                <span className="font-medium truncate">{label}</span>
              </div>
            );
          })}
        </div>
      </section>

      {availableTabs.length === 0 ? (
        <div className="py-16 text-center rounded-xl border border-neutral-200 bg-white space-y-2">
          <Lock className="w-8 h-8 mx-auto text-neutral-400" />
          <p className="font-display text-2xl font-semibold text-neutral-900">No Modules Enabled</p>
          <p className="text-sm text-neutral-500 max-w-md mx-auto">
            Your administrator has not assigned any dashboard permissions yet. Contact your admin to enable access.
          </p>
        </div>
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-neutral-200">
            {availableTabs.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-4 py-2 text-xs font-medium rounded-lg capitalize whitespace-nowrap shrink-0 transition-colors ${
                  tab === t
                    ? 'bg-neutral-900 text-white'
                    : 'bg-neutral-100 text-neutral-600 hover:text-neutral-950'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {tab === 'overview' && overview && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  ['Order Revenue', formatINR(overview.stats.totalRevenue)],
                  ['Total Orders', String(overview.stats.totalOrders)],
                  ['Pending Orders', String(overview.stats.pendingOrders)],
                  ['Low Stock Alerts', String(overview.stats.lowStockCount)],
                  ['Active Products', String(overview.stats.totalProducts)],
                  ['Delivered', String(overview.stats.completedOrders)],
                  ['Cancelled', String(overview.stats.cancelledOrders)],
                  ['Customers', String(overview.stats.totalCustomers)],
                ].map(([label, val]) => (
                  <div key={label} className="p-5 rounded-xl bg-white border border-neutral-200">
                    <p className="text-xs text-neutral-500">{label}</p>
                    <p className="font-mono-num text-2xl font-semibold text-neutral-950 mt-1">{val}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-6 rounded-xl bg-white border border-neutral-200">
                  <p className="text-sm font-semibold text-neutral-950 mb-4">Monthly Revenue (INR)</p>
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
                  <p className="text-sm font-semibold text-neutral-950 mb-4">Top Performing Frames (Units Sold)</p>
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

          {tab === 'orders' && (
            <div className="overflow-x-auto bg-white rounded-xl border border-neutral-200 p-4 sm:p-6">
              {orders.length === 0 ? (
                <p className="text-sm text-neutral-500 py-8 text-center">No customer orders recorded yet.</p>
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
                        <td className="py-3 pr-4 font-mono-num font-semibold text-neutral-900">{o.orderNumber}</td>
                        <td className="py-3 px-4">
                          {o.customerName} <span className="text-neutral-400">· {o.shippingAddress.city}</span>
                        </td>
                        <td className="py-3 px-4 uppercase text-neutral-600">
                          {o.paymentMethod} · {o.paymentStatus}
                        </td>
                        <td className="py-3 px-4 font-mono-num font-medium">{formatINR(o.totalAmount)}</td>
                        <td className="py-3 pl-4">
                          <select
                            value={o.orderStatus}
                            onChange={(e) => handleOrderStatus(o.id, e.target.value as OrderStatus)}
                            className="px-2.5 py-1.5 rounded border border-neutral-300 bg-white text-neutral-900"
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

          {tab === 'inventory' && (
            <div className="overflow-x-auto bg-white rounded-xl border border-neutral-200 p-4 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-neutral-950">Stock Adjustment Ledger</p>
                <p className="text-xs text-neutral-500">
                  Low stock threshold: <span className="font-mono-num text-rose-600 font-semibold">≤ 15</span>
                </p>
              </div>
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-neutral-500">
                    <th className="py-3 pr-4">SKU</th>
                    <th className="py-3 px-4">Frame</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Sold</th>
                    <th className="py-3 px-4">On Hand</th>
                    <th className="py-3 pl-4 text-right">Update</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id} className="border-b border-neutral-100 last:border-0">
                      <td className="py-3 pr-4 font-mono-num text-neutral-500">{p.sku}</td>
                      <td className="py-3 px-4 font-semibold text-neutral-900">{p.name}</td>
                      <td className="py-3 px-4 capitalize text-neutral-600">{p.category}</td>
                      <td className="py-3 px-4 font-mono-num text-neutral-600">{p.soldCount}</td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={stockDrafts[p.id] ?? String(p.stock)}
                          onChange={(e) => setStockDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                          className={`w-20 px-2.5 py-1.5 rounded border font-mono-num bg-white ${
                            p.stock <= 15 ? 'border-rose-300 text-rose-700 font-semibold' : 'border-neutral-300 text-neutral-900'
                          }`}
                        />
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleSaveStock(p)}
                          className="px-3 py-1.5 bg-neutral-900 text-white rounded text-xs font-medium hover:bg-neutral-800"
                        >
                          Save
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'products' && (
            <div className="space-y-8">
              <form onSubmit={handleAddProduct} className="p-6 rounded-xl bg-[#F4F2EE] border border-neutral-200 space-y-4 text-xs">
                <p className="font-semibold text-sm text-neutral-950 flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Add New Product
                </p>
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

          {tab === 'customers' && (
            <div className="overflow-x-auto bg-white rounded-xl border border-neutral-200 p-4 sm:p-6">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-neutral-500">
                    <th className="py-3 pr-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Orders</th>
                    <th className="py-3 pl-4">Spent</th>
                  </tr>
                </thead>
                <tbody>
                  {customers.map((c) => (
                    <tr key={c.id} className="border-b border-neutral-100 last:border-0">
                      <td className="py-3 pr-4 font-semibold text-neutral-900">{c.name}</td>
                      <td className="py-3 px-4 text-neutral-500">{c.email}</td>
                      <td className="py-3 px-4 capitalize">{c.role}</td>
                      <td className="py-3 px-4 font-mono-num">{c.orderCount}</td>
                      <td className="py-3 pl-4 font-mono-num">{formatINR(c.totalSpent)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'support' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-xs">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-neutral-950">Support Tickets ({supportData.tickets.length})</h3>
                {supportData.tickets.length === 0 ? (
                  <p className="text-neutral-500 py-4">No open support tickets.</p>
                ) : (
                  supportData.tickets.map((t) => (
                    <div key={t.id} className="p-4 rounded-xl bg-white border border-neutral-200 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-neutral-900">{t.subject}</p>
                          <p className="text-neutral-500">{t.name} ({t.email}) · {t.category}</p>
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
                          Save Reply
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-neutral-950">Eye Test Appointments ({supportData.appointments.length})</h3>
                {supportData.appointments.length === 0 ? (
                  <p className="text-neutral-500 py-4">No scheduled appointments.</p>
                ) : (
                  supportData.appointments.map((a) => (
                    <div key={a.id} className="p-4 rounded-xl bg-white border border-neutral-200 flex items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="font-semibold text-neutral-900">{a.customerName} — {a.service}</p>
                        <p className="text-neutral-500">{a.storeName}</p>
                        <p className="font-mono-num text-neutral-700">{a.date} · {a.timeSlot}</p>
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
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
