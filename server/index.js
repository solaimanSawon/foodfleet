'use strict';
const fs = require('fs');
const path = require('path');
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'foodfleet-demo-secret';
const DATA_FILE = process.env.DATA_FILE || (process.env.VERCEL ? '/tmp/data.json' : path.join(__dirname, 'data.json'));

// ------------------------------------------------------------- seed data
// [name, price, category, description, popular]
const MENUS = {
  biryani: [
    ['কাচ্চি বিরিয়ানি (বাসমতী)', 420, 'Biryani', 'Mutton kacchi with aloo, borhani-ready', 1],
    ['চিকেন বিরিয়ানি', 280, 'Biryani', 'Dhaka-style chicken biryani with egg', 1],
    ['বিফ তেহারি', 320, 'Biryani', 'Old Dhaka beef tehari, mustard oil', 0],
    ['মোরগ পোলাও', 300, 'Biryani', 'Chicken roast with fragrant polao', 0],
    ['বোরহানি', 80, 'Drinks', 'Spiced yogurt drink, 250ml', 1],
    ['জর্দা', 120, 'Dessert', 'Sweet saffron rice with mawa', 0],
    ['ফিরনি', 100, 'Dessert', 'Clay-cup firni', 0],
    ['সালাদ ও রায়তা', 60, 'Sides', 'Fresh salad with raita', 0],
  ],
  burger: [
    ['স্ম্যাশ বার্গার', 350, 'Burgers', 'Double smashed beef, cheddar, house sauce', 1],
    ['চিকেন ক্রিস্পি বার্গার', 290, 'Burgers', 'Crispy thigh, honey mustard', 1],
    ['বারবিকিউ বার্গার', 390, 'Burgers', 'Smoky BBQ beef with onion rings', 0],
    ['মাশরুম সুইস বার্গার', 370, 'Burgers', 'Sauteed mushroom, swiss cheese', 0],
    ['ফ্রেঞ্চ ফ্রাই', 150, 'Sides', 'Crispy fries with seasoning', 1],
    ['চিকেন উইংস (৬ পিস)', 320, 'Sides', 'Buffalo wings with dip', 0],
    ['মিল্কশেক', 220, 'Drinks', 'Chocolate or vanilla shake', 0],
    ['কোল্ড ড্রিংকস', 60, 'Drinks', 'Chilled soft drink 250ml', 0],
  ],
  pizza: [
    ['মার্গারিটা পিজা', 550, 'Pizza', 'San Marzano tomato, mozzarella, basil', 1],
    ['পেপারনি পিজা', 750, 'Pizza', 'Loaded pepperoni, mozzarella', 1],
    ['বারবিকিউ চিকেন পিজা', 720, 'Pizza', 'BBQ chicken, red onion, coriander', 0],
    ['ভেজি সুপ্রিম পিজা', 650, 'Pizza', 'Capsicum, mushroom, olive, corn', 0],
    ['গার্লিক ব্রেড', 220, 'Sides', 'Buttery garlic breadsticks', 1],
    ['চিজি ওয়েজেস', 280, 'Sides', 'Potato wedges with cheese sauce', 0],
    ['সিজার সালাদ', 320, 'Sides', 'Romaine, parmesan, croutons', 0],
  ],
  chinese: [
    ['চিকেন ফ্রাইড রাইস', 320, 'Rice & Noodles', 'Wok-tossed egg fried rice', 1],
    ['হাক্কা নুডলস', 300, 'Rice & Noodles', 'Street-style chicken hakka noodles', 1],
    ['চিলি চিকেন', 380, 'Mains', 'Dry chili chicken with peppers', 1],
    ['বিফ সিজলিং', 520, 'Mains', 'Sizzling beef with onion and chili', 0],
    ['ভেজিটেবল মাঞ্চুরিয়ান', 300, 'Mains', 'Veg balls in garlic soy sauce', 0],
    ['থাই স্যুপ', 260, 'Soup', 'Hot and sour chicken soup', 0],
    ['মোমো (৮ পিস)', 240, 'Starters', 'Steamed chicken momo with chutney', 1],
    ['স্প্রিং রোল', 200, 'Starters', 'Crispy vegetable spring rolls', 0],
  ],
  cafe: [
    ['ক্যাপুচিনো', 220, 'Coffee', 'Double shot, steamed milk foam', 1],
    ['ক্যাফে লাতে', 240, 'Coffee', 'Smooth espresso with milk', 1],
    ['আইসড আমেরিকানো', 200, 'Coffee', 'Bold and refreshing over ice', 0],
    ['ক্রোয়াসাঁ', 180, 'Bakery', 'Buttery flaky croissant', 1],
    ['চিকেন স্যান্ডউইচ', 280, 'Bakery', 'Grilled chicken club sandwich', 0],
    ['ব্লুবেরি মাফিন', 160, 'Bakery', 'Fresh-baked blueberry muffin', 0],
    ['চিজকেক স্লাইস', 320, 'Dessert', 'Baked New York cheesecake', 1],
  ],
  dessert: [
    ['রসমালাই (৫০০ গ্রাম)', 450, 'Sweets', 'Soft rasmalai in saffron milk', 1],
    ['মিষ্টি দই', 200, 'Sweets', 'Bogura-style sweet curd, clay pot', 1],
    ['গুলাব জামুন (৬ পিস)', 240, 'Sweets', 'Warm gulab jamun with syrup', 0],
    ['চমচম (৬ পিস)', 260, 'Sweets', 'Porabari chamcham', 0],
    ['কুলফি মালাই', 150, 'Ice Cream', 'Traditional malai kulfi', 1],
    ['চকলেট ব্রাউনি', 180, 'Bakery', 'Fudgy brownie square', 0],
    ['তিরামিসু কাপ', 350, 'Dessert', 'Coffee-soaked tiramisu cup', 1],
  ],
  kebab: [
    ['শিক কাবাব (৪ পিস)', 380, 'Kebab', 'Charcoal beef sheekh kebab', 1],
    ['চিকেন টিক্কা', 340, 'Kebab', 'Smoky chicken tikka pieces', 1],
    ['বটি কাবাব', 420, 'Kebab', 'Tender beef boti kebab', 0],
    ['নান রুটি', 50, 'Bread', 'Tandoor butter naan', 1],
    ['লুচি (৪ পিস)', 80, 'Bread', 'Puffed luchi', 0],
    ['হালিম', 250, 'Mains', 'Slow-cooked beef haleem', 1],
    ['নেহারি', 350, 'Mains', 'Beef nehari with ginger and chili', 0],
  ],
  seafood: [
    ['গ্রিলড রূপচাঁদা', 650, 'Seafood', 'Whole grilled pomfret, lemon butter', 1],
    ['চিংড়ি মালাইকারি', 580, 'Seafood', 'Prawn in coconut malai curry', 1],
    ['ফিশ অ্যান্ড চিপস', 450, 'Seafood', 'Battered fish with fries and tartar', 0],
    ['স্কুইড ফ্রাই', 420, 'Starters', 'Crispy calamari rings', 1],
    ['ক্র্যাব মাসালা', 720, 'Seafood', 'Spicy crab masala', 0],
    ['সি-ফুড ফ্রাইড রাইস', 420, 'Rice', 'Prawn and squid fried rice', 0],
    ['লেমন সোডা', 90, 'Drinks', 'Fresh lemon soda', 0],
  ],
};

