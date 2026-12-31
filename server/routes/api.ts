import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { loadDb, saveDb, generateId, sanitizeUser, recordActivity, UPLOADS_DIR } from '../db';
import {
  AuthenticatedRequest,
  createPaymentSignature,
  hasAdminConfigured,
  hashPassword,
  optionalAuth,
  requireAuth,
  requirePermission,
  requireRole,
  signToken,
  verifyConfiguredAdminPasscode,
  verifyPassword,
  verifyPaymentSignature,
} from '../auth';
import { runAiEyewearStylist, runFaceShapeAnalysis } from '../ai';
import {
  Address,
  AuthSession,
  CartItem,
  Order,
  OrderItem,
  OrderStatus,
  Prescription,
  Product,
  Review,
  User,
} from '../types';

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

function getUserAgent(req: Request): string {
  const ua = String(req.headers['user-agent'] || '').trim();
  return ua ? ua.slice(0, 140) : 'Unknown client';
}

function createAuthSession(user: User, req: Request): AuthSession {
  const db = loadDb();
  const session: AuthSession = {
    id: generateId('ses'),
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    role: user.role,
    loginAt: new Date().toISOString(),
    ip: getClientIp(req),
    userAgent: getUserAgent(req),
    status: 'Active',
  };
  db.authSessions.unshift(session);
  if (db.authSessions.length > 300) {
    db.authSessions = db.authSessions.slice(0, 300);
  }
  return session;
}

export const apiRouter = Router();

const ALLOWED_ORDER_STATUSES: OrderStatus[] = [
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

function computeCheckoutTotals(
  cartItems: CartItem[],
  couponCode: string | undefined,
  useLoyaltyPoints: number,
  user: User | undefined
) {
  const db = loadDb();
  let subtotal = 0;
  const resolvedItems: OrderItem[] = [];

  for (const item of cartItems) {
    const product = db.products.find((p) => p.id === item.productId);
    if (!product) continue;
    const qty = Math.max(1, Math.min(20, Math.floor(Number(item.quantity) || 1)));
    const lensPkg = item.lensPackageId
      ? db.lensPackages.find((l) => l.id === item.lensPackageId)
      : undefined;
    const lensPrice = lensPkg ? lensPkg.price : 0;
    const unitPrice = product.price;
    subtotal += (unitPrice + lensPrice) * qty;

    const rx =
      item.prescriptionId && user
        ? db.prescriptions.find((r) => r.id === item.prescriptionId && r.userId === user.id)
        : undefined;

    resolvedItems.push({
      productId: product.id,
      productName: product.name,
      brand: product.brand,
      primaryImage: product.primaryImage,
      colorName: item.colorName || product.colors[0]?.name || 'Standard',
      colorHex: item.colorHex || product.colors[0]?.hex || '#111111',
      quantity: qty,
      unitPrice,
      lensPackageName: lensPkg?.name || 'Frame Only',
      lensPrice,
      prescriptionId: rx?.id,
      prescriptionLabel: rx ? `${rx.label} (${rx.type})` : undefined,
    });
  }

  let discountAmount = 0;
  let appliedCouponCode: string | undefined;
  let couponMessage = '';

  if (couponCode && couponCode.trim()) {
    const normalized = couponCode.trim().toUpperCase();
    const coupon = db.coupons.find(
      (c) => c.code.toUpperCase() === normalized && c.active && new Date(c.expiresAt).getTime() > Date.now()
    );
    if (!coupon) {
      couponMessage = 'Coupon code is invalid or expired.';
    } else if (subtotal < coupon.minOrder) {
      couponMessage = `Add ₹${(coupon.minOrder - subtotal).toLocaleString('en-IN')} more to unlock ${coupon.code}.`;
    } else {
      discountAmount =
        coupon.type === 'percent'
          ? Math.round((subtotal * coupon.value) / 100)
          : coupon.value;
      if (coupon.maxDiscount) {
        discountAmount = Math.min(discountAmount, coupon.maxDiscount);
      }
      appliedCouponCode = coupon.code;
      couponMessage = `Coupon ${coupon.code} applied.`;
    }
  }

  const maxLoyaltyRedeemable = user ? Math.min(user.loyaltyPoints, Math.floor((subtotal - discountAmount) * 0.2)) : 0;
  const loyaltyPointsUsed = Math.max(0, Math.min(Math.floor(useLoyaltyPoints || 0), maxLoyaltyRedeemable));
  const loyaltyDiscount = loyaltyPointsUsed; // 1 pt = ₹1

  const taxableAmount = Math.max(0, subtotal - discountAmount - loyaltyDiscount);
  const shippingFee = taxableAmount === 0 || taxableAmount >= 2000 ? 0 : 149;
  const taxAmount = Math.round(taxableAmount * 0.12); // 12% GST included breakdown
  const totalAmount = taxableAmount + shippingFee + taxAmount;
  const loyaltyPointsEarned = Math.floor(taxableAmount / 25);

  return {
    resolvedItems,
    subtotal,
    discountAmount,
    appliedCouponCode,
    couponMessage,
    loyaltyPointsUsed,
    loyaltyDiscount,
    shippingFee,
    taxAmount,
    totalAmount,
    loyaltyPointsEarned,
    maxLoyaltyRedeemable,
  };
}

function getFileExtensionForMime(mime: string): string | null {
  if (mime === 'image/png') return '.png';
  if (mime === 'image/jpeg' || mime === 'image/jpg') return '.jpg';
  if (mime === 'image/webp') return '.webp';
  if (mime === 'application/pdf') return '.pdf';
  return null;
}

// ---------- Health ----------
apiRouter.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', brand: 'Royal Optical' });
});

// ---------- Auth ----------
apiRouter.get('/auth/setup-status', (_req: Request, res: Response) => {
  const db = loadDb();
  const hasAdmin = db.users.some((u) => u.role === 'admin');
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE?.trim());
  res.json({
    adminSetupRequired: !hasAdmin && !envPasscodeSet,
    hasAdmin,
    envPasscodeConfigured: envPasscodeSet,
  });
});

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(6).max(128),
  phone: z.string().trim().max(20).optional(),
  referralCode: z.string().trim().max(30).optional(),
});

