import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const taka = (n) => `৳${Number(n).toLocaleString()}`;
const STAGE_LABEL = {
  confirmed: 'Order confirmed', preparing: 'Preparing your food',
  picked_up: 'Rider picked up', on_the_way: 'On the way', delivered: 'Delivered',
  cancelled: 'Cancelled',
};

async function api(path, options = {}) {
  const token = localStorage.getItem('foodfleet-token');
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('foodfleet-user')); } catch { return null; }
  });
  const [view, setView] = useState({ name: 'home' });
  const [restaurants, setRestaurants] = useState([]);
  const [cuisines, setCuisines] = useState([]);
  const [cuisine, setCuisine] = useState('');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem('foodfleet-cart')) || { restaurant: null, items: {} }; }
    catch { return { restaurant: null, items: {} }; }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [pendingAdd, setPendingAdd] = useState(null);

  const notify = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3200); };

  useEffect(() => { localStorage.setItem('foodfleet-cart', JSON.stringify(cart)); }, [cart]);

  const loadRestaurants = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (cuisine) params.set('cuisine', cuisine);
    const data = await api(`/api/restaurants?${params}`);
    setRestaurants(data.restaurants);
    setCuisines(data.cuisines);
  }, [search, cuisine]);

  useEffect(() => { loadRestaurants().catch((e) => notify(e.message)); }, [loadRestaurants]);

  const cartCount = Object.values(cart.items).reduce((s, i) => s + i.qty, 0);
  const cartSubtotal = Object.values(cart.items).reduce((s, i) => s + i.price * i.qty, 0);

  const addToCart = (restaurant, item) => {
    if (cart.restaurant && cart.restaurant.id !== restaurant.id && cartCount > 0) {
      setPendingAdd({ restaurant, item });
      return;
    }
    setCart((c) => ({
      restaurant: { id: restaurant.id, name: restaurant.name, deliveryFee: restaurant.deliveryFee },
      items: { ...c.items, [item.id]: { id: item.id, name: item.name, price: item.price, qty: (c.items[item.id]?.qty || 0) + 1 } },
    }));
    notify(`${item.name} added to cart`);
  };

  const setQty = (id, qty) => setCart((c) => {
    const items = { ...c.items };
    if (qty <= 0) delete items[id]; else items[id] = { ...items[id], qty };
    return { restaurant: Object.keys(items).length ? c.restaurant : null, items };
  });

  const go = (name, extra = {}) => { setView({ name, ...extra }); window.scrollTo(0, 0); };

  return (
    <div>
      <header className="nav">
        <a className="logo" href="#" onClick={(e) => { e.preventDefault(); go('home'); }}>
          food<span>fleet</span><i>_</i>
        </a>
        <div className="nav-search">
          <span>⌕</span>
          <input placeholder="Search restaurants, cuisines, areas…"
            value={search} onChange={(e) => { setSearch(e.target.value); if (view.name !== 'home') go('home'); }} />
        </div>
        <nav>
          <a href="#" onClick={(e) => { e.preventDefault(); go('home'); }}>Restaurants</a>
          {user && <a href="#" onClick={(e) => { e.preventDefault(); go('orders'); }}>My Orders</a>}
          {user?.role === 'admin' && <a href="#" onClick={(e) => { e.preventDefault(); go('admin'); }}>Admin</a>}
        </nav>
        <button className="cart-btn" onClick={() => setCartOpen(true)}>
          🛒 Cart{cartCount > 0 && <b>{cartCount}</b>}
        </button>
        {user ? (
          <button className="btn ghost small" onClick={() => {
            localStorage.removeItem('foodfleet-token'); localStorage.removeItem('foodfleet-user');
            setUser(null); go('home'); notify('Logged out');
          }}>{user.name.split(' ')[0]} · Logout</button>
        ) : (
          <button className="btn small" onClick={() => setAuthOpen(true)}>Login</button>
        )}
      </header>

      {view.name === 'home' && (
        <Home restaurants={restaurants} cuisines={cuisines} cuisine={cuisine}
          setCuisine={setCuisine} open={(id) => go('restaurant', { id })} />
      )}
      {view.name === 'restaurant' && (
        <Restaurant id={view.id} addToCart={addToCart} cart={cart} setQty={setQty}
          openCart={() => setCartOpen(true)} back={() => go('home')} />
      )}
      {view.name === 'checkout' && (
        <Checkout cart={cart} user={user} subtotal={cartSubtotal}
          requireAuth={() => setAuthOpen(true)}
          done={(order) => { setCart({ restaurant: null, items: {} }); setCartOpen(false); go('tracking', { id: order.id }); }}
          notify={notify} />
      )}
      {view.name === 'tracking' && <Tracking id={view.id} go={go} notify={notify} />}
      {view.name === 'orders' && <MyOrders go={go} notify={notify} />}
      {view.name === 'admin' && <Admin go={go} notify={notify} />}

      <footer>
        <div className="logo">food<span>fleet</span><i>_</i></div>
        <p>Demo food delivery platform — restaurants, orders and riders are simulated.</p>
        <p>© 2026 FoodFleet · Dhaka, Bangladesh</p>
      </footer>

      {cartOpen && (
        <CartDrawer cart={cart} subtotal={cartSubtotal} setQty={setQty}
          close={() => setCartOpen(false)}
          checkout={() => { setCartOpen(false); go('checkout'); }} />
      )}
      {authOpen && (
        <AuthModal close={() => setAuthOpen(false)}
          done={(u) => { setUser(u); setAuthOpen(false); notify(`Welcome, ${u.name}!`); }} />
      )}
      {pendingAdd && (
        <div className="modal-backdrop">
          <div className="modal">
            <h2>Start a new cart?</h2>
            <p>Your cart has items from <b>{cart.restaurant?.name}</b>. Ordering from
              {' '}<b>{pendingAdd.restaurant.name}</b> will clear the current cart.</p>
            <div className="row-gap">
              <button className="btn ghost" onClick={() => setPendingAdd(null)}>Keep cart</button>
              <button className="btn" onClick={() => {
                const { restaurant, item } = pendingAdd;
                setCart({
                  restaurant: { id: restaurant.id, name: restaurant.name, deliveryFee: restaurant.deliveryFee },
                  items: { [item.id]: { id: item.id, name: item.name, price: item.price, qty: 1 } },
                });
                setPendingAdd(null); notify('New cart started');
              }}>Clear &amp; add</button>
            </div>
          </div>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function Home({ restaurants, cuisines, cuisine, setCuisine, open }) {
  return (
    <main>
      <section className="hero">
        <p className="kicker">DHAKA · LIVE ORDER TRACKING</p>
        <h1>Hot food, tracked<br />to your door<span className="accent">.</span></h1>
        <p className="hero-sub">Order from the city's favourite kitchens and watch your
          rider move on the map in real time.</p>
        <div className="offers">
          <div className="offer"><b>WELCOME20</b><span>20% off orders over ৳300</span></div>
          <div className="offer"><b>FREEDEL</b><span>Free delivery over ৳400</span></div>
          <div className="offer"><b>~100s demo</b><span>Full delivery simulated live</span></div>
        </div>
      </section>

      <section className="section">
        <div className="chips">
          <button className={!cuisine ? 'chip active' : 'chip'} onClick={() => setCuisine('')}>All</button>
          {cuisines.map((c) => (
            <button key={c} className={cuisine === c ? 'chip active' : 'chip'}
              onClick={() => setCuisine(cuisine === c ? '' : c)}>{c}</button>
          ))}
        </div>
        <h2>Restaurants near you</h2>
        {restaurants.length === 0 && <p className="muted">No restaurants match your search.</p>}
        <div className="rest-grid">
          {restaurants.map((r) => (
            <article key={r.id} className="rest-card" onClick={() => open(r.id)}>
              <div className="rest-cover">
                <img src={r.cover} alt={r.name} loading="lazy" />
                {r.offer && <span className="offer-tag">{r.offer}</span>}
                <span className="time-tag">{r.deliveryTime} min</span>
              </div>
              <div className="rest-body">
                <div className="row-between">
                  <h3>{r.name}</h3>
                  <span className="rating">★ {r.rating}</span>
                </div>
                <p className="muted">{r.cuisine} · {r.area} · {r.itemCount} items</p>
                <p className="muted small">Delivery {r.deliveryFee === 0 ? 'Free' : taka(r.deliveryFee)}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

function Restaurant({ id, addToCart, cart, setQty, openCart, back }) {
  const [r, setR] = useState(null);
  const [cat, setCat] = useState('All');
  useEffect(() => { api(`/api/restaurants/${id}`).then((d) => setR(d.restaurant)); }, [id]);
  if (!r) return <main className="section"><p className="muted">Loading restaurant…</p></main>;
  const cats = ['All', ...new Set(r.menu.map((m) => m.category))];
  const items = r.menu.filter((m) => cat === 'All' || m.category === cat);
  const count = Object.values(cart.items).reduce((s, i) => s + i.qty, 0);
  return (
    <main>
      <section className="rest-hero">
        <img src={r.cover} alt={r.name} />
        <div className="rest-hero-overlay">
          <button className="btn ghost small" onClick={back}>← All restaurants</button>
          <h1>{r.name}</h1>
          <p>★ {r.rating} · {r.cuisine} · {r.area} · {r.deliveryTime} min · Delivery {taka(r.deliveryFee)}</p>
          {r.offer && <span className="offer-tag static">{r.offer} available</span>}
        </div>
      </section>
      <section className="section">
        <div className="chips">
          {cats.map((c) => (
            <button key={c} className={cat === c ? 'chip active' : 'chip'} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
        <div className="menu-grid">
          {items.map((m) => {
            const qty = cart.restaurant?.id === r.id ? (cart.items[m.id]?.qty || 0) : 0;
            return (
              <article key={m.id} className="menu-card">
                <img src={m.image} alt={m.name} loading="lazy" />
                <div className="menu-body">
                  <div className="row-between">
                    <h3>{m.name}</h3>
                    {m.popular && <span className="popular">POPULAR</span>}
                  </div>
                  <p className="muted">{m.description}</p>
                  <div className="row-between">
                    <b className="price">{taka(m.price)}</b>
                    {qty === 0 ? (
                      <button className="btn small" onClick={() => addToCart(r, m)}>+ Add</button>
                    ) : (
                      <span className="qty">
                        <button onClick={() => setQty(m.id, qty - 1)}>−</button>
                        <b>{qty}</b>
                        <button onClick={() => addToCart(r, m)}>+</button>
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        {count > 0 && cart.restaurant?.id === r.id && (
          <button className="floating-cart" onClick={openCart}>
            View cart · {count} items
          </button>
        )}
      </section>
    </main>
  );
}

function CartDrawer({ cart, subtotal, setQty, close, checkout }) {
  const items = Object.values(cart.items);
  return (
    <div className="drawer-backdrop" onClick={close}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <h2>Your cart</h2>
          <button className="icon-btn" onClick={close}>✕</button>
        </div>
        {items.length === 0 ? <p className="muted">Your cart is empty. Add something tasty.</p> : (
          <>
            <p className="muted">From <b className="white">{cart.restaurant?.name}</b></p>
            {items.map((i) => (
              <div key={i.id} className="cart-line">
                <div><b>{i.name}</b><span className="muted"> {taka(i.price)}</span></div>
                <span className="qty">
                  <button onClick={() => setQty(i.id, i.qty - 1)}>−</button>
                  <b>{i.qty}</b>
                  <button onClick={() => setQty(i.id, i.qty + 1)}>+</button>
                </span>
                <b>{taka(i.price * i.qty)}</b>
              </div>
            ))}
            <div className="summary">
              <div><span>Subtotal</span><b>{taka(subtotal)}</b></div>
              <div><span>Delivery fee</span><b>{taka(cart.restaurant?.deliveryFee || 0)}</b></div>
              <div className="total"><span>Total</span><b>{taka(subtotal + (cart.restaurant?.deliveryFee || 0))}</b></div>
            </div>
            <button className="btn big full" onClick={checkout}>Checkout →</button>
          </>
        )}
      </aside>
    </div>
  );
}

function Checkout({ cart, user, subtotal, requireAuth, done, notify }) {
  const [form, setForm] = useState({
    address: user?.address || '', phone: user?.phone || '',
    payment: 'Cash on Delivery', promo: '',
  });
  const [busy, setBusy] = useState(false);
  const items = Object.values(cart.items);
  const fee = cart.restaurant?.deliveryFee || 0;
  const promo = form.promo.toUpperCase();
  const discount = promo === 'WELCOME20' && subtotal >= 300 ? Math.round(subtotal * 0.2) : 0;
  const effFee = promo === 'FREEDEL' && subtotal >= 400 ? 0 : fee;

  if (!items.length) return <main className="section"><h2>Checkout</h2><p className="muted">Your cart is empty.</p></main>;

  const place = async () => {
    if (!user) { requireAuth(); notify('Login to place your order'); return; }
    setBusy(true);
    try {
      const data = await api('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          restaurantId: cart.restaurant.id,
          items: items.map((i) => ({ id: i.id, qty: i.qty })),
          address: form.address, phone: form.phone,
          payment: form.payment, promo: form.promo,
        }),
      });
      notify('Order placed! Rider is on it.');
      done(data.order);
    } catch (e) { notify(e.message); }
    setBusy(false);
  };

  return (
    <main className="section narrow">
      <h2>Checkout</h2>
      <p className="muted">Ordering from <b className="white">{cart.restaurant.name}</b></p>
      <div className="panel">
        {items.map((i) => (
          <div key={i.id} className="cart-line">
            <span>{i.qty} × {i.name}</span><b>{taka(i.price * i.qty)}</b>
          </div>
        ))}
        <label>Delivery address</label>
        <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })}
          placeholder="House, road, area, Dhaka" />
        <label>Phone</label>
        <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
          placeholder="01XXXXXXXXX" />
        <label>Payment</label>
        <div className="pay-grid">
          {['Cash on Delivery', 'bKash', 'Nagad', 'Card'].map((p) => (
            <button key={p} className={form.payment === p ? 'pay active' : 'pay'}
              onClick={() => setForm({ ...form, payment: p })}>{p}</button>
          ))}
        </div>
        <label>Promo code</label>
        <input value={form.promo} onChange={(e) => setForm({ ...form, promo: e.target.value })}
          placeholder="WELCOME20 or FREEDEL" />
        <div className="summary">
          <div><span>Subtotal</span><b>{taka(subtotal)}</b></div>
          {discount > 0 && <div><span>Promo discount</span><b className="sage">−{taka(discount)}</b></div>}
          <div><span>Delivery fee</span><b>{effFee === 0 ? 'Free' : taka(effFee)}</b></div>
          <div className="total"><span>Total</span><b>{taka(subtotal - discount + effFee)}</b></div>
        </div>
        <button className="btn big full" disabled={busy} onClick={place}>
          {busy ? 'Placing order…' : user ? 'Place order' : 'Login to place order'}
        </button>
      </div>
    </main>
  );
}

// Rider path across the SVG map (restaurant -> home)
const PATH = [[70, 330], [70, 230], [210, 230], [210, 140], [380, 140], [380, 250], [540, 250], [540, 110], [680, 110]];
function riderPos(progress) {
  const total = PATH.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - PATH[i - 1][0], p[1] - PATH[i - 1][1]) : 0), 0);
  let dist = progress * total;
  for (let i = 1; i < PATH.length; i++) {
    const seg = Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]);
    if (dist <= seg) {
      const t = seg ? dist / seg : 0;
      return [PATH[i - 1][0] + (PATH[i][0] - PATH[i - 1][0]) * t,
              PATH[i - 1][1] + (PATH[i][1] - PATH[i - 1][1]) * t];
    }
    dist -= seg;
  }
  return PATH[PATH.length - 1];
}

function Tracking({ id, go, notify }) {
  const [order, setOrder] = useState(null);
  const timer = useRef(null);
  const load = useCallback(async () => {
    try {
      const data = await api(`/api/orders/${id}`);
      setOrder(data.order);
      if (['delivered', 'cancelled'].includes(data.order.status)) clearInterval(timer.current);
    } catch (e) { notify(e.message); clearInterval(timer.current); }
  }, [id]);
  useEffect(() => {
    load();
    timer.current = setInterval(load, 2000);
    return () => clearInterval(timer.current);
  }, [load]);

  if (!order) return <main className="section"><p className="muted">Loading tracking…</p></main>;
  const [rx, ry] = riderPos(order.progress);
  const etaMin = Math.floor(order.etaSeconds / 60);
  const etaSec = order.etaSeconds % 60;

  return (
    <main className="section">
      <p className="kicker">ORDER #{order.id} · {order.restaurantName.toUpperCase()}</p>
      <h2>{STAGE_LABEL[order.status]}</h2>
      {order.status !== 'cancelled' && (
        <p className="muted">
          {order.status === 'delivered'
            ? 'Enjoy your meal! 🍽️'
            : <>Estimated arrival in <b className="white">{etaMin}:{String(etaSec).padStart(2, '0')}</b>
                {' '}(demo-accelerated delivery)</>}
        </p>
      )}

      <div className="map-wrap">
        <svg viewBox="0 0 750 400" className="map" role="img" aria-label="Live delivery map">
          {Array.from({ length: 9 }, (_, i) => (
            <line key={`v${i}`} x1={i * 92} y1="0" x2={i * 92} y2="400" className="street" />
          ))}
          {Array.from({ length: 6 }, (_, i) => (
            <line key={`h${i}`} x1="0" y1={i * 80} x2="750" y2={i * 80} className="street" />
          ))}
          <polyline points={PATH.map((p) => p.join(',')).join(' ')} className="route-bg" />
          <polyline points={PATH.map((p) => p.join(',')).join(' ')} className="route"
            strokeDasharray="1400" strokeDashoffset={1400 * (1 - order.progress)} />
          <g transform="translate(70,330)">
            <circle r="17" className="pin rest-pin" /><text y="6" className="pin-text">🍴</text>
          </g>
          <g transform="translate(680,110)">
            <circle r="17" className="pin home-pin" /><text y="6" className="pin-text">⌂</text>
          </g>
          <g transform={`translate(${rx},${ry})`} className="rider">
            <circle r="19" className="rider-halo" />
            <circle r="14" className="rider-dot" />
            <text y="6" className="pin-text">🛵</text>
          </g>
          <text x="70" y="368" className="map-label">{order.restaurantName}</text>
          <text x="680" y="82" className="map-label">Your home</text>
        </svg>
      </div>

      <div className="timeline">
        {order.stages.map((s, i) => (
          <div key={s} className={i <= order.stageIndex ? 'step done' : 'step'}>
            <span className="step-dot">{i < order.stageIndex ? '✓' : i + 1}</span>
            <span>{STAGE_LABEL[s]}</span>
          </div>
        ))}
      </div>

      <div className="panel">
        <h3>Order details</h3>
        {order.items.map((i) => (
          <div key={i.id} className="cart-line"><span>{i.qty} × {i.name}</span><b>{taka(i.price * i.qty)}</b></div>
        ))}
        <div className="summary">
          <div><span>Subtotal</span><b>{taka(order.subtotal)}</b></div>
          {order.discount > 0 && <div><span>Discount ({order.promo})</span><b className="sage">−{taka(order.discount)}</b></div>}
          <div><span>Delivery</span><b>{order.deliveryFee === 0 ? 'Free' : taka(order.deliveryFee)}</b></div>
          <div className="total"><span>Total · {order.payment}</span><b>{taka(order.total)}</b></div>
        </div>
        <p className="muted">Deliver to: {order.address} · {order.phone}</p>
        <div className="row-gap">
          <button className="btn ghost" onClick={() => go('orders')}>My orders</button>
          {order.stageIndex >= 0 && order.stageIndex < 2 && (
            <button className="btn ghost danger" onClick={async () => {
              try {
                const d = await api(`/api/orders/${order.id}/cancel`, { method: 'POST' });
                setOrder(d.order); notify('Order cancelled');
              } catch (e) { notify(e.message); }
            }}>Cancel order</button>
          )}
        </div>
      </div>
    </main>
  );
}

function MyOrders({ go, notify }) {
  const [orders, setOrders] = useState([]);
  const load = () => api('/api/orders/mine').then((d) => setOrders(d.orders)).catch((e) => notify(e.message));
  useEffect(load, []);
  useEffect(() => {
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);
  return (
    <main className="section">
      <h2>My orders</h2>
      {orders.length === 0 && <p className="muted">No orders yet.</p>}
      <div className="order-list">
        {orders.map((o) => (
          <article key={o.id} className="order-card">
            <div className="row-between">
              <h3>#{o.id} · {o.restaurantName}</h3>
              <span className={`status ${o.status}`}>{STAGE_LABEL[o.status]}</span>
            </div>
            <p className="muted">{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}</p>
            <div className="row-between">
              <span className="muted">{new Date(o.createdAt).toLocaleString()}</span>
              <b>{taka(o.total)}</b>
            </div>
            <div className="row-gap">
              <button className="btn small" onClick={() => go('tracking', { id: o.id })}>
                {['delivered', 'cancelled'].includes(o.status) ? 'View' : 'Track live'}
              </button>
              <button className="btn ghost small" onClick={async () => {
                try {
                  const d = await api(`/api/orders/${o.id}/reorder`, { method: 'POST' });
                  notify('Reorder placed'); go('tracking', { id: d.order.id });
                } catch (e) { notify(e.message); }
              }}>Reorder</button>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}

function Admin({ go, notify }) {
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const load = useCallback(async () => {
    const [o, s] = await Promise.all([api('/api/admin/orders'), api('/api/admin/stats')]);
    setOrders(o.orders); setStats(s.stats);
  }, []);
  useEffect(() => { load().catch((e) => notify(e.message)); }, [load]);
  return (
    <main className="section">
      <h2>Fleet control</h2>
      {stats && (
        <div className="stat-grid">
          {[['Total orders', stats.totalOrders], ['Active now', stats.activeOrders],
            ['Revenue', taka(stats.revenue)], ['Orders today', stats.ordersToday],
            ['Restaurants', stats.restaurants], ['Customers', stats.customers]]
            .map(([label, value]) => (
              <div key={label} className="stat"><b>{value}</b><span>{label}</span></div>
            ))}
        </div>
      )}
      <div className="order-list">
        {orders.map((o) => (
          <article key={o.id} className="order-card">
            <div className="row-between">
              <h3>#{o.id} · {o.restaurantName}</h3>
              <span className={`status ${o.status}`}>{STAGE_LABEL[o.status]}</span>
            </div>
            <p className="muted">{o.items.map((i) => `${i.qty}× ${i.name}`).join(', ')} · {taka(o.total)} · {o.payment}</p>
            <p className="muted small">{o.address} · {o.phone}</p>
            <div className="row-gap">
              <button className="btn ghost small" onClick={() => go('tracking', { id: o.id })}>Track</button>
              {!['delivered', 'cancelled'].includes(o.status) && (
                <button className="btn small" onClick={async () => {
                  try { await api(`/api/admin/orders/${o.id}/advance`, { method: 'POST' }); load(); }
                  catch (e) { notify(e.message); }
                }}>Advance status →</button>
              )}
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}

function AuthModal({ close, done }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', address: '' });
  const [error, setError] = useState('');
  const submit = async () => {
    setError('');
    try {
      const data = await api(`/api/auth/${mode}`, { method: 'POST', body: JSON.stringify(form) });
      localStorage.setItem('foodfleet-token', data.token);
      localStorage.setItem('foodfleet-user', JSON.stringify(data.user));
      done(data.user);
    } catch (e) { setError(e.message); }
  };
  const demo = (email, password) => { setForm({ ...form, email, password }); setMode('login'); };
  return (
    <div className="modal-backdrop" onClick={close}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn modal-close" onClick={close}>✕</button>
        <h2>{mode === 'login' ? 'Welcome back' : 'Create account'}</h2>
        {mode === 'register' && (
          <>
            <label>Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </>
        )}
        <label>Email</label>
        <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <label>Password</label>
        <input type="password" value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && submit()} />
        {mode === 'register' && (
          <>
            <label>Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <label>Address</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </>
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn big full" onClick={submit}>{mode === 'login' ? 'Login' : 'Sign up'}</button>
        <p className="muted center">
          {mode === 'login' ? 'New here? ' : 'Already have an account? '}
          <a href="#" onClick={(e) => { e.preventDefault(); setMode(mode === 'login' ? 'register' : 'login'); }}>
            {mode === 'login' ? 'Create account' : 'Login'}
          </a>
        </p>
        <div className="demo-box">
          <span>DEMO</span>
          <button onClick={() => demo('demo@foodfleet.app', 'Demo@123')}>Customer</button>
          <button onClick={() => demo('admin@foodfleet.app', 'Admin@123')}>Admin</button>
        </div>
      </div>
    </div>
  );
}