const RESTAURANTS = [
  ['r1', 'হাজী বিরিয়ানি হাউস', 'Biryani', 'biryani', 4.8, '25-35', 40, 'Dhanmondi', 'WELCOME20'],
  ['r2', 'বার্গার বার্ন', 'Burgers', 'burger', 4.6, '20-30', 50, 'Banani', ''],
  ['r3', 'পিজা পয়েন্ট', 'Pizza', 'pizza', 4.7, '30-40', 60, 'Uttara', 'FREEDEL'],
  ['r4', 'ড্রাগন চাইনিজ', 'Chinese', 'chinese', 4.5, '25-35', 45, 'Mirpur', ''],
  ['r5', 'ক্যাফে আড্ডা', 'Cafe', 'cafe', 4.9, '15-25', 35, 'Gulshan', ''],
  ['r6', 'মিষ্টি মুখ', 'Dessert', 'dessert', 4.8, '20-30', 40, 'Mohammadpur', 'WELCOME20'],
  ['r7', 'কাবাব ঘর', 'Kebab', 'kebab', 4.7, '25-40', 50, 'Old Dhaka', ''],
  ['r8', 'সি-ফুড বে', 'Seafood', 'seafood', 4.6, '35-45', 70, 'Bashundhara', 'FREEDEL'],
].map(([id, name, cuisine, menuKey, rating, time, fee, area, offer]) => ({
  id, name, cuisine, rating, deliveryTime: time, deliveryFee: fee, area, offer,
  cover: `https://picsum.photos/seed/foodfleet-${id}/900/520`,
  menu: MENUS[menuKey].map(([itemName, price, category, description, popular], i) => ({
    id: `${id}-m${i + 1}`, name: itemName, price, category, description,
    popular: Boolean(popular),
    image: `https://picsum.photos/seed/foodfleet-${id}-${i + 1}/420/300`,
  })),
}));