apiRouter.post('/auth/register', async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
    return;
  }
  const db = loadDb();
  const email = parsed.data.email.toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  let bonusPoints = 100;
  let referrer: User | undefined;
  if (parsed.data.referralCode) {
    const code = parsed.data.referralCode.trim().toUpperCase();
    referrer = db.users.find((u) => u.referralCode.toUpperCase() === code);
    if (referrer) {
      bonusPoints += 250;
      referrer.loyaltyPoints += 250;
      db.notifications.unshift({
        id: generateId('nt'),
        userId: referrer.id,
        title: 'Referral Reward Credited',
        message: `${parsed.data.name} joined Royal Optical using your referral code. +250 points added.`,
        read: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  const now = new Date().toISOString();
  const user: User = {
    id: generateId('usr'),
    name: parsed.data.name,
    email,
    phone: parsed.data.phone || '',
    passwordHash: await hashPassword(parsed.data.password),
    role: 'customer',
    emailVerified: true,
    addresses: [],
    loyaltyPoints: bonusPoints,
    referralCode: `RO-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    referredBy: referrer?.id,
    savedTryOns: [],
    recentlyViewed: [],
    wishlist: [],
    active: true,
    createdAt: now,
    updatedAt: now,
  };

  db.users.push(user);
  db.notifications.unshift({
    id: generateId('nt'),
    userId: user.id,
    title: 'Welcome to Royal Optical',
    message: `Your account is active with ${bonusPoints} welcome loyalty points.`,
    read: false,
    createdAt: now,
  });
  const session = createAuthSession(user, req);
  recordActivity({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    role: user.role,
    action: 'ACCOUNT_REGISTERED',
    category: 'auth',
    details: 'New customer account registered and signed in.',
    ip: getClientIp(req),
  });
  await saveDb();

  const token = signToken(user, session.id);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

const adminSetupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(128),
  passcode: z.string().optional(),
});

apiRouter.post('/auth/setup-admin', async (req: Request, res: Response) => {
  const parsed = adminSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin setup input.' });
    return;
  }
  const db = loadDb();
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const alreadyHasAdmin = db.users.some((u) => u.role === 'admin');

  if (envPasscodeSet) {
    if (!parsed.data.passcode || !verifyConfiguredAdminPasscode(parsed.data.passcode)) {
      res.status(403).json({ error: 'Invalid admin setup passcode.' });
      return;
    }
  } else if (alreadyHasAdmin) {
    res.status(403).json({ error: 'Admin account has already been claimed. Please sign in.' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const existing = db.users.find((u) => u.email.toLowerCase() === email);
  const now = new Date().toISOString();
  let adminUser: User;

  if (existing) {
    existing.role = 'admin';
    existing.passwordHash = await hashPassword(parsed.data.password);
    existing.name = parsed.data.name;
    existing.updatedAt = now;
    adminUser = existing;
  } else {
    adminUser = {
      id: generateId('adm'),
      name: parsed.data.name,
      email,
      passwordHash: await hashPassword(parsed.data.password),
      role: 'admin',
      emailVerified: true,
      addresses: [],
      loyaltyPoints: 0,
      referralCode: `RO-ADM-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      savedTryOns: [],
      recentlyViewed: [],
      wishlist: [],
      active: true,
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(adminUser);
  }

  const session = createAuthSession(adminUser, req);
  recordActivity({
    userId: adminUser.id,
    userName: adminUser.name,
    userEmail: adminUser.email,
    role: adminUser.role,
    action: 'ADMIN_CLAIMED',
    category: 'auth',
    details: 'Administrator account initialized and signed in.',
    ip: getClientIp(req),
  });
  await saveDb();
  const token = signToken(adminUser, session.id);
  res.status(201).json({ token, user: sanitizeUser(adminUser) });
});

apiRouter.post('/auth/login', async (req: Request, res: Response) => {
  const schema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and password are required.' });
    return;
  }
  const db = loadDb();
  const user = db.users.find((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase());
  if (!user || !user.active) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const session = createAuthSession(user, req);
  recordActivity({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    role: user.role,
    action: 'LOGIN',
    category: 'auth',
    details: `Signed in as ${user.role} (${getUserAgent(req).slice(0, 60)}).`,
    ip: getClientIp(req),
  });
  await saveDb();
  const token = signToken(user, session.id);
  res.json({ token, user: sanitizeUser(user) });
});

apiRouter.post('/auth/logout', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const user = req.authUser!;
  const now = new Date();
  const session =
    (req.authSessionId
      ? db.authSessions.find((s) => s.id === req.authSessionId && s.userId === user.id)
      : undefined) ||
    db.authSessions.find((s) => s.userId === user.id && s.status === 'Active');

  let durationNote = '';
  if (session && session.status === 'Active') {
    session.logoutAt = now.toISOString();
    session.status = 'Logged Out';
    session.durationSeconds = Math.max(
      1,
      Math.round((now.getTime() - new Date(session.loginAt).getTime()) / 1000)
    );
    const mins = Math.floor(session.durationSeconds / 60);
    const secs = session.durationSeconds % 60;
    durationNote = ` Session duration: ${mins}m ${secs}s.`;
  }

  recordActivity({
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    role: user.role,
    action: 'LOGOUT',
    category: 'auth',
    details: `Signed out from ${user.role} account.${durationNote}`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.json({ ok: true });
});

apiRouter.post('/auth/forgot-password', async (req: Request, res: Response) => {
  const schema = z.object({ email: z.string().trim().email() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  const db = loadDb();
  const email = parsed.data.email.toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (user) {
    const token = crypto.randomBytes(16).toString('hex');
    db.passwordResets.push({
      email,
      token,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    });
    await saveDb();
  }
  res.json({
    message: 'If an account matches this email, a password reset link has been queued.',
  });
});

apiRouter.post('/auth/reset-password', async (req: Request, res: Response) => {
  const schema = z.object({
    email: z.string().trim().email(),
    token: z.string().min(6),
    newPassword: z.string().min(6).max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reset details.' });
    return;
  }
  const db = loadDb();
  const email = parsed.data.email.toLowerCase();
  const entryIdx = db.passwordResets.findIndex(
    (r) =>
      r.email === email &&
      r.token === parsed.data.token &&
      new Date(r.expiresAt).getTime() > Date.now()
  );
  if (entryIdx === -1) {
    res.status(400).json({ error: 'Reset token is invalid or expired.' });
    return;
  }
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  user.passwordHash = await hashPassword(parsed.data.newPassword);
  user.updatedAt = new Date().toISOString();
  db.passwordResets.splice(entryIdx, 1);
  await saveDb();
  res.json({ message: 'Password updated successfully.' });
});

apiRouter.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const notifications = db.notifications
    .filter((n) => n.userId === req.authUser!.id)
    .slice(0, 20);
  res.json({ user: sanitizeUser(req.authUser!), notifications });
});

apiRouter.put('/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().max(20).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile fields.' });
    return;
  }
  const user = req.authUser!;
  if (parsed.data.name) user.name = parsed.data.name;
  if (parsed.data.phone !== undefined) user.phone = parsed.data.phone;
  user.updatedAt = new Date().toISOString();
  await saveDb();
  res.json({ user: sanitizeUser(user) });
});

apiRouter.post('/profile/addresses', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    label: z.string().trim().min(1).max(40),
    fullName: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(7).max(20),
    line1: z.string().trim().min(4).max(160),
    line2: z.string().trim().max(160).optional(),
    city: z.string().trim().min(2).max(60),
    state: z.string().trim().min(2).max(60),
    pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code'),
    isDefault: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid address.' });
    return;
  }
  const user = req.authUser!;
  if (parsed.data.isDefault || user.addresses.length === 0) {
    user.addresses.forEach((a) => {
      a.isDefault = false;
    });
  }
  const address: Address = {
    id: generateId('addr'),
    ...parsed.data,
    isDefault: parsed.data.isDefault || user.addresses.length === 0,
  };
  user.addresses.push(address);
  user.updatedAt = new Date().toISOString();
  await saveDb();
  res.status(201).json({ addresses: user.addresses });
});

apiRouter.delete('/profile/addresses/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.authUser!;
  user.addresses = user.addresses.filter((a) => a.id !== req.params.id);
  await saveDb();
  res.json({ addresses: user.addresses });
});

apiRouter.post('/profile/try-ons', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    productId: z.string().min(1),
    productName: z.string().min(1).max(100),
    colorName: z.string().max(60),
    colorHex: z.string().max(20),
    imageDataUrl: z.string().min(20).max(2_500_000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid try-on snapshot.' });
    return;
  }
  if (!parsed.data.imageDataUrl.startsWith('data:image/')) {
    res.status(400).json({ error: 'Snapshot must be a valid image data URL.' });
    return;
  }
  const user = req.authUser!;
  const saved = {
    id: generateId('try'),
    ...parsed.data,
    createdAt: new Date().toISOString(),
  };
  user.savedTryOns.unshift(saved);
  user.savedTryOns = user.savedTryOns.slice(0, 12);
  await saveDb();
  res.status(201).json({ savedTryOns: user.savedTryOns });
});

apiRouter.delete('/profile/try-ons/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.authUser!;
  user.savedTryOns = user.savedTryOns.filter((t) => t.id !== req.params.id);
  await saveDb();
  res.json({ savedTryOns: user.savedTryOns });
});

apiRouter.post('/notifications/read-all', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  db.notifications.forEach((n) => {
    if (n.userId === req.authUser!.id) n.read = true;
  });
  await saveDb();
  res.json({ ok: true });
});

// ---------- Catalog Meta & Products ----------
apiRouter.get('/catalog/meta', (_req: Request, res: Response) => {
  const db = loadDb();
  const products = db.products;
  const brands = Array.from(new Set(products.map((p) => p.brand))).sort();
  const shapes = Array.from(new Set(products.map((p) => p.frameShape).filter((s) => s !== 'N/A'))).sort();
  const materials = Array.from(new Set(products.map((p) => p.frameMaterial))).sort();
  const sizes = Array.from(new Set(products.map((p) => p.size)));
  const colors = Array.from(
    new Set(products.flatMap((p) => p.colors.map((c) => c.name)))
  ).sort();
  const lensTypes = Array.from(new Set(products.flatMap((p) => p.lensCompatibility))).sort();

  res.json({
    brands,
    shapes,
    materials,
    sizes,
    colors,
    lensTypes,
    lensPackages: db.lensPackages,
    banners: db.banners.filter((b) => b.active),
    flashSales: db.flashSales.filter((f) => f.active),
    publicCoupons: db.coupons
      .filter((c) => c.active && new Date(c.expiresAt).getTime() > Date.now())
      .map((c) => ({ code: c.code, title: c.title, description: c.description, minOrder: c.minOrder })),
  });
});

