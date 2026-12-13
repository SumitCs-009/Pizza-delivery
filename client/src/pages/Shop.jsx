import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, money, usePolling } from '../api';
import { useAuth } from '../auth.jsx';
import { useCart } from '../cart.jsx';

const STATUS_STEPS = ['Order Received', 'In Kitchen', 'Sent to Delivery'];

export function StatusTracker({ status }) {
  const idx = STATUS_STEPS.indexOf(status);
  return (
    <ol className="tracker">
      {STATUS_STEPS.map((s, i) => (
        <li key={s} className={i < idx ? 'done' : i === idx ? 'current' : ''}>
          <span className="dot" />
          {s}
        </li>
      ))}
    </ol>
  );
}

// ---------------- Dashboard: pizza varieties + live orders ----------------
export function Dashboard() {
  const [menu, setMenu] = useState(null);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');
  const [params] = useSearchParams();
  const { add } = useCart();
  const { user } = useAuth();
  const nav = useNavigate();

  usePolling(() => api('/menu').then(setMenu).catch((e) => setError(e.message)), 30000);
  // Polling every 5s keeps the status in sync when the admin updates an order
  usePolling(() => api('/orders/mine').then((d) => setOrders(d.orders)), 5000);

  const addPreset = (p) => {
    add({ type: 'preset', pizzaId: p.id, name: p.name, unitPrice: p.price });
    nav('/summary');
  };

  return (
    <>
      <h1>Hi {user.name.split(' ')[0]} 👋</h1>
      {params.get('placed') && <div className="banner">Payment successful! Your order has been received.</div>}

      <section>
        <h2>Our pizzas</h2>
        {error && <p className="error">{error}</p>}
        {!menu && !error && <p className="muted">Loading menu…</p>}
        <div className="grid">
          {menu?.pizzas.map((p) => (
            <div className="card pizza" key={p.id}>
              <div className="emoji">{p.emoji}</div>
              <h3>{p.name}</h3>
              <p className="muted">{p.description}</p>
              <p className="small">{p.ingredients.join(' · ')}</p>
              <div className="row between">
                <b>{money(p.price)}</b>
                <button className="btn small-btn" disabled={!p.inStock} onClick={() => addPreset(p)}>
                  {p.inStock ? 'Order' : 'Sold out'}
                </button>
              </div>
            </div>
          ))}
          <div className="card pizza custom">
            <div className="emoji">🧑‍🍳</div>
            <h3>Build your own</h3>
            <p className="muted">Pick your base, sauce, cheese and veggies.</p>
            <Link to="/builder" className="btn small-btn">Start building</Link>
          </div>
        </div>
      </section>

      <section>
        <h2>Your orders <span className="live">● live</span></h2>
        {orders.length === 0 && <p className="muted">No orders yet.</p>}
        {orders.map((o) => (
          <div className="card order" key={o._id}>
            <div className="row between">
              <b>Order #{o._id.slice(-6).toUpperCase()}</b>
              <span className="muted">{new Date(o.createdAt).toLocaleString()}</span>
            </div>
            <ul className="items">
              {o.items.map((it, i) => (
                <li key={i}>
                  {it.qty} × {it.name}
                  {it.name === 'Custom Pizza' && (
                    <span className="muted small"> ({it.details.base}, {it.details.sauce}, {it.details.cheese}, {it.details.veggies.join(', ')})</span>
                  )}
                </li>
              ))}
            </ul>
            <StatusTracker status={o.status} />
            <div className="right"><b>{money(o.total)}</b></div>
          </div>
        ))}
      </section>
    </>
  );
}

// ---------------- Custom pizza builder ----------------
const STEPS = [
  { key: 'base', title: 'Choose your base', multi: false },
  { key: 'sauce', title: 'Choose your sauce', multi: false },
  { key: 'cheese', title: 'Choose your cheese', multi: false },
  { key: 'veggie', title: 'Choose your vegetables', multi: true },
];