function seed() {
  const now = Date.now();
  const pastOrder = (id, restaurantId, items, daysAgo) => {
    const r = RESTAURANTS.find((x) => x.id === restaurantId);
    const lines = items.map(([menuId, qty]) => {
      const m = r.menu.find((x) => x.id === menuId);
      return { id: m.id, name: m.name, price: m.price, qty };
    });
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    return {
      id, userId: 1, restaurantId, restaurantName: r.name, items: lines,
      subtotal, deliveryFee: r.deliveryFee, discount: 0, total: subtotal + r.deliveryFee,
      promo: '', address: 'House 12, Road 5, Dhanmondi, Dhaka', phone: '01700000000',
      payment: 'Cash on Delivery', statusOverride: 'delivered',
      createdAt: new Date(now - daysAgo * 86400000).toISOString(),
    };
  };
  return {
    nextUserId: 3, nextOrderId: 1003,
    users: [
      { id: 1, name: 'Demo Customer', email: 'demo@foodfleet.app', role: 'customer', phone: '01700000000', address: 'House 12, Road 5, Dhanmondi, Dhaka', password_hash: bcrypt.hashSync('Demo@123', 10) },
      { id: 2, name: 'Fleet Admin', email: 'admin@foodfleet.app', role: 'admin', phone: '', address: '', password_hash: bcrypt.hashSync('Admin@123', 10) },
    ],
    orders: [
      pastOrder(1001, 'r1', [['r1-m1', 1], ['r1-m5', 2]], 2),
      pastOrder(1002, 'r2', [['r2-m1', 2], ['r2-m5', 1]], 5),
    ],
  };
}

let db;
try { db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); }
catch { db = seed(); save(); }
function save() {
  try { fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2)); } catch { /* read-only fs: keep in memory */ }
}

// ------------------------------------------------------- order tracking
// Demo-accelerated: a full delivery takes ~100 seconds so tracking is
// visible immediately. Status is derived from elapsed time, which keeps
// it working on serverless where no background timer can run.
const STAGES = ['confirmed', 'preparing', 'picked_up', 'on_the_way', 'delivered'];
const STAGE_AT = [0, 20, 40, 60, 100]; // seconds after ordering
const TOTAL_SECONDS = 100;

function deriveStatus(order, nowMs = Date.now()) {
  if (order.statusOverride === 'cancelled') {
    return { status: 'cancelled', stageIndex: -1, progress: 0, etaSeconds: 0 };
  }
  const elapsed = Math.max(0, (nowMs - new Date(order.createdAt).getTime()) / 1000);
  let idx = 0;
  STAGE_AT.forEach((at, i) => { if (elapsed >= at) idx = i; });
  if (order.statusOverride) {
    idx = Math.max(idx, STAGES.indexOf(order.statusOverride));
  }
  const progress = idx >= STAGES.length - 1 ? 1 : Math.min(0.98, elapsed / TOTAL_SECONDS);
  return {
    status: STAGES[idx],
    stageIndex: idx,
    progress: Number(progress.toFixed(3)),
    etaSeconds: idx >= STAGES.length - 1 ? 0 : Math.max(0, Math.ceil(TOTAL_SECONDS - elapsed)),
    elapsedSeconds: Math.floor(elapsed),
  };
}

