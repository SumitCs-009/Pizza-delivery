const router = require('express').Router();
const Inventory = require('../models/Inventory');
const Pizza = require('../models/Pizza');
const { auth } = require('../middleware/auth');
const { wrap } = require('../utils/helpers');

// Customer-facing menu: pizza varieties + builder options. Stock numbers are
// not exposed, only an inStock flag.
router.get(
  '/',
  auth,
  wrap(async (req, res) => {
    const items = await Inventory.find().sort({ category: 1, name: 1 });
    const stock = new Map(items.map((i) => [String(i._id), i.quantity > 0]));

    const options = { base: [], sauce: [], cheese: [], veggie: [] };
    for (const i of items) {
      options[i.category].push({ id: i._id, name: i.name, price: i.price, inStock: i.quantity > 0 });
    }

    const pizzas = (await Pizza.find().populate('base sauce cheese veggies').sort({ price: 1 })).map((p) => ({
      id: p._id,
      name: p.name,
      description: p.description,
      emoji: p.emoji,
      price: p.price,
      ingredients: [p.base.name, p.sauce.name, p.cheese.name, ...p.veggies.map((v) => v.name)],
      inStock: [p.base, p.sauce, p.cheese, ...p.veggies].every((x) => stock.get(String(x._id))),
    }));

    res.json({ pizzas, options });
  })
);

module.exports = router;