apiRouter.get('/products/suggestions', (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const db = loadDb();
  if (!q) {
    res.json({
      popular: ['Titanium Round', 'Blue Light', 'Cat Eye', 'Aviator', 'Contact Lenses'],
      products: db.products.filter((p) => p.isBestSeller).slice(0, 4).map((p) => ({
        id: p.id,
        name: p.name,
        brand: p.brand,
        price: p.price,
        category: p.category,
        primaryImage: p.primaryImage,
      })),
    });
    return;
  }
  const matches = db.products
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.frameShape.toLowerCase().includes(q) ||
        p.frameMaterial.toLowerCase().includes(q)
    )
    .slice(0, 6)
    .map((p) => ({
      id: p.id,
      name: p.name,
      brand: p.brand,
      price: p.price,
      category: p.category,
      primaryImage: p.primaryImage,
    }));
  res.json({ products: matches });
});

apiRouter.get('/products', (req: Request, res: Response) => {
  const db = loadDb();
  let items = [...db.products];

  const q = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim().toLowerCase();
  const gender = String(req.query.gender || '').trim();
  const brand = String(req.query.brand || '').trim();
  const shape = String(req.query.shape || '').trim();
  const material = String(req.query.material || '').trim();
  const color = String(req.query.color || '').trim().toLowerCase();
  const size = String(req.query.size || '').trim();
  const lensType = String(req.query.lensType || '').trim();
  const faceShape = String(req.query.faceShape || '').trim();
  const collection = String(req.query.collection || '').trim();
  const minPrice = req.query.minPrice ? Number(req.query.minPrice) : 0;
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : Number.MAX_SAFE_INTEGER;
  const minDiscount = req.query.minDiscount ? Number(req.query.minDiscount) : 0;
  const minRating = req.query.minRating ? Number(req.query.minRating) : 0;
  const sort = String(req.query.sort || 'popular');
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 12));

  if (q) {
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q) ||
        p.frameShape.toLowerCase().includes(q) ||
        p.frameMaterial.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }
  if (category && category !== 'all') {
    const cats = category.split(',').map((s) => s.trim());
    items = items.filter((p) => cats.includes(p.category));
  }
  if (gender && gender !== 'All') {
    items = items.filter((p) => p.gender === gender || (gender !== 'Kids' && p.gender === 'Unisex'));
  }
  if (brand && brand !== 'All') {
    const brands = brand.split(',');
    items = items.filter((p) => brands.includes(p.brand));
  }
  if (shape && shape !== 'All') {
    const shapes = shape.split(',');
    items = items.filter((p) => shapes.includes(p.frameShape));
  }
  if (material && material !== 'All') {
    const mats = material.split(',');
    items = items.filter((p) => mats.includes(p.frameMaterial));
  }
  if (color) {
    items = items.filter((p) => p.colors.some((c) => c.name.toLowerCase().includes(color)));
  }
  if (size && size !== 'All') {
    items = items.filter((p) => p.size === size);
  }
  if (lensType && lensType !== 'All') {
    items = items.filter((p) => p.lensCompatibility.some((l) => l.toLowerCase().includes(lensType.toLowerCase())));
  }
  if (faceShape && faceShape !== 'All') {
    items = items.filter((p) => p.suitableFaceShapes.includes(faceShape as any));
  }
  if (collection && collection !== 'All') {
    items = items.filter((p) => p.collections.includes(collection));
  }
  items = items.filter(
    (p) =>
      p.price >= minPrice &&
      p.price <= maxPrice &&
      p.discountPercent >= minDiscount &&
      p.rating >= minRating
  );

  switch (sort) {
    case 'price-asc':
      items.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      items.sort((a, b) => b.price - a.price);
      break;
    case 'newest':
      items.sort((a, b) => Number(b.isNewArrival) - Number(a.isNewArrival) || b.createdAt.localeCompare(a.createdAt));
      break;
    case 'best-selling':
      items.sort((a, b) => b.soldCount - a.soldCount);
      break;
    case 'rating':
      items.sort((a, b) => b.rating - a.rating);
      break;
    default:
      items.sort((a, b) => Number(b.featured) - Number(a.featured) || b.soldCount - a.soldCount);
      break;
  }

  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const paginated = items.slice((page - 1) * limit, page * limit);

  res.json({ products: paginated, total, page, totalPages, limit });
});

apiRouter.get('/products/:id', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const product = db.products.find((p) => p.id === req.params.id || p.slug === req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (req.authUser) {
    req.authUser.recentlyViewed = [
      product.id,
      ...req.authUser.recentlyViewed.filter((id) => id !== product.id),
    ].slice(0, 10);
    await saveDb();
  }
  const reviews = db.reviews
    .filter((r) => r.productId === product.id && r.status === 'approved')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const related = db.products
    .filter((p) => p.id !== product.id && (p.category === product.category || p.frameShape === product.frameShape))
    .slice(0, 4);
  const frequentlyBought = db.products
    .filter((p) => p.id !== product.id && (p.category === 'accessories' || p.category === 'computer-glasses'))
    .slice(0, 2);

  res.json({ product, reviews, related, frequentlyBought, lensPackages: db.lensPackages });
});

apiRouter.post('/pincode/check', (req: Request, res: Response) => {
  const pin = String(req.body?.pincode || '').trim();
  if (!/^\d{6}$/.test(pin)) {
    res.status(400).json({ error: 'Please enter a valid 6-digit Indian PIN code.' });
    return;
  }
  const metroPrefixes = ['400', '110', '560', '500', '600', '700', '411', '302', '380'];
  const isMetro = metroPrefixes.some((prefix) => pin.startsWith(prefix));
  const days = isMetro ? 2 : 4;
  const eta = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  res.json({
    serviceable: true,
    pincode: pin,
    codAvailable: true,
    estimatedDelivery: eta,
    expressAvailable: isMetro,
    message: isMetro
      ? `Express delivery available. Estimated arrival by ${eta}.`
      : `Standard insured shipping available. Estimated arrival by ${eta}.`,
  });
});

// ---------- Cart & Wishlist ----------
apiRouter.get('/cart', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  res.json({ items: db.carts[req.authUser!.id] || [] });
});

apiRouter.post('/cart/sync', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    items: z.array(
      z.object({
        id: z.string(),
        productId: z.string(),
        quantity: z.number().int().min(1).max(20),
        colorName: z.string(),
        colorHex: z.string(),
        lensPackageId: z.string().optional(),
        lensPackageName: z.string().optional(),
        lensPrice: z.number().min(0),
        prescriptionId: z.string().optional(),
        prescriptionSummary: z.string().optional(),
      })
    ),
    wishlist: z.array(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid cart payload.' });
    return;
  }
  const db = loadDb();
  db.carts[req.authUser!.id] = parsed.data.items;
  if (parsed.data.wishlist) {
    const merged = Array.from(new Set([...req.authUser!.wishlist, ...parsed.data.wishlist]));
    req.authUser!.wishlist = merged.filter((id) => db.products.some((p) => p.id === id));
  }
  await saveDb();
  res.json({ items: db.carts[req.authUser!.id], wishlist: req.authUser!.wishlist });
});

apiRouter.post('/wishlist/toggle', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const productId = String(req.body?.productId || '');
  const db = loadDb();
  if (!db.products.some((p) => p.id === productId)) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const user = req.authUser!;
  if (user.wishlist.includes(productId)) {
    user.wishlist = user.wishlist.filter((id) => id !== productId);
  } else {
    user.wishlist.push(productId);
  }
  await saveDb();
  res.json({ wishlist: user.wishlist });
});

// ---------- Prescriptions (Strictly Private) ----------
apiRouter.get('/prescriptions', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const list = db.prescriptions
    .filter((r) => r.userId === req.authUser!.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ prescriptions: list });
});

