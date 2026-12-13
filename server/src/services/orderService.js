const Inventory = require('../models/Inventory');
const Pizza = require('../models/Pizza');
const { httpError } = require('../utils/helpers');

const MAX_QTY = 10;

/**
 * Validates a cart sent by the client and rebuilds it from trusted server data.
 * Prices are ALWAYS computed here, never taken from the client.
 */
async function resolveCart(items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
    throw httpError(400, 'Your cart is empty or invalid');
  }
  const inv = new Map((await Inventory.find()).map((i) => [String(i._id), i]));
  const pizzas = new Map((await Pizza.find()).map((p) => [String(p._id), p]));

  const orderItems = [];
  const usage = new Map();
  let total = 0;

  for (const it of items) {
    const qty = Number(it.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) throw httpError(400, `Quantity must be 1-${MAX_QTY}`);

    let name;
    let ids;
    let unitPrice = 0;

    if (it.type === 'preset') {
      const p = pizzas.get(String(it.pizzaId));
      if (!p) throw httpError(400, 'A pizza in your cart no longer exists');
      name = p.name;
      unitPrice = p.price;
      ids = [p.base, p.sauce, p.cheese, ...p.veggies].map(String);
    } else if (it.type === 'custom') {
      const c = it.config || {};
      const veggies = [...new Set((Array.isArray(c.veggies) ? c.veggies : []).map(String))];
      if (veggies.length === 0) throw httpError(400, 'Pick at least one vegetable for a custom pizza');
      const picks = [
        [c.base, 'base'],
        [c.sauce, 'sauce'],
        [c.cheese, 'cheese'],
        ...veggies.map((v) => [v, 'veggie']),
      ];
      ids = [];
      for (const [id, category] of picks) {
        const item = inv.get(String(id));
        if (!item || item.category !== category) throw httpError(400, 'Invalid ingredient selection');
        ids.push(String(id));
        unitPrice += item.price;
      }
      name = 'Custom Pizza';
    } else {
      throw httpError(400, 'Unknown item type');
    }

    const parts = ids.map((id) => inv.get(id));
    if (parts.some((p) => !p)) throw httpError(400, 'An ingredient is no longer available');
    const by = (cat) => parts.filter((p) => p.category === cat).map((p) => p.name);

    ids.forEach((id) => usage.set(id, (usage.get(id) || 0) + qty));
    orderItems.push({
      name,
      qty,
      unitPrice,
      details: { base: by('base')[0], sauce: by('sauce')[0], cheese: by('cheese')[0], veggies: by('veggie') },
    });
    total += unitPrice * qty;
  }

  for (const [id, need] of usage) {
    const item = inv.get(id);
    if (item.quantity < need) throw httpError(409, `Sorry, we don't have enough ${item.name} right now`);
  }

  return { orderItems, total, usage: [...usage].map(([item, qty]) => ({ item, qty })) };
}

/**
 * Atomically decrements stock. Each decrement is guarded by quantity >= needed,
 * so stock can never go negative even with concurrent orders. If any item fails,
 * the ones already taken are returned and false is reported.
 */
async function decrementStock(usage) {
  const done = [];
  for (const u of usage) {
    const r = await Inventory.findOneAndUpdate(
      { _id: u.item, quantity: { $gte: u.qty } },
      { $inc: { quantity: -u.qty } }
    );
    if (!r) {
      for (const d of done) await Inventory.updateOne({ _id: d.item }, { $inc: { quantity: d.qty } });
      return false;
    }
    done.push(u);
  }
  return true;
}

module.exports = { resolveCart, decrementStock };