function publicOrder(order) {
  return { ...order, ...deriveStatus(order), stages: STAGES };
}

// ------------------------------------------------------------------ http
app.use(express.json());
const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone, address: u.address });
const sign = (u) => jwt.sign({ id: u.id, email: u.email, role: u.role }, JWT_SECRET, { expiresIn: '7d' });

function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { return bad(res, 'Login required', 401); }
}
function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return bad(res, 'Admin access required', 403);
  next();
}

app.get('/health', (req, res) => res.json({ ok: true, service: 'foodfleet' }));

app.post('/api/auth/register', (req, res) => {
  const { name, email, password, phone, address } = req.body || {};
  if (!name || !email || !password) return bad(res, 'Name, email and password are required');
  if (db.users.some((u) => u.email === email.toLowerCase())) return bad(res, 'Email already registered', 409);
  const user = {
    id: db.nextUserId++, name, email: email.toLowerCase(), role: 'customer',
    phone: phone || '', address: address || '', password_hash: bcrypt.hashSync(password, 10),
  };
  db.users.push(user); save();
  res.status(201).json({ token: sign(user), user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = db.users.find((u) => u.email === String(email || '').toLowerCase());
  if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
    return bad(res, 'Invalid email or password', 401);
  }
  res.json({ token: sign(user), user: publicUser(user) });
});

app.get('/api/auth/me', auth, (req, res) => {
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) return bad(res, 'User not found', 404);
  res.json({ user: publicUser(user) });
});

app.get('/api/restaurants', (req, res) => {
  const q = String(req.query.search || '').toLowerCase();
  const cuisine = String(req.query.cuisine || '');
  const list = RESTAURANTS
    .filter((r) => !cuisine || r.cuisine === cuisine)
    .filter((r) => !q || r.name.toLowerCase().includes(q) || r.cuisine.toLowerCase().includes(q) || r.area.toLowerCase().includes(q))
    .map(({ menu, ...r }) => ({ ...r, itemCount: menu.length }));
  res.json({ restaurants: list, cuisines: [...new Set(RESTAURANTS.map((r) => r.cuisine))] });
});

app.get('/api/restaurants/:id', (req, res) => {
  const r = RESTAURANTS.find((x) => x.id === req.params.id);
  if (!r) return bad(res, 'Restaurant not found', 404);
  res.json({ restaurant: r });
});

const PROMOS = {
  WELCOME20: { type: 'percent', value: 20, min: 300, label: '20% off (min ৳300)' },
  FREEDEL: { type: 'freedel', value: 0, min: 400, label: 'Free delivery (min ৳400)' },
};
app.get('/api/promos', (req, res) => res.json({ promos: PROMOS }));

app.post('/api/orders', auth, (req, res) => {
  const { restaurantId, items, address, phone, payment, promo } = req.body || {};
  const r = RESTAURANTS.find((x) => x.id === restaurantId);
  if (!r) return bad(res, 'Restaurant not found', 404);
  if (!Array.isArray(items) || !items.length) return bad(res, 'Cart is empty');
  if (!address || !phone) return bad(res, 'Delivery address and phone are required');
  const lines = [];
  for (const item of items) {
    const m = r.menu.find((x) => x.id === item.id);
    if (!m) return bad(res, `Item ${item.id} is not on this menu`);
    const qty = Math.max(1, Math.min(20, Number(item.qty) || 1));
    lines.push({ id: m.id, name: m.name, price: m.price, qty });
  }
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  let deliveryFee = r.deliveryFee;
  let discount = 0;
  const code = String(promo || '').toUpperCase();
  if (code) {
    const p = PROMOS[code];
    if (!p) return bad(res, 'Invalid promo code');
    if (subtotal < p.min) return bad(res, `Promo needs minimum ৳${p.min}`);
    if (p.type === 'percent') discount = Math.round((subtotal * p.value) / 100);
    if (p.type === 'freedel') deliveryFee = 0;
  }
  const order = {
    id: db.nextOrderId++, userId: req.user.id, restaurantId: r.id, restaurantName: r.name,
    items: lines, subtotal, deliveryFee, discount,
    total: subtotal - discount + deliveryFee,
    promo: code, address, phone, payment: payment || 'Cash on Delivery',
    statusOverride: null, createdAt: new Date().toISOString(),
  };
  db.orders.push(order); save();
  res.status(201).json({ order: publicOrder(order) });
});