const rxSchema = z.object({
  label: z.string().trim().min(2).max(80),
  type: z.enum(['Single Vision', 'Bifocal', 'Progressive', 'Computer / Zero Power']),
  patientName: z.string().trim().min(2).max(80),
  od: z.object({
    sph: z.string().trim().max(12),
    cyl: z.string().trim().max(12),
    axis: z.string().trim().max(12),
    add: z.string().trim().max(12).optional(),
    pd: z.string().trim().max(12).optional(),
  }),
  os: z.object({
    sph: z.string().trim().max(12),
    cyl: z.string().trim().max(12),
    axis: z.string().trim().max(12),
    add: z.string().trim().max(12).optional(),
    pd: z.string().trim().max(12).optional(),
  }),
  pdTotal: z.string().trim().max(12),
  dualPd: z.boolean().default(false),
  notes: z.string().trim().max(400).optional(),
  fileName: z.string().trim().max(120).optional(),
  fileMimeType: z.string().trim().max(80).optional(),
  fileBase64: z.string().max(7_000_000).optional(),
});

apiRouter.post('/prescriptions', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = rxSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid prescription data.' });
    return;
  }
  const db = loadDb();
  let storedFileName: string | undefined;
  let safeMime: string | undefined;

  if (parsed.data.fileBase64 && parsed.data.fileMimeType) {
    const ext = getFileExtensionForMime(parsed.data.fileMimeType);
    if (!ext) {
      res.status(400).json({ error: 'Prescription file must be PNG, JPEG, WebP, or PDF.' });
      return;
    }
    const cleanBase64 = parsed.data.fileBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.byteLength > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Prescription file exceeds the 5 MB limit.' });
      return;
    }
    storedFileName = `${generateId('rxfile')}${ext}`;
    const resolved = path.resolve(UPLOADS_DIR, storedFileName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid file destination.' });
      return;
    }
    await fs.promises.writeFile(resolved, buffer);
    safeMime = parsed.data.fileMimeType;
  }

  const now = new Date().toISOString();
  const rx: Prescription = {
    id: generateId('rx'),
    userId: req.authUser!.id,
    label: parsed.data.label,
    type: parsed.data.type,
    patientName: parsed.data.patientName,
    od: parsed.data.od,
    os: parsed.data.os,
    pdTotal: parsed.data.pdTotal,
    dualPd: parsed.data.dualPd,
    notes: parsed.data.notes,
    fileName: parsed.data.fileName,
    fileMimeType: safeMime,
    storedFileName,
    createdAt: now,
    updatedAt: now,
  };
  db.prescriptions.push(rx);
  await saveDb();
  res.status(201).json({ prescription: rx });
});

apiRouter.put('/prescriptions/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const rx = db.prescriptions.find((r) => r.id === req.params.id && r.userId === req.authUser!.id);
  if (!rx) {
    res.status(404).json({ error: 'Prescription not found.' });
    return;
  }
  const parsed = rxSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid prescription update.' });
    return;
  }
  Object.assign(rx, {
    ...parsed.data,
    fileBase64: undefined,
    updatedAt: new Date().toISOString(),
  });
  await saveDb();
  res.json({ prescription: rx });
});

apiRouter.delete('/prescriptions/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const idx = db.prescriptions.findIndex((r) => r.id === req.params.id && r.userId === req.authUser!.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Prescription not found.' });
    return;
  }
  const [removed] = db.prescriptions.splice(idx, 1);
  if (removed.storedFileName) {
    const target = path.resolve(UPLOADS_DIR, removed.storedFileName);
    if (target.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(target)) {
      await fs.promises.unlink(target);
    }
  }
  await saveDb();
  res.json({ ok: true });
});

apiRouter.get('/prescriptions/:id/file', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const rx = db.prescriptions.find((r) => r.id === req.params.id);
  if (!rx || !rx.storedFileName) {
    res.status(404).json({ error: 'Prescription file not found.' });
    return;
  }
  if (rx.userId !== req.authUser!.id && req.authUser!.role !== 'admin') {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, rx.storedFileName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File unavailable.' });
    return;
  }
  res.setHeader('Content-Type', rx.fileMimeType || 'application/octet-stream');
  res.sendFile(resolved);
});

// ---------- Checkout, Orders & Payment Verification ----------
apiRouter.post('/checkout/calculate', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const items = Array.isArray(req.body?.items) ? (req.body.items as CartItem[]) : [];
  const couponCode = typeof req.body?.couponCode === 'string' ? req.body.couponCode : undefined;
  const loyaltyPoints = Number(req.body?.useLoyaltyPoints || 0);
  const totals = computeCheckoutTotals(items, couponCode, loyaltyPoints, req.authUser);
  res.json(totals);
});

const createOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(80),
  customerEmail: z.string().trim().email().max(120),
  customerPhone: z.string().trim().min(7).max(20),
  shippingAddress: z.object({
    label: z.string().default('Delivery'),
    fullName: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(7).max(20),
    line1: z.string().trim().min(4).max(160),
    line2: z.string().trim().max(160).optional(),
    city: z.string().trim().min(2).max(60),
    state: z.string().trim().min(2).max(60),
    pincode: z.string().trim().regex(/^\d{6}$/),
  }),
  items: z.array(
    z.object({
      id: z.string(),
      productId: z.string(),
      quantity: z.number().int().min(1).max(20),
      colorName: z.string(),
      colorHex: z.string(),
      lensPackageId: z.string().optional(),
      lensPackageName: z.string().optional(),
      lensPrice: z.number().min(0),
      prescriptionId: z.string().optional(),
      prescriptionSummary: z.string().optional(),
    })
  ).min(1),
  couponCode: z.string().optional(),
  useLoyaltyPoints: z.number().min(0).optional(),
  paymentMethod: z.enum(['razorpay', 'upi', 'card', 'netbanking', 'wallet', 'cod']),
});

apiRouter.post('/orders', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid order details.' });
    return;
  }
  const db = loadDb();
  const calc = computeCheckoutTotals(
    parsed.data.items,
    parsed.data.couponCode,
    parsed.data.useLoyaltyPoints || 0,
    req.authUser
  );
  if (calc.resolvedItems.length === 0) {
    res.status(400).json({ error: 'Cart contains no valid products.' });
    return;
  }
  for (const item of calc.resolvedItems) {
    const product = db.products.find((p) => p.id === item.productId);
    if (!product || product.stock < item.quantity) {
      res.status(409).json({ error: `Insufficient stock for ${item.productName}.` });
      return;
    }
  }

  const now = new Date().toISOString();
  const orderId = generateId('ord');
  const orderNumber = `RO-${new Date().getFullYear()}-${String(db.orders.length + 1041)}`;
  const isCod = parsed.data.paymentMethod === 'cod';
  const signature = createPaymentSignature(orderId, calc.totalAmount, parsed.data.paymentMethod);

  const etaDate = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const order: Order = {
    id: orderId,
    orderNumber,
    userId: req.authUser?.id || null,
    customerName: parsed.data.customerName,
    customerEmail: parsed.data.customerEmail,
    customerPhone: parsed.data.customerPhone,
    shippingAddress: {
      id: generateId('addr'),
      ...parsed.data.shippingAddress,
    },
    items: calc.resolvedItems,
    subtotal: calc.subtotal,
    discountAmount: calc.discountAmount,
    couponCode: calc.appliedCouponCode,
    loyaltyDiscount: calc.loyaltyDiscount,
    loyaltyPointsUsed: calc.loyaltyPointsUsed,
    loyaltyPointsEarned: calc.loyaltyPointsEarned,
    shippingFee: calc.shippingFee,
    taxAmount: calc.taxAmount,
    totalAmount: calc.totalAmount,
    paymentMethod: parsed.data.paymentMethod,
    paymentStatus: isCod ? 'pending' : 'pending',
    paymentSignature: signature,
    orderStatus: isCod ? 'Processing' : 'Order Placed',
    timeline: [
      {
        status: 'Order Placed',
        note: 'Order received by Royal Optical Atelier.',
        timestamp: now,
      },
      ...(isCod
        ? [
            {
              status: 'Processing' as OrderStatus,
              note: 'Confirmed with Cash on Delivery. Preparing frames for optical inspection.',
              timestamp: now,
            },
          ]
        : []),
    ],
    estimatedDelivery: etaDate,
    createdAt: now,
    updatedAt: now,
  };

  if (isCod) {
    for (const item of order.items) {
      const product = db.products.find((p) => p.id === item.productId);
      if (product) {
        product.stock = Math.max(0, product.stock - item.quantity);
        product.soldCount += item.quantity;
      }
    }
    if (order.couponCode) {
      const cp = db.coupons.find((c) => c.code === order.couponCode);
      if (cp) cp.usageCount += 1;
    }
    if (req.authUser) {
      req.authUser.loyaltyPoints = Math.max(
        0,
        req.authUser.loyaltyPoints - calc.loyaltyPointsUsed + calc.loyaltyPointsEarned
      );
      db.carts[req.authUser.id] = [];
      db.notifications.unshift({
        id: generateId('nt'),
        userId: req.authUser.id,
        title: `Order ${order.orderNumber} Confirmed`,
        message: `Estimated delivery by ${etaDate}. Total: ₹${order.totalAmount.toLocaleString('en-IN')}.`,
        read: false,
        createdAt: now,
      });
    }
  }

  db.orders.unshift(order);
  await saveDb();

  res.status(201).json({
    order: { ...order, paymentSignature: undefined },
    paymentIntent: isCod
      ? null
      : {
          orderId: order.id,
          orderNumber: order.orderNumber,
          amount: order.totalAmount,
          currency: 'INR',
          signature,
        },
  });
});

