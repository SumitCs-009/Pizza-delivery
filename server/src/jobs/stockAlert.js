const cron = require('node-cron');
const config = require('../config');
const Inventory = require('../models/Inventory');
const { sendMail } = require('../utils/mailer');

/**
 * Finds items below their threshold and emails the admin once per "low" episode.
 * `alerted` prevents an email every run; it resets when the item is restocked
 * to or above its threshold, so the next drop triggers a fresh alert.
 */
async function checkLowStock() {
  const low = await Inventory.find({ $expr: { $lt: ['$quantity', '$threshold'] } }).sort({ category: 1, name: 1 });
  const fresh = low.filter((i) => !i.alerted);

  if (fresh.length) {
    const rows = low
      .map((i) => `${i.alerted ? '  ' : '* '}${i.category.padEnd(7)} ${i.name.padEnd(24)} stock ${i.quantity} (threshold ${i.threshold})`)
      .join('\n');
    const htmlRows = low
      .map(
        (i) =>
          `<tr><td>${i.category}</td><td>${i.name}</td><td><b>${i.quantity}</b></td><td>${i.threshold}</td><td>${i.alerted ? '' : 'NEW'}</td></tr>`
      )
      .join('');

    await sendMail({
      to: config.admin.email,
      subject: `Low stock alert: ${fresh.length} item${fresh.length > 1 ? 's' : ''} below threshold`,
      text: `These inventory items are below their threshold (* = newly low):\n\n${rows}\n\nPlease restock from the admin dashboard.`,
      html: `<p>These inventory items are below their threshold:</p>
<table border="1" cellpadding="6" style="border-collapse:collapse"><tr><th>Category</th><th>Item</th><th>Stock</th><th>Threshold</th><th></th></tr>${htmlRows}</table>
<p>Please restock from the admin dashboard.</p>`,
    });
    // Mark only after the mail was sent successfully; failures are retried next run.
    await Inventory.updateMany({ _id: { $in: fresh.map((i) => i._id) } }, { alerted: true });
  }

  const reset = await Inventory.updateMany({ $expr: { $gte: ['$quantity', '$threshold'] }, alerted: true }, { alerted: false });
  return { lowCount: low.length, newlyAlerted: fresh.length, reset: reset.modifiedCount };
}

function startStockAlertJob() {
  if (!cron.validate(config.stockCron)) {
    console.error(`Invalid STOCK_CHECK_CRON "${config.stockCron}", stock alerts disabled`);
    return;
  }
  cron.schedule(config.stockCron, () => {
    checkLowStock().catch((e) => console.error('[stock-alert] failed:', e.message));
  });
  console.log(`Stock alert job scheduled: ${config.stockCron}`);
}

module.exports = { checkLowStock, startStockAlertJob };
