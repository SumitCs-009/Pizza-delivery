const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');
const config = require('./config');
const { ensureAdmin, seedMenu } = require('./seed');
const { startStockAlertJob } = require('./jobs/stockAlert');

const app = express();
app.use(helmet());
app.use(cors({ origin: config.clientUrl }));
app.use(express.json({ limit: '100kb' }));

app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 100, standardHeaders: true, legacyHeaders: false }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/menu', require('./routes/menu'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/admin', require('./routes/admin'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.name === 'ValidationError' || err.name === 'CastError') err.status = 400;
  if (err.code === 11000) {
    err.status = 409;
    err.message = 'Duplicate value';
  }
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Something went wrong' : err.message, code: err.code && typeof err.code === 'string' ? err.code : undefined });
});

async function main() {
  await mongoose.connect(config.mongoUri);
  console.log('MongoDB connected');
  await ensureAdmin();
  await seedMenu();
  startStockAlertJob();
  app.listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));
}

main().catch((e) => {
  console.error('Failed to start:', e);
  process.exit(1);
});