apiRouter.post('/payments/verify', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    orderId: z.string().min(1),
    signature: z.string().min(10),
    paymentRef: z.string().min(4).max(80).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payment verification payload.' });
    return;
  }
  const db = loadDb();
  const order = db.orders.find((o) => o.id === parsed.data.orderId);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (!verifyPaymentSignature(order.id, order.totalAmount, order.paymentMethod, parsed.data.signature)) {
    res.status(400).json({ error: 'Payment signature verification failed.' });
    return;
  }
  if (order.paymentStatus === 'paid') {
    res.json({ order: { ...order, paymentSignature: undefined }, verified: true });
    return;
  }

  const now = new Date().toISOString();
  order.paymentStatus = 'paid';
  order.paymentRef = parsed.data.paymentRef || `PAY-${Date.now().toString(36).toUpperCase()}`;
  order.orderStatus = 'Payment Confirmed';
  order.timeline.push({
    status: 'Payment Confirmed',
    note: `Verified payment reference ${order.paymentRef} via ${order.paymentMethod.toUpperCase()}.`,
    timestamp: now,
  });
  order.updatedAt = now;

  for (const item of order.items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (product) {
      product.stock = Math.max(0, product.stock - item.quantity);
      product.soldCount += item.quantity;
    }
  }
  if (order.couponCode) {
    const cp = db.coupons.find((c) => c.code === order.couponCode);
    if (cp) cp.usageCount += 1;
  }
  if (order.userId) {
    const owner = db.users.find((u) => u.id === order.userId);
    if (owner) {
      owner.loyaltyPoints = Math.max(0, owner.loyaltyPoints - order.loyaltyPointsUsed + order.loyaltyPointsEarned);
    }
    db.carts[order.userId] = [];
    db.notifications.unshift({
      id: generateId('nt'),
      userId: order.userId,
      title: `Payment Verified — ${order.orderNumber}`,
      message: `Your lenses have entered optical processing. +${order.loyaltyPointsEarned} loyalty points credited.`,
      read: false,
      createdAt: now,
    });
  }

  await saveDb();
  res.json({ order: { ...order, paymentSignature: undefined }, verified: true });
});

apiRouter.get('/orders/mine', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const mine = db.orders
    .filter((o) => o.userId === req.authUser!.id || o.customerEmail.toLowerCase() === req.authUser!.email.toLowerCase())
    .map((o) => ({ ...o, paymentSignature: undefined }));
  res.json({ orders: mine });
});

apiRouter.get('/orders/:id', optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const order = db.orders.find((o) => o.id === req.params.id || o.orderNumber === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const isStaff = req.authUser && (req.authUser.role === 'admin' || req.authUser.role === 'manager');
  const isOwner = req.authUser && order.userId === req.authUser.id;
  if (order.userId && !isStaff && !isOwner) {
    res.status(403).json({ error: 'You are not authorized to view this order.' });
    return;
  }
  res.json({ order: { ...order, paymentSignature: undefined } });
});

apiRouter.post('/orders/:id/cancel', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const order = db.orders.find((o) => o.id === req.params.id && o.userId === req.authUser!.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (!['Order Placed', 'Payment Confirmed', 'Processing'].includes(order.orderStatus)) {
    res.status(400).json({ error: 'This order is already in lens customization or transit and cannot be cancelled.' });
    return;
  }
  const now = new Date().toISOString();
  order.orderStatus = 'Cancelled';
  if (order.paymentStatus === 'paid') order.paymentStatus = 'refunded';
  order.timeline.push({
    status: 'Cancelled',
    note: 'Cancelled by customer. Refund initiated to original payment method.',
    timestamp: now,
  });
  order.updatedAt = now;
  for (const item of order.items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (product) product.stock += item.quantity;
  }
  await saveDb();
  res.json({ order: { ...order, paymentSignature: undefined } });
});

apiRouter.post('/orders/:id/return', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const reason = String(req.body?.reason || '').trim().slice(0, 300);
  const db = loadDb();
  const order = db.orders.find((o) => o.id === req.params.id && o.userId === req.authUser!.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.orderStatus !== 'Delivered') {
    res.status(400).json({ error: 'Returns can only be requested after delivery.' });
    return;
  }
  order.orderStatus = 'Returned';
  order.returnReason = reason || 'Fit / style preference exchange';
  order.timeline.push({
    status: 'Returned',
    note: `Return requested: ${order.returnReason}`,
    timestamp: new Date().toISOString(),
  });
  order.updatedAt = new Date().toISOString();
  await saveDb();
  res.json({ order: { ...order, paymentSignature: undefined } });
});

// ---------- Reviews ----------
apiRouter.post('/products/:id/reviews', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    rating: z.number().int().min(1).max(5),
    title: z.string().trim().min(2).max(100),
    comment: z.string().trim().min(10).max(800),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review.' });
    return;
  }
  const db = loadDb();
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const verifiedPurchase = db.orders.some(
    (o) =>
      o.userId === req.authUser!.id &&
      o.orderStatus !== 'Cancelled' &&
      o.items.some((i) => i.productId === product.id)
  );
  const review: Review = {
    id: generateId('rv'),
    productId: product.id,
    userId: req.authUser!.id,
    userName: req.authUser!.name,
    rating: parsed.data.rating,
    title: parsed.data.title,
    comment: parsed.data.comment,
    verifiedPurchase,
    helpfulCount: 0,
    helpfulBy: [],
    status: 'approved',
    createdAt: new Date().toISOString(),
  };
  db.reviews.unshift(review);
  const allApproved = db.reviews.filter((r) => r.productId === product.id && r.status === 'approved');
  product.reviewCount = allApproved.length;
  product.rating = Number(
    (allApproved.reduce((s, r) => s + r.rating, 0) / Math.max(1, allApproved.length)).toFixed(1)
  );
  await saveDb();
  res.status(201).json({ review, rating: product.rating, reviewCount: product.reviewCount });
});

apiRouter.post('/reviews/:id/helpful', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const review = db.reviews.find((r) => r.id === req.params.id);
  if (!review) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  if (!review.helpfulBy.includes(req.authUser!.id)) {
    review.helpfulBy.push(req.authUser!.id);
    review.helpfulCount += 1;
    await saveDb();
  }
  res.json({ helpfulCount: review.helpfulCount });
});

// ---------- Gemini AI Features ----------
apiRouter.post('/ai/stylist', async (req: Request, res: Response) => {
  const schema = z.object({
    messages: z
      .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().min(1).max(1200) }))
      .min(1)
      .max(20),
    preferences: z.record(z.string(), z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid message for the eyewear stylist.' });
    return;
  }
  try {
    const db = loadDb();
    const result = await runAiEyewearStylist(parsed.data.messages, db.products, parsed.data.preferences);
    const enriched = result.recommendations
      .map((rec) => {
        const product = db.products.find((p) => p.id === rec.productId);
        return product ? { ...rec, product } : null;
      })
      .filter(Boolean);
    res.json({
      reply: result.reply,
      recommendations: enriched,
      followUpQuestions: result.followUpQuestions,
    });
  } catch (err: any) {
    const message = err?.message || 'AI Eyewear Stylist is temporarily unavailable.';
    res.status(500).json({ error: message });
  }
});