export function Builder() {
  const [menu, setMenu] = useState(null);
  const [error, setError] = useState('');
  const [step, setStep] = useState(0);
  const [sel, setSel] = useState({ base: null, sauce: null, cheese: null, veggie: [] });
  const { add } = useCart();
  const nav = useNavigate();

  usePolling(() => api('/menu').then(setMenu).catch((e) => setError(e.message)), 30000);

  if (error) return <p className="error">{error}</p>;
  if (!menu) return <p className="muted">Loading…</p>;

  const cur = STEPS[step];
  const opts = menu.options[cur.key];
  const byId = (cat, id) => menu.options[cat].find((o) => o.id === id);

  const toggle = (id) => {
    if (cur.multi) {
      setSel((s) => ({ ...s, veggie: s.veggie.includes(id) ? s.veggie.filter((v) => v !== id) : [...s.veggie, id] }));
    } else {
      setSel((s) => ({ ...s, [cur.key]: id }));
    }
  };
  const isSel = (id) => (cur.multi ? sel.veggie.includes(id) : sel[cur.key] === id);
  const canNext = cur.multi ? sel.veggie.length > 0 : !!sel[cur.key];

  const chosen = [
    byId('base', sel.base),
    byId('sauce', sel.sauce),
    byId('cheese', sel.cheese),
    ...sel.veggie.map((v) => byId('veggie', v)),
  ].filter(Boolean);
  const price = chosen.reduce((s, c) => s + c.price, 0);

  const finish = () => {
    add({
      type: 'custom',
      name: 'Custom Pizza',
      unitPrice: price,
      label: chosen.map((c) => c.name).join(', '),
      config: { base: sel.base, sauce: sel.sauce, cheese: sel.cheese, veggies: sel.veggie },
    });
    nav('/summary');
  };

  return (
    <>
      <h1>Build your pizza</h1>
      <ol className="steps">
        {STEPS.map((s, i) => (
          <li key={s.key} className={i === step ? 'current' : i < step ? 'done' : ''}>{i + 1}. {s.key === 'veggie' ? 'Veggies' : s.key[0].toUpperCase() + s.key.slice(1)}</li>
        ))}
      </ol>

      <h2>{cur.title}{cur.multi && <span className="muted small"> (select one or more)</span>}</h2>
      <div className="grid">
        {opts.map((o) => (
          <button
            key={o.id}
            type="button"
            disabled={!o.inStock}
            className={`option ${isSel(o.id) ? 'selected' : ''}`}
            onClick={() => toggle(o.id)}
          >
            <b>{o.name}</b>
            <span>{o.inStock ? `+${money(o.price)}` : 'Out of stock'}</span>
          </button>
        ))}
      </div>

      <div className="card bar">
        <div>
          <div className="muted small">{chosen.length ? chosen.map((c) => c.name).join(' · ') : 'Nothing selected yet'}</div>
          <b>{money(price)}</b>
        </div>
        <div className="row">
          {step > 0 && <button className="btn ghost" onClick={() => setStep(step - 1)}>Back</button>}
          {step < STEPS.length - 1 ? (
            <button className="btn" disabled={!canNext} onClick={() => setStep(step + 1)}>Next</button>
          ) : (
            <button className="btn" disabled={!canNext} onClick={finish}>Add to cart</button>
          )}
        </div>
      </div>
    </>
  );
}

// ---------------- Order summary + Razorpay checkout ----------------
function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load Razorpay. Check your connection.'));
    document.body.appendChild(s);
  });
}

export function Summary() {
  const { items, setQty, remove, clear, total } = useCart();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const nav = useNavigate();

  const toServer = (i) =>
    i.type === 'preset' ? { type: 'preset', pizzaId: i.pizzaId, qty: i.qty } : { type: 'custom', config: i.config, qty: i.qty };

  async function pay() {
    setBusy(true);
    setErr('');
    try {
      const o = await api('/payments/create-order', { method: 'POST', body: { items: items.map(toServer) } });

      if (o.mock) {
        // No Razorpay keys on the server: simulate the test checkout
        const success = window.confirm(`MOCK PAYMENT (Razorpay keys not configured)\n\nPay ${money(o.amount / 100)}?\n\nOK = Success, Cancel = Fail`);
        try {
          await api('/payments/mock-verify', { method: 'POST', body: { razorpay_order_id: o.razorpayOrderId, success } });
          clear();
          nav('/?placed=1');
        } catch (e) {
          setErr(e.message);
          setBusy(false);
        }
        return;
      }

      await loadRazorpay();
      const rzp = new window.Razorpay({
        key: o.keyId,
        amount: o.amount,
        currency: o.currency,
        order_id: o.razorpayOrderId,
        name: 'Pizza Palace',
        description: 'Pizza order',
        prefill: { name: user.name, email: user.email },
        theme: { color: '#d93025' },
        handler: async (resp) => {
          try {
            await api('/payments/verify', { method: 'POST', body: resp });
            clear();
            nav('/?placed=1');
          } catch (e) {
            setErr(e.message);
            setBusy(false);
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.on('payment.failed', (r) => {
        setErr(r.error?.description || 'Payment failed');
        setBusy(false);
      });
      rzp.open();
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  }

  if (items.length === 0)
    return (
      <>
        <h1>Order summary</h1>
        <p className="muted">Your cart is empty.</p>
        <Link to="/" className="btn">Browse pizzas</Link>
      </>
    );

  return (
    <>
      <h1>Order summary</h1>
      {items.map((i) => (
        <div className="card row between" key={i.key}>
          <div>
            <b>{i.name}</b>
            {i.label && <div className="muted small">{i.label}</div>}
            <div className="muted">{money(i.unitPrice)} each</div>
          </div>
          <div className="row">
            <button className="btn ghost small-btn" onClick={() => setQty(i.key, i.qty - 1)}>−</button>
            <span>{i.qty}</span>
            <button className="btn ghost small-btn" onClick={() => setQty(i.key, i.qty + 1)}>+</button>
            <b className="line">{money(i.qty * i.unitPrice)}</b>
            <button className="link" onClick={() => remove(i.key)}>Remove</button>
          </div>
        </div>
      ))}
      <div className="card row between">
        <h3>Total</h3>
        <h3>{money(total)}</h3>
      </div>
      {err && <p className="error">{err}</p>}
      <div className="row">
        <Link to="/" className="btn ghost">Add more</Link>
        <button className="btn" disabled={busy} onClick={pay}>{busy ? 'Processing…' : `Pay ${money(total)}`}</button>
      </div>
      <p className="muted small">Test mode: in the Razorpay popup choose any method (e.g. Netbanking) and click “Success”.</p>
    </>
  );
}
