'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = 3217;
const BASE = `http://localhost:${PORT}`;
const dataFile = path.join(os.tmpdir(), `foodfleet-test-${Date.now()}.json`);
let passed = 0; let failed = 0;
function check(name, ok) {
  if (ok) { passed++; console.log(`PASS  ${name}`); }
  else { failed++; console.log(`FAIL  ${name}`); }
}
async function call(method, url, body, token) {
  const res = await fetch(BASE + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

async function main() {
  // Unit: time-derived status progression (serverless-safe tracking)
  process.env.DATA_FILE = path.join(os.tmpdir(), `foodfleet-unit-${Date.now()}.json`);
  const app = require('../server/index.js');
  const t0 = Date.now();
  const mk = (secAgo, override = null) => ({
    createdAt: new Date(t0 - secAgo * 1000).toISOString(), statusOverride: override,
  });
  check('status at 0s is confirmed', app.deriveStatus(mk(0), t0).status === 'confirmed');
  check('status at 25s is preparing', app.deriveStatus(mk(25), t0).status === 'preparing');
  check('status at 45s is picked_up', app.deriveStatus(mk(45), t0).status === 'picked_up');
  check('status at 70s is on_the_way', app.deriveStatus(mk(70), t0).status === 'on_the_way');
  check('status at 120s is delivered', app.deriveStatus(mk(120), t0).status === 'delivered');
  check('manual override wins over time', app.deriveStatus(mk(0, 'on_the_way'), t0).status === 'on_the_way');
  check('progress grows with time', app.deriveStatus(mk(50), t0).progress > app.deriveStatus(mk(10), t0).progress);
  check('eta counts down', app.deriveStatus(mk(30), t0).etaSeconds === 70);

  const server = spawn('node', ['server/index.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(PORT), DATA_FILE: dataFile },
    stdio: 'ignore',
  });
  try {
    for (let i = 0; i < 40; i++) {
      try { const r = await fetch(`${BASE}/health`); if (r.ok) break; } catch { /* wait */ }
      await new Promise((r) => setTimeout(r, 250));
    }
    const health = await call('GET', '/health');
    check('health ok', health.data.ok === true);

    const rests = await call('GET', '/api/restaurants');
    check('8 seeded restaurants', rests.data.restaurants.length === 8);
    const filtered = await call('GET', '/api/restaurants?cuisine=Pizza');
    check('cuisine filter works', filtered.data.restaurants.length === 1);
    const detail = await call('GET', '/api/restaurants/r1');
    check('restaurant menu loads', detail.data.restaurant.menu.length >= 6);

    const badLogin = await call('POST', '/api/auth/login', { email: 'demo@foodfleet.app', password: 'wrong' });
    check('wrong password rejected', badLogin.status === 401);
    const login = await call('POST', '/api/auth/login', { email: 'demo@foodfleet.app', password: 'Demo@123' });
    check('demo login works', Boolean(login.data.token));
    const token = login.data.token;

    const noAuth = await call('POST', '/api/orders', { restaurantId: 'r1', items: [{ id: 'r1-m1', qty: 1 }], address: 'x', phone: '1' });
    check('order without login blocked', noAuth.status === 401);

    const order = await call('POST', '/api/orders', {
      restaurantId: 'r1', items: [{ id: 'r1-m1', qty: 1 }, { id: 'r1-m5', qty: 2 }],
      address: 'House 12, Dhanmondi', phone: '01700000000',
      payment: 'bKash', promo: 'WELCOME20',
    }, token);
    check('order placed', order.status === 201 && order.data.order.status === 'confirmed');
    check('promo discount applied', order.data.order.discount === Math.round(580 * 0.2));
    check('total math correct', order.data.order.total === 580 - 116 + 40);

    const track = await call('GET', `/api/orders/${order.data.order.id}`, null, token);
    check('tracking returns progress + eta', typeof track.data.order.progress === 'number' && track.data.order.etaSeconds > 0);

    const mine = await call('GET', '/api/orders/mine', null, token);
    check('my orders includes seeded + new', mine.data.orders.length === 3);

    const reorder = await call('POST', `/api/orders/${order.data.order.id}/reorder`, {}, token);
    check('reorder works', reorder.status === 201);

    const badPromo = await call('POST', '/api/orders', {
      restaurantId: 'r1', items: [{ id: 'r1-m1', qty: 1 }],
      address: 'x', phone: '1', promo: 'NOPE',
    }, token);
    check('invalid promo rejected', badPromo.status === 400);

    const admin = await call('POST', '/api/auth/login', { email: 'admin@foodfleet.app', password: 'Admin@123' });
    const stats = await call('GET', '/api/admin/stats', null, admin.data.token);
    check('admin stats work', stats.data.stats.restaurants === 8);
    const advance = await call('POST', `/api/admin/orders/${order.data.order.id}/advance`, {}, admin.data.token);
    check('admin advance status', advance.data.order.status === 'preparing');
    const forbidden = await call('GET', '/api/admin/stats', null, token);
    check('customer blocked from admin', forbidden.status === 403);

    const cancel = await call('POST', `/api/orders/${reorder.data.order.id}/cancel`, {}, token);
    check('cancel early order works', cancel.data.order.status === 'cancelled');
  } finally {
    server.kill();
    try { fs.unlinkSync(dataFile); } catch { /* ignore */ }
    try { fs.unlinkSync(process.env.DATA_FILE); } catch { /* ignore */ }
  }
  console.log(failed ? `\n${failed} test(s) failed.` : '\nAll tests passed.');
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