apiRouter.post('/ai/face-analysis', async (req: Request, res: Response) => {
  const schema = z.object({
    imageDataUrl: z.string().min(50).max(8_000_000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a clear portrait photograph.' });
    return;
  }
  const match = parsed.data.imageDataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/);
  if (!match) {
    res.status(400).json({ error: 'Image must be JPEG, PNG, or WebP format.' });
    return;
  }
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const base64Data = match[2];

  try {
    const db = loadDb();
    const result = await runFaceShapeAnalysis(base64Data, mimeType, db.products);
    const products = result.recommendedProductIds
      .map((id) => db.products.find((p) => p.id === id))
      .filter(Boolean);
    res.json({ ...result, recommendedProducts: products });
  } catch (err: any) {
    const message = err?.message || 'Face shape analysis failed. Please retry with a clearer photo.';
    res.status(500).json({ error: message });
  }
});

// ---------- Services: Stores, Appointments, Support, Newsletter, Gift Cards ----------
apiRouter.get('/stores', (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const db = loadDb();
  const stores = q
    ? db.stores.filter(
        (s) =>
          s.city.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.pincode.includes(q) ||
          s.state.toLowerCase().includes(q)
      )
    : db.stores;
  res.json({ stores });
});

apiRouter.get('/appointments/mine', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const mine = db.appointments.filter(
    (a) => a.userId === req.authUser!.id || a.customerEmail.toLowerCase() === req.authUser!.email.toLowerCase()
  );
  res.json({ appointments: mine });
});

apiRouter.post('/appointments', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    storeId: z.string().min(1),
    customerName: z.string().trim().min(2).max(80),
    customerEmail: z.string().trim().email(),
    customerPhone: z.string().trim().min(7).max(20),
    date: z.string().min(8),
    timeSlot: z.string().min(3),
    service: z.enum(['Comprehensive Eye Test', 'Contact Lens Fitting', 'Frame Styling Consultation']),
    notes: z.string().trim().max(300).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid appointment request.' });
    return;
  }
  const db = loadDb();
  const store = db.stores.find((s) => s.id === parsed.data.storeId);
  if (!store) {
    res.status(404).json({ error: 'Selected store not found.' });
    return;
  }
  const appt = {
    id: generateId('apt'),
    userId: req.authUser?.id || null,
    storeId: store.id,
    storeName: store.name,
    customerName: parsed.data.customerName,
    customerEmail: parsed.data.customerEmail,
    customerPhone: parsed.data.customerPhone,
    date: parsed.data.date,
    timeSlot: parsed.data.timeSlot,
    service: parsed.data.service,
    status: 'Scheduled' as const,
    notes: parsed.data.notes,
    createdAt: new Date().toISOString(),
  };
  db.appointments.unshift(appt);
  await saveDb();
  res.status(201).json({ appointment: appt });
});

apiRouter.post('/support', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email(),
    subject: z.string().trim().min(3).max(120),
    message: z.string().trim().min(10).max(1500),
    category: z.enum(['Order', 'Prescription', 'Warranty', 'Virtual Try-On', 'General']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please complete all support fields.' });
    return;
  }
  const db = loadDb();
  const now = new Date().toISOString();
  const ticket = {
    id: generateId('tkt'),
    userId: req.authUser?.id || null,
    ...parsed.data,
    status: 'Open' as const,
    createdAt: now,
    updatedAt: now,
  };
  db.supportTickets.unshift(ticket);
  await saveDb();
  res.status(201).json({ ticket });
});

apiRouter.post('/newsletter', async (req: Request, res: Response) => {
  const schema = z.object({ email: z.string().trim().email() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  const db = loadDb();
  const email = parsed.data.email.toLowerCase();
  if (!db.newsletter.some((n) => n.email === email)) {
    db.newsletter.push({ email, subscribedAt: new Date().toISOString() });
    await saveDb();
  }
  res.status(201).json({ message: 'Thank you for subscribing to Royal Optical dispatches.' });
});

apiRouter.post('/giftcards', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    amount: z.number().int().min(500).max(50000),
    recipientName: z.string().trim().min(2).max(80),
    recipientEmail: z.string().trim().email(),
    senderName: z.string().trim().min(2).max(80),
    message: z.string().trim().max(240).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid gift card details.' });
    return;
  }
  const db = loadDb();
  const code = `ROYAL-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${parsed.data.amount}`;
  const card = {
    id: generateId('gc'),
    code,
    amount: parsed.data.amount,
    balance: parsed.data.amount,
    recipientName: parsed.data.recipientName,
    recipientEmail: parsed.data.recipientEmail,
    senderName: parsed.data.senderName,
    message: parsed.data.message,
    createdAt: new Date().toISOString(),
  };
  db.giftCards.unshift(card);
  await saveDb();
  res.status(201).json({ giftCard: card });
});

apiRouter.get('/giftcards/:code', (req: Request, res: Response) => {
  const db = loadDb();
  const card = db.giftCards.find((g) => g.code.toUpperCase() === req.params.code.toUpperCase());
  if (!card) {
    res.status(404).json({ error: 'Gift card code not found.' });
    return;
  }
  res.json({ code: card.code, amount: card.amount, balance: card.balance });
});

// ---------- Admin & Manager RBAC Dashboard ----------
apiRouter.get('/admin/overview', requirePermission('viewAnalytics'), (_req: Request, res: Response) => {
  const db = loadDb();
  const activeOrders = db.orders.filter((o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Refunded');
  const totalRevenue = activeOrders.reduce((s, o) => s + o.totalAmount, 0);
  const totalOrders = db.orders.length;
  const pendingOrders = db.orders.filter((o) =>
    ['Order Placed', 'Payment Confirmed', 'Processing', 'Lens Customization', 'Quality Check'].includes(
      o.orderStatus
    )
  ).length;
  const completedOrders = db.orders.filter((o) => o.orderStatus === 'Delivered').length;
  const cancelledOrders = db.orders.filter((o) => o.orderStatus === 'Cancelled').length;
  const totalCustomers = db.users.filter((u) => u.role === 'customer').length;
  const totalProducts = db.products.length;
  const lowStockProducts = db.products.filter((p) => p.stock <= 15);

  const categoryMap = new Map<string, { category: string; sales: number; stock: number; count: number }>();
  for (const p of db.products) {
    const existing = categoryMap.get(p.category) || { category: p.category, sales: 0, stock: 0, count: 0 };
    existing.sales += p.soldCount;
    existing.stock += p.stock;
    existing.count += 1;
    categoryMap.set(p.category, existing);
  }

  const revenueSeries = [
    { month: 'Jul', revenue: 184000, orders: 46 },
    { month: 'Aug', revenue: 218000, orders: 54 },
    { month: 'Sep', revenue: 245000, orders: 61 },
    { month: 'Oct', revenue: 312000, orders: 79 },
    { month: 'Nov', revenue: 368000, orders: 92 },
    { month: 'Dec', revenue: 412000 + totalRevenue, orders: 104 + totalOrders },
  ];

  const topProducts = [...db.products]
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, 6)
    .map((p) => ({ name: p.name.split(' ').slice(0, 2).join(' '), sold: p.soldCount, stock: p.stock }));

  res.json({
    stats: {
      totalRevenue,
      totalOrders,
      totalCustomers,
      totalProducts,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      lowStockCount: lowStockProducts.length,
    },
    revenueSeries,
    categoryPerformance: Array.from(categoryMap.values()),
    topProducts,
    lowStockProducts,
  });
});

const productInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  brand: z.string().trim().min(2).max(80),
  category: z.enum(['eyeglasses', 'sunglasses', 'computer-glasses', 'contact-lenses', 'kids-eyewear', 'accessories']),
  subCategory: z.string().trim().min(1).max(60).default('Rectangle'),
  gender: z.enum(['Men', 'Women', 'Unisex', 'Kids']).default('Unisex'),
  description: z.string().trim().min(10).max(1000),
  price: z.number().min(100).max(200000),
  originalPrice: z.number().min(100).max(200000),
  stock: z.number().int().min(0).max(10000),
  sku: z.string().trim().min(2).max(40).optional(),
  frameShape: z.enum(['Rectangle', 'Round', 'Square', 'Cat Eye', 'Aviator', 'Wayfarer', 'Rimless', 'Half Rim', 'Geometric', 'N/A']).default('Rectangle'),
  frameMaterial: z.string().trim().min(2).max(60).default('Acetate'),
  rimType: z.enum(['Full Rim', 'Half Rim', 'Rimless', 'Contact Lens', 'Accessory']).default('Full Rim'),
  size: z.enum(['Small', 'Medium', 'Large', 'Wide', 'Universal']).default('Medium'),
  frameWidthMm: z.number().min(0).max(220).default(140),
  lensWidthMm: z.number().min(0).max(100).default(52),
  bridgeWidthMm: z.number().min(0).max(40).default(18),
  templeLengthMm: z.number().min(0).max(180).default(145),
  weightGrams: z.number().min(1).max(500).default(18),
  primaryImage: z.string().min(1).default('/src/assets/images/product_acetate_black_1798710653625.jpg'),
  colors: z.array(z.object({ name: z.string(), hex: z.string(), stock: z.number().int().min(0) })).min(1).optional(),
  suitableFaceShapes: z.array(z.enum(['Round', 'Oval', 'Square', 'Heart', 'Diamond', 'Oblong'])).optional(),
});

