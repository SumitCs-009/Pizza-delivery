const nodemailer = require('nodemailer');
const config = require('../config');

const { smtp } = config;
const transport = smtp.host
  ? nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
    })
  : null;

// With no SMTP configured, emails are printed to the console so the
// verification / reset links are still usable in development.
async function sendMail({ to, subject, html, text }) {
  if (!transport) {
    console.log(`\n[MAIL - dev mode, SMTP not configured]\nTo: ${to}\nSubject: ${subject}\n${text || html}\n`);
    return;
  }
  await transport.sendMail({ from: smtp.from, to, subject, html, text });
}

module.exports = { sendMail };
