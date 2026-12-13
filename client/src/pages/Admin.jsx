import { useState } from 'react';
import { api, money, usePolling } from '../api';
import { StatusTracker } from './Shop.jsx';

const CATS = [
  ['base', 'Pizza bases'],
  ['sauce', 'Sauces'],
  ['cheese', 'Cheeses'],
  ['veggie', 'Vegetables'],
];

function Row({ item, onSaved }) {
  const [qty, setQty] = useState(item.quantity);
  const [threshold, setThreshold] = useState(item.threshold);
  const [price, setPrice] = useState(item.price);
  const [msg, setMsg] = useState('');
  const low = item.quantity < item.threshold;
  const dirty = Number(qty) !== item.quantity || Number(threshold) !== item.threshold || Number(price) !== item.price;

  async function save() {
    setMsg('');
    try {
      await api(`/admin/inventory/${item._id}`, {
        method: 'PATCH',
        body: { quantity: Number(qty), threshold: Number(threshold), price: Number(price) },
      });
      setMsg('Saved');
      onSaved();
    } catch (e) {
      setMsg(e.message);
    }
  }

  async function bump(delta) {
    try {
      const d = await api(`/admin/inventory/${item._id}`, { method: 'PATCH', body: { delta } });
      setQty(d.item.quantity);
      onSaved();
    } catch (e) {
      setMsg(e.message);
    }
  }

  return (
    <tr className={low ? 'low' : ''}>
      <td>{item.name} {low && <span className="badge">LOW</span>}</td>
      <td><b>{item.quantity}</b></td>
      <td>
        <button className="btn ghost small-btn" onClick={() => bump(-10)}>−10</button>{' '}
        <button className="btn ghost small-btn" onClick={() => bump(10)}>+10</button>
      </td>
      <td><input className="num" type="number" min="0" value={qty} onChange={(e) => setQty(e.target.value)} /></td>
      <td><input className="num" type="number" min="0" value={threshold} onChange={(e) => setThreshold(e.target.value)} /></td>
      <td><input className="num" type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} /></td>
      <td>
        <button className="btn small-btn" disabled={!dirty} onClick={save}>Save</button>
        {msg && <span className="muted small"> {msg}</span>}
      </td>
    </tr>
  );
}

export function AdminInventory() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [checkMsg, setCheckMsg] = useState('');

  const load = () => api('/admin/inventory').then((d) => setItems(d.items)).catch((e) => setError(e.message));
  // Refresh stock every 15s so decrements from new orders show up
  usePolling(load, 15000);

  async function checkNow() {
    const r = await api('/admin/inventory/check-now', { method: 'POST' });
    setCheckMsg(`${r.lowCount} item(s) below threshold, ${r.newlyAlerted} new alert email(s) sent.`);
  }

  if (error) return <p className="error">{error}</p>;
  if (!items) return <p className="muted">Loading…</p>;

  return (
    <>
      <div className="row between">
        <h1>Inventory</h1>
        <button className="btn ghost" onClick={checkNow}>Run low-stock check now</button>
      </div>
      {checkMsg && <p className="success">{checkMsg}</p>}
      <p className="muted">An email goes to the admin when an item drops below its threshold (checked on a schedule).</p>

      {CATS.map(([cat, title]) => (
        <section key={cat}>
          <h2>{title}</h2>
          <div className="scroll">
            <table>
              <thead>
                <tr><th>Item</th><th>In stock</th><th>Quick</th><th>Set stock</th><th>Alert below</th><th>Price (₹)</th><th></th></tr>
              </thead>
              <tbody>
                {items.filter((i) => i.category === cat).map((i) => (
                  <Row key={i._id + '-' + i.quantity + '-' + i.threshold + '-' + i.price} item={i} onSaved={load} />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}

const FLOW = ['Order Received', 'In Kitchen', 'Sent to Delivery'];

export function AdminOrders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  const load = () => api('/admin/orders').then((d) => setOrders(d.orders)).catch((e) => setError(e.message));
  usePolling(load, 5000);

  async function setStatus(id, status) {
    try {
      await api(`/admin/orders/${id}/status`, { method: 'PATCH', body: { status } });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  if (!orders) return <p className="muted">{error || 'Loading…'}</p>;

  return (
    <>
      <h1>Orders <span className="live">● live</span></h1>
      {error && <p className="error">{error}</p>}
      {orders.length === 0 && <p className="muted">No orders yet.</p>}
      {orders.map((o) => (
        <div className="card order" key={o._id}>
          <div className="row between">
            <b>#{o._id.slice(-6).toUpperCase()} · {o.user?.name} <span className="muted small">({o.user?.email})</span></b>
            <span className="muted">{new Date(o.createdAt).toLocaleString()}</span>
          </div>
          <ul className="items">
            {o.items.map((it, i) => (
              <li key={i}>
                {it.qty} × {it.name}
                <span className="muted small"> — {it.details.base}, {it.details.sauce}, {it.details.cheese}, {it.details.veggies.join(', ')}</span>
              </li>
            ))}
          </ul>
          {o.note && <p className="error">{o.note}</p>}
          <StatusTracker status={o.status} />
          <div className="row between">
            <div className="row">
              {FLOW.map((s) => (
                <button key={s} className={`btn small-btn ${o.status === s ? '' : 'ghost'}`} disabled={o.status === s} onClick={() => setStatus(o._id, s)}>
                  {s}
                </button>
              ))}
            </div>
            <b>{money(o.total)}</b>
          </div>
        </div>
      ))}
    </>
  );
}
