const mongoose = require('mongoose');

const ref = { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory', required: true };

const pizzaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    description: String,
    emoji: { type: String, default: '🍕' },
    price: { type: Number, required: true, min: 0 },
    base: ref,
    sauce: ref,
    cheese: ref,
    veggies: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Inventory' }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Pizza', pizzaSchema);
