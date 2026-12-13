const router = require('express').Router();
const crypto = require('crypto');
const Razorpay = require('razorpay');
const config = require('../config');
const Order = require('../models/Order');
const { auth, requireRole } = require('../middleware/auth');
const { wrap, httpError } = require('../utils/helpers');
const { resolveCart, decrementStock } = require('../services/orderService');

const { keyId, keySecret } = config.razorpay;
const razorpay = keyId && keySecret ? new Razorpay({ key_id: keyId, key_secret: keySecret }) : null;
// With no Razorpay keys configured the app runs in MOCK payment mode (dev/testing only).
const MOCK = !razorpay;
if (MOCK) console.warn('Razorpay keys not set: running in MOCK payment mode (no real payment checkout).');

router.use(auth, requireRole('user'));

router.get('/mode', (req, res) => res.json({ mock: MOCK }));

// Step 1: validate cart, price it on the server, create a Razorpay order.
router.post(
  '/create-order',
  wrap(async (req, res) => {
    const { orderItems, total, usage } = await resolveCart(req.body && req.body.items);

    let rzOrder;
    if (MOCK) {
      rzOrder = { id: `mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, amount: Math.round(total * 100), currency: 'INR' };
    } else {
      rzOrder = await razorpay.orders.create({
        amount: Math.round(total * 100), // paise
        currency: 'INR',
        receipt: `rcpt_${Date.now()}`,
      });
    }

    const order = await Order.create({
      user: req.user._id,
      items: orderItems,
      total,
      usage,
      razorpayOrderId: rzOrder.id,
      status: 'Pending Payment',
    });

    res.json({
      mock: MOCK,
      orderId: order._id,
      razorpayOrderId: rzOrder.id,
      amount: rzOrder.amount,
      currency: rzOrder.currency,
      keyId,
    });
  })
);

// Marks a pending order paid and decrements stock. Idempotent.
async function confirmOrder(order, paymentId) {
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, status: 'Pending Payment' },
    { status: 'Order Received', paid: true, razorpayPaymentId: paymentId },
    { returnDocument: 'after' }
  );
  if (!claimed) return order; // already confirmed

  const ok = await decrementStock(claimed.usage);
  if (!ok) {
    claimed.status = 'Cancelled';
    claimed.note = 'Ingredients ran out while paying. Payment needs to be refunded.';
    await claimed.save();
    throw httpError(409, 'Sorry, an ingredient just ran out. Your payment will be refunded.');
  }
  return claimed;
}

// Step 2: verify the signature Razorpay returns, then confirm order + decrement stock.
router.post(
  '/verify',
  wrap(async (req, res) => {
    if (MOCK) throw httpError(400, 'Razorpay is not configured; use mock payment');
    const { razorpay_order_id: rzOrderId, razorpay_payment_id: rzPaymentId, razorpay_signature: sig } = req.body || {};
    if (!rzOrderId || !rzPaymentId || !sig) throw httpError(400, 'Missing payment details');

    const order = await Order.findOne({ razorpayOrderId: rzOrderId, user: req.user._id });
    if (!order) throw httpError(404, 'Order not found');

    const expected = crypto.createHmac('sha256', keySecret).update(`${rzOrderId}|${rzPaymentId}`).digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(String(sig));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      await Order.updateOne({ _id: order._id, status: 'Pending Payment' }, { status: 'Payment Failed' });
      throw httpError(400, 'Payment verification failed');
    }
    res.json({ order: await confirmOrder(order, rzPaymentId) });
  })
);

// Mock "Success" / "Failure" button. Only exists when Razorpay keys are NOT configured.
router.post(
  '/mock-verify',
  wrap(async (req, res) => {
    if (!MOCK) throw httpError(403, 'Mock payments are disabled when Razorpay is configured');
    const { razorpay_order_id: rzOrderId, success } = req.body || {};
    const order = await Order.findOne({ razorpayOrderId: String(rzOrderId || ''), user: req.user._id });
    if (!order) throw httpError(404, 'Order not found');
    if (!success) {
      await Order.updateOne({ _id: order._id, status: 'Pending Payment' }, { status: 'Payment Failed' });
      throw httpError(400, 'Payment failed');
    }
    res.json({ order: await confirmOrder(order, `mock_pay_${Date.now()}`) });
  })
);

module.exports = router;