app.get('/api/orders/mine', auth, (req, res) => {
  const mine = db.orders.filter((o) => o.userId === req.user.id)
    .sort((a, b) => b.id - a.id).map(publicOrder);
  res.json({ orders: mine });
});

app.get('/api/orders/:id', auth, (req, res) => {
  const order = db.orders.find((o) => o.id === Number(req.params.id));
  if (!order) return bad(res, 'Order not found', 404);
  if (order.userId !== req.user.id && req.user.role !== 'admin') return bad(res, 'Not your order', 403);
  const r = RESTAURANTS.find((x) => x.id === order.restaurantId);
  res.json({ order: { ...publicOrder(order), restaurantArea: r ? r.area : '' } });
});

app.post('/api/orders/:id/reorder', auth, (req, res) => {
  const old = db.orders.find((o) => o.id === Number(req.params.id) && o.userId === req.user.id);
  if (!old) return bad(res, 'Order not found', 404);
  const order = {
    ...old, id: db.nextOrderId++, statusOverride: null,
    createdAt: new Date().toISOString(),
  };
  db.orders.push(order); save();
  res.status(201).json({ order: publicOrder(order) });
});

app.post('/api/orders/:id/cancel', auth, (req, res) => {
  const order = db.orders.find((o) => o.id === Number(req.params.id));
  if (!order) return bad(res, 'Order not found', 404);
  if (order.userId !== req.user.id && req.user.role !== 'admin') return bad(res, 'Not your order', 403);
  if (deriveStatus(order).stageIndex >= 2) return bad(res, 'Order already picked up, cannot cancel');
  order.statusOverride = 'cancelled'; save();
  res.json({ order: publicOrder(order) });
});

app.get('/api/admin/orders', auth, adminOnly, (req, res) => {
  res.json({ orders: [...db.orders].sort((a, b) => b.id - a.id).map(publicOrder) });
});

app.get('/api/admin/stats', auth, adminOnly, (req, res) => {
  const today = new Date().toDateString();
  const active = db.orders.filter((o) => !['delivered', 'cancelled'].includes(deriveStatus(o).status));
  res.json({
    stats: {
      totalOrders: db.orders.length,
      activeOrders: active.length,
      revenue: db.orders.filter((o) => deriveStatus(o).status !== 'cancelled')
        .reduce((s, o) => s + o.total, 0),
      ordersToday: db.orders.filter((o) => new Date(o.createdAt).toDateString() === today).length,
      restaurants: RESTAURANTS.length,
      customers: db.users.filter((u) => u.role === 'customer').length,
    },
  });
});

app.post('/api/admin/orders/:id/advance', auth, adminOnly, (req, res) => {
  const order = db.orders.find((o) => o.id === Number(req.params.id));
  if (!order) return bad(res, 'Order not found', 404);
  const current = deriveStatus(order).stageIndex;
  if (current < 0) return bad(res, 'Order is cancelled');
  if (current >= STAGES.length - 1) return bad(res, 'Order already delivered');
  order.statusOverride = STAGES[current + 1];
  save();
  res.json({ order: publicOrder(order) });
});

const dist = path.join(__dirname, '..', 'dist');
app.use(express.static(dist));
app.use((req, res) => {
  if (req.path.startsWith('/api/')) return bad(res, 'Not found', 404);
  res.sendFile(path.join(dist, 'index.html'));
});

app.deriveStatus = deriveStatus;
app.STAGES = STAGES;
if (require.main === module) {
  app.listen(PORT, () => console.log(`FoodFleet চলছে: http://localhost:${PORT}`));
}
module.exports = app;
