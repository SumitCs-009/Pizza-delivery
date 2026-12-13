require('dotenv').config();

const env = process.env;

module.exports = {
  port: Number(env.PORT) || 5000,
  mongoUri: env.MONGO_URI || 'mongodb://127.0.0.1:27017/pizza_app',
  jwtSecret: env.JWT_SECRET || 'dev-secret-change-me',
  clientUrl: (env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, ''),
  admin: {
    email: (env.ADMIN_EMAIL || 'admin@pizza.local').toLowerCase(),
    password: env.ADMIN_PASSWORD || 'Admin@12345',
  },
  razorpay: {
    keyId: env.RAZORPAY_KEY_ID || '',
    keySecret: env.RAZORPAY_KEY_SECRET || '',
  },
  smtp: {
    host: env.SMTP_HOST || '',
    port: Number(env.SMTP_PORT) || 587,
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.MAIL_FROM || 'Pizza Palace <no-reply@pizza.local>',
  },
  stockCron: env.STOCK_CHECK_CRON || '*/5 * * * *',
};
