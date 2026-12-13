const router = require('express').Router();
const Inventory = require('../models/Inventory');
const Order = require('../models/Order');
const { auth, requireRole } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/helpers');
const { checkLowStock } = require('../jobs/stockAlert');

router.use(auth, requireRole('admin'));

const num = (v, label) => {
  const n = Number(v);
  if (v === '' || v === null || !Number.isFinite(n) || n < 0) throw httpError(400, `${label} must be a number >= 0`);
  return n;
};

// ---- Inventory ----
router.get(
  '/inventory',
  wrap(async (req, res) => {
    res.json({ items: await Inventory.find().sort({ category: 1, name: 1 }) });
  })
);

router.post(
  '/inventory',
  wrap(async (req, res) => {
    const { name, category, quantity, threshold, price } = req.body || {};
    if (!name || !['base', 'sauce', 'cheese', 'veggie'].includes(category)) throw httpError(400, 'Name and valid category required');
    const item = await Inventory.create({
      name: String(name).trim(),
      category,
      quantity: num(quantity ?? 0, 'Quantity'),
      threshold: num(threshold ?? 20, 'Threshold'),
      price: num(price ?? 0, 'Price'),
    });
    res.status(201).json({ item });
  })
);

// Manual stock update: set an absolute quantity, or apply a +/- delta.
// Also lets the admin change the low-stock threshold and price.
router.patch(
  '/inventory/:id',
  wrap(async (req, res) => {
    const { quantity, delta, threshold, price } = req.body || {};
    const set = {};
    if (quantity !== undefined) set.quantity = Math.floor(num(quantity, 'Quantity'));
    if (threshold !== undefined) set.threshold = Math.floor(num(threshold, 'Threshold'));
    if (price !== undefined) set.price = num(price, 'Price');

    const filter = { _id: req.params.id };
    const update = {};
    if (Object.keys(set).length) update.$set = set;
    if (delta !== undefined) {
      const d = Math.trunc(Number(delta));
      if (!Number.isFinite(d)) throw httpError(400, 'Delta must be a number');
      if (quantity !== undefined) throw httpError(400, 'Send either quantity or delta, not both');
      update.$inc = { quantity: d };
      if (d < 0) filter.quantity = { $gte: -d }; // never below zero
    }
    if (!Object.keys(update).length) throw httpError(400, 'Nothing to update');

    const item = await Inventory.findOneAndUpdate(filter, update, { new: true, runValidators: true });
    if (!item) throw httpError(404, 'Item not found or not enough stock to remove');
    res.json({ item });
  })
);

// Handy for testing the alert without waiting for the cron schedule
router.post(
  '/inventory/check-now',
  wrap(async (req, res) => {
    res.json(await checkLowStock());
  })
);

// ---- Orders ----
router.get(
  '/orders',
  wrap(async (req, res) => {
    const orders = await Order.find({ paid: true })
      .populate('user', 'name email')
      .select('-usage')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ orders });
  })
);

router.patch(
  '/orders/:id/status',
  wrap(async (req, res) => {
    const { status } = req.body || {};
    if (!Order.FLOW.includes(status)) throw httpError(400, `Status must be one of: ${Order.FLOW.join(', ')}`);
    const order = await Order.findOneAndUpdate({ _id: req.params.id, paid: true }, { status }, { returnDocument:'after' }).populate(
      'user',
      'name email'
    );
    if (!order) throw httpError(404, 'Order not found');
    res.json({ order });
  })
);

module.exports = router;
