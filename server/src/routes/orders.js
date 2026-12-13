const router = require('express').Router();
const Order = require('../models/Order');
const { auth, requireRole } = require('../middleware/auth');
const { wrap } = require('../utils/helpers');

// The user dashboard polls this endpoint to show live order status.
router.get(
  '/mine',
  auth,
  requireRole('user'),
  wrap(async (req, res) => {
    const orders = await Order.find({ user: req.user._id, paid: true })
      .select('-usage -razorpayOrderId')
      .sort({ createdAt: -1 })
      .limit(20);
    res.json({ orders });
  })
);

module.exports = router;