apiRouter.post('/admin/products', requirePermission('manageProducts'), async (req: AuthenticatedRequest, res: Response) => {
  const parsed = productInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product fields.' });
    return;
  }
  const db = loadDb();
  const data = parsed.data;
  const discountPercent =
    data.originalPrice > data.price
      ? Math.round(((data.originalPrice - data.price) / data.originalPrice) * 100)
      : 0;
  const now = new Date().toISOString();
  const product: Product = {
    id: generateId('ro'),
    slug: data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    name: data.name,
    brand: data.brand,
    category: data.category,
    subCategory: data.subCategory,
    gender: data.gender,
    description: data.description,
    price: data.price,
    originalPrice: Math.max(data.price, data.originalPrice),
    discountPercent,
    rating: 5.0,
    reviewCount: 0,
    soldCount: 0,
    stock: data.stock,
    sku: data.sku || `RO-${Date.now().toString().slice(-5)}`,
    frameShape: data.frameShape,
    frameMaterial: data.frameMaterial,
    rimType: data.rimType,
    size: data.size,
    frameWidthMm: data.frameWidthMm,
    lensWidthMm: data.lensWidthMm,
    bridgeWidthMm: data.bridgeWidthMm,
    templeLengthMm: data.templeLengthMm,
    weightGrams: data.weightGrams,
    suitableFaceShapes: data.suitableFaceShapes || ['Oval', 'Round', 'Square'],
    lensCompatibility: ['Single Vision', 'Blue Light Protection', 'Anti-Glare', 'Photochromic'],
    colors: data.colors || [{ name: 'Obsidian Black', hex: '#1C1C1E', stock: data.stock }],
    images: [data.primaryImage],
    primaryImage: data.primaryImage,
    collections: ['New Arrivals'],
    featured: false,
    isNewArrival: true,
    isBestSeller: false,
    tryOnSupported: data.category !== 'contact-lenses' && data.category !== 'accessories',
    warrantyMonths: 24,
    createdAt: now,
    updatedAt: now,
  };
  db.products.unshift(product);
  const actor = req.authUser!;
  recordActivity({
    userId: actor.id,
    userName: actor.name,
    userEmail: actor.email,
    role: actor.role,
    action: 'PRODUCT_CREATED',
    category: 'products',
    details: `Added product "${product.name}" (₹${product.price.toLocaleString('en-IN')}, stock: ${product.stock}).`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.status(201).json({ product });
});

apiRouter.put('/admin/products/:id', requirePermission('manageProducts'), async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const parsed = productInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update.' });
    return;
  }
  Object.assign(product, parsed.data, { updatedAt: new Date().toISOString() });
  if (product.originalPrice > product.price) {
    product.discountPercent = Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
  }
  const actor = req.authUser!;
  recordActivity({
    userId: actor.id,
    userName: actor.name,
    userEmail: actor.email,
    role: actor.role,
    action: 'PRODUCT_UPDATED',
    category: 'products',
    details: `Updated product "${product.name}" (${Object.keys(parsed.data).join(', ')}).`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.json({ product });
});

apiRouter.patch('/admin/products/:id/stock', requirePermission('manageInventory'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({ stock: z.number().int().min(0).max(10000) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Stock must be a whole number between 0 and 10,000.' });
    return;
  }
  const db = loadDb();
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const prevStock = product.stock;
  product.stock = parsed.data.stock;
  product.updatedAt = new Date().toISOString();
  const actor = req.authUser!;
  recordActivity({
    userId: actor.id,
    userName: actor.name,
    userEmail: actor.email,
    role: actor.role,
    action: 'INVENTORY_UPDATED',
    category: 'inventory',
    details: `Adjusted stock for "${product.name}" from ${prevStock} to ${product.stock}.`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.json({ product });
});

apiRouter.delete('/admin/products/:id', requirePermission('manageProducts'), async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const idx = db.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const [removed] = db.products.splice(idx, 1);
  const actor = req.authUser!;
  recordActivity({
    userId: actor.id,
    userName: actor.name,
    userEmail: actor.email,
    role: actor.role,
    action: 'PRODUCT_DELETED',
    category: 'products',
    details: `Removed product "${removed.name}" (${removed.sku}).`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.json({ ok: true });
});

apiRouter.get('/admin/orders', requirePermission('manageOrders'), (_req: Request, res: Response) => {
  const db = loadDb();
  res.json({ orders: db.orders.map((o) => ({ ...o, paymentSignature: undefined })) });
});

apiRouter.patch('/admin/orders/:id/status', requirePermission('manageOrders'), async (req: AuthenticatedRequest, res: Response) => {
  const status = req.body?.status as OrderStatus;
  const note = String(req.body?.note || '').trim().slice(0, 240);
  if (!ALLOWED_ORDER_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }
  const db = loadDb();
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const prevStatus = order.orderStatus;
  const now = new Date().toISOString();
  order.orderStatus = status;
  if (status === 'Refunded') order.paymentStatus = 'refunded';
  if (status === 'Payment Confirmed' || status === 'Delivered') order.paymentStatus = 'paid';
  order.timeline.push({ status, note: note || `Order status updated to ${status}.`, timestamp: now });
  order.updatedAt = now;
  if (order.userId) {
    db.notifications.unshift({
      id: generateId('nt'),
      userId: order.userId,
      title: `Order ${order.orderNumber}: ${status}`,
      message: note || `Your order status has progressed to ${status}.`,
      read: false,
      createdAt: now,
    });
  }
  const actor = req.authUser!;
  recordActivity({
    userId: actor.id,
    userName: actor.name,
    userEmail: actor.email,
    role: actor.role,
    action: 'ORDER_STATUS_UPDATED',
    category: 'orders',
    details: `Order ${order.orderNumber} moved from "${prevStatus}" to "${status}".`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.json({ order: { ...order, paymentSignature: undefined } });
});

apiRouter.get('/admin/customers', requirePermission('viewCustomers'), (_req: Request, res: Response) => {
  const db = loadDb();
  res.json({
    users: db.users.map((u) => ({
      ...sanitizeUser(u),
      orderCount: db.orders.filter((o) => o.userId === u.id).length,
      totalSpent: db.orders
        .filter((o) => o.userId === u.id && o.orderStatus !== 'Cancelled')
        .reduce((s, o) => s + o.totalAmount, 0),
    })),
  });
});

apiRouter.post('/admin/managers', requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email(),
    password: z.string().min(8).max(128),
    permissions: z.object({
      manageProducts: z.boolean(),
      manageOrders: z.boolean(),
      manageInventory: z.boolean(),
      viewCustomers: z.boolean(),
      manageSupport: z.boolean(),
      viewAnalytics: z.boolean(),
    }),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid manager details.' });
    return;
  }
  const db = loadDb();
  const email = parsed.data.email.toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'Email already exists.' });
    return;
  }
  const now = new Date().toISOString();
  const manager: User = {
    id: generateId('mgr'),
    name: parsed.data.name,
    email,
    passwordHash: await hashPassword(parsed.data.password),
    role: 'manager',
    emailVerified: true,
    addresses: [],
    loyaltyPoints: 0,
    referralCode: `RO-MGR-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
    permissions: parsed.data.permissions,
    savedTryOns: [],
    recentlyViewed: [],
    wishlist: [],
    active: true,
    createdAt: now,
    updatedAt: now,
  };
  db.users.push(manager);
  const enabledPerms = Object.entries(parsed.data.permissions)
    .filter(([, val]) => val)
    .map(([key]) => key)
    .join(', ');
  const actor = req.authUser!;
  recordActivity({
    userId: actor.id,
    userName: actor.name,
    userEmail: actor.email,
    role: actor.role,
    action: 'MANAGER_CREATED',
    category: 'permissions',
    details: `Created manager "${manager.name}" (${manager.email}) with permissions: ${enabledPerms || 'none'}.`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.status(201).json({ user: sanitizeUser(manager) });
});

apiRouter.patch('/admin/users/:id/permissions', requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const actor = req.authUser!;
  if (typeof req.body?.active === 'boolean' && user.id === actor.id && !req.body.active) {
    res.status(400).json({ error: 'You cannot suspend your own active admin account.' });
    return;
  }

  const changes: string[] = [];
  if (req.body?.permissions) {
    const prevPerms = user.permissions || {
      manageProducts: false,
      manageOrders: false,
      manageInventory: false,
      viewCustomers: false,
      manageSupport: false,
      viewAnalytics: false,
    };
    user.permissions = {
      manageProducts: Boolean(req.body.permissions.manageProducts),
      manageOrders: Boolean(req.body.permissions.manageOrders),
      manageInventory: Boolean(req.body.permissions.manageInventory),
      viewCustomers: Boolean(req.body.permissions.viewCustomers),
      manageSupport: Boolean(req.body.permissions.manageSupport),
      viewAnalytics: Boolean(req.body.permissions.viewAnalytics),
    };
    const permDiffs = (Object.keys(user.permissions) as Array<keyof typeof user.permissions>)
      .filter((k) => prevPerms[k] !== user.permissions![k])
      .map((k) => `${k}: ${user.permissions![k] ? 'ON' : 'OFF'}`);
    if (permDiffs.length > 0) {
      changes.push(`permissions (${permDiffs.join(', ')})`);
    }
  }
  const statusChanged = typeof req.body?.active === 'boolean' && user.active !== req.body.active;
  if (typeof req.body?.active === 'boolean') {
    user.active = req.body.active;
    if (statusChanged) {
      changes.push(`status: ${user.active ? 'Active' : 'Suspended'}`);
    }
  }
  user.updatedAt = new Date().toISOString();
  recordActivity({
    userId: actor.id,
    userName: actor.name,
    userEmail: actor.email,
    role: actor.role,
    action: statusChanged && changes.length === 1 ? 'MANAGER_STATUS_CHANGED' : 'MANAGER_PERMISSIONS_UPDATED',
    category: 'permissions',
    details: `Updated ${user.name} (${user.email}): ${changes.join('; ') || 'saved settings'}.`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.json({ user: sanitizeUser(user) });
});

apiRouter.get('/admin/activity', requireRole('admin'), (req: Request, res: Response) => {
  const db = loadDb();
  const userIdFilter = String(req.query.userId || '').trim();
  const categoryFilter = String(req.query.category || '').trim();
  const roleFilter = String(req.query.role || '').trim();

  const logs = db.activityLogs.filter((l) => {
    if (userIdFilter && l.userId !== userIdFilter) return false;
    if (categoryFilter && categoryFilter !== 'all' && l.category !== categoryFilter) return false;
    if (roleFilter && roleFilter !== 'all' && l.role !== roleFilter) return false;
    return true;
  });

  const sessions = db.authSessions.filter((s) => {
    if (userIdFilter && s.userId !== userIdFilter) return false;
    if (roleFilter && roleFilter !== 'all' && s.role !== roleFilter) return false;
    return true;
  });

  const managers = db.users
    .filter((u) => u.role === 'manager')
    .map((u) => ({
      ...sanitizeUser(u),
      lastSession: db.authSessions.find((s) => s.userId === u.id) || null,
      activityCount: db.activityLogs.filter((l) => l.userId === u.id).length,
    }));

  res.json({ logs, sessions, managers });
});

apiRouter.get('/admin/coupons', requireRole('admin', 'manager'), (_req: Request, res: Response) => {
  const db = loadDb();
  res.json({ coupons: db.coupons });
});

apiRouter.post('/admin/coupons', requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
  const schema = z.object({
    code: z.string().trim().min(3).max(24),
    title: z.string().trim().min(2).max(80),
    description: z.string().trim().max(200).default(''),
    type: z.enum(['percent', 'flat']),
    value: z.number().min(1).max(10000),
    minOrder: z.number().min(0).default(0),
    maxDiscount: z.number().min(0).optional(),
    expiresAt: z.string().min(8),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid coupon details.' });
    return;
  }
  const db = loadDb();
  const code = parsed.data.code.toUpperCase();
  if (db.coupons.some((c) => c.code === code)) {
    res.status(409).json({ error: 'Coupon code already exists.' });
    return;
  }
  const coupon = {
    id: generateId('cp'),
    ...parsed.data,
    code,
    active: true,
    usageCount: 0,
  };
  db.coupons.unshift(coupon);
  const actor = req.authUser!;
  recordActivity({
    userId: actor.id,
    userName: actor.name,
    userEmail: actor.email,
    role: actor.role,
    action: 'COUPON_CREATED',
    category: 'coupons',
    details: `Created coupon ${coupon.code} (${coupon.type === 'percent' ? `${coupon.value}%` : `₹${coupon.value}`}).`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.status(201).json({ coupon });
});

apiRouter.patch('/admin/coupons/:id', requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const coupon = db.coupons.find((c) => c.id === req.params.id);
  if (!coupon) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  if (typeof req.body?.active === 'boolean') coupon.active = req.body.active;
  const actor = req.authUser!;
  recordActivity({
    userId: actor.id,
    userName: actor.name,
    userEmail: actor.email,
    role: actor.role,
    action: 'COUPON_TOGGLED',
    category: 'coupons',
    details: `Set coupon ${coupon.code} to ${coupon.active ? 'Active' : 'Paused'}.`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.json({ coupon });
});

apiRouter.get('/admin/reviews', requireRole('admin', 'manager'), (_req: Request, res: Response) => {
  const db = loadDb();
  res.json({ reviews: db.reviews });
});

apiRouter.patch('/admin/reviews/:id', requireRole('admin', 'manager'), async (req: AuthenticatedRequest, res: Response) => {
  const status = req.body?.status;
  if (!['approved', 'pending', 'rejected'].includes(status)) {
    res.status(400).json({ error: 'Invalid review status.' });
    return;
  }
  const db = loadDb();
  const review = db.reviews.find((r) => r.id === req.params.id);
  if (!review) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  review.status = status;
  const actor = req.authUser!;
  recordActivity({
    userId: actor.id,
    userName: actor.name,
    userEmail: actor.email,
    role: actor.role,
    action: 'REVIEW_MODERATED',
    category: 'reviews',
    details: `Marked review "${review.title}" by ${review.userName} as ${status}.`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.json({ review });
});

apiRouter.get('/admin/support', requirePermission('manageSupport'), (_req: Request, res: Response) => {
  const db = loadDb();
  res.json({ tickets: db.supportTickets, appointments: db.appointments, newsletter: db.newsletter });
});

apiRouter.patch('/admin/support/:id', requirePermission('manageSupport'), async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const ticket = db.supportTickets.find((t) => t.id === req.params.id);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  if (['Open', 'In Progress', 'Resolved'].includes(req.body?.status)) {
    ticket.status = req.body.status;
  }
  if (typeof req.body?.adminReply === 'string') {
    ticket.adminReply = req.body.adminReply.trim().slice(0, 1000);
  }
  ticket.updatedAt = new Date().toISOString();
  const actor = req.authUser!;
  recordActivity({
    userId: actor.id,
    userName: actor.name,
    userEmail: actor.email,
    role: actor.role,
    action: 'SUPPORT_UPDATED',
    category: 'support',
    details: `Updated ticket "${ticket.subject}" (${ticket.status}).`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.json({ ticket });
});

apiRouter.patch('/admin/appointments/:id', requirePermission('manageSupport'), async (req: AuthenticatedRequest, res: Response) => {
  const db = loadDb();
  const appt = db.appointments.find((a) => a.id === req.params.id);
  if (!appt) {
    res.status(404).json({ error: 'Appointment not found.' });
    return;
  }
  if (['Scheduled', 'Completed', 'Cancelled'].includes(req.body?.status)) {
    appt.status = req.body.status;
  }
  const actor = req.authUser!;
  recordActivity({
    userId: actor.id,
    userName: actor.name,
    userEmail: actor.email,
    role: actor.role,
    action: 'APPOINTMENT_UPDATED',
    category: 'support',
    details: `Marked appointment for ${appt.customerName} (${appt.date}) as ${appt.status}.`,
    ip: getClientIp(req),
  });
  await saveDb();
  res.json({ appointment: appt });
});

// Secure fallback check
apiRouter.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

export const unusedCheck = hasAdminConfigured;
