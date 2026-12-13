const mongoose = require('mongoose');

const FLOW = ['Order Received', 'In Kitchen', 'Sent to Delivery'];

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: [
      {
        name: String,
        qty: Number,
        unitPrice: Number,
        details: {
          base: String,
          sauce: String,
          cheese: String,
          veggies: [String],
        },
      },
    ],
    total: { type: Number, required: true },
    // Inventory consumed by this order; decremented once payment is verified
    usage: [{ item: { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory' }, qty: Number }],
    status: {
      type: String,
      enum: ['Pending Payment', 'Payment Failed', 'Cancelled', ...FLOW],
      default: 'Pending Payment',
      index: true,
    },
    paid: { type: Boolean, default: false },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: String,
    note: String,
  },
  { timestamps: true }
);

const Order = mongoose.model('Order', orderSchema);
Order.FLOW = FLOW;
module.exports = Order;
