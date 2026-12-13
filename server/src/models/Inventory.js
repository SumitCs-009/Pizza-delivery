const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ['base', 'sauce', 'cheese', 'veggie'], required: true },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    // Alert admin when quantity < threshold (configurable per item)
    threshold: { type: Number, required: true, min: 0, default: 20 },
    price: { type: Number, required: true, min: 0, default: 0 },
    // true once a low-stock email has been sent; reset when restocked above threshold
    alerted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

inventorySchema.index({ category: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Inventory', inventorySchema);
