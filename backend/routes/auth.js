const r = require('express').Router(), bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const crypto = require('crypto'), nodemailer = require('nodemailer');
const { User } = require('../models');

const sign = id => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const hash = (e, o) => crypto.createHmac('sha256', process.env.JWT_SECRET).update(e + o).digest('hex');
const clean = e => (e || '').toLowerCase().trim();
const pub = u => ({ username: u.username, isPublic: u.isPublic });
const DEV = process.env.DEV_OTP === 'true'; // local testing only: returns the code in the response

// Brevo HTTPS API (works on Render free tier) or SMTP fallback.
async function sendMail(to, subject, text) {
  if (process.env.BREVO_API_KEY) {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender: { email: process.env.MAIL_FROM, name: 'Vibely' }, to: [{ email: to }], subject, textContent: text })
    });
    if (!res.ok) throw new Error('Brevo error ' + res.status + ' ' + await res.text());
  } else {
    await nodemailer.createTransport({ host: process.env.SMTP_HOST, port: +process.env.SMTP_PORT || 587, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } })
      .sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
  }
}
async function issue(email, purpose, extra = {}) { // stores a hashed 6-digit code on the user document
  const code = String(crypto.randomInt(100000, 1000000));
  await User.updateOne({ email }, { $set: { otp: { hash: hash(email, code), expires: new Date(Date.now() + 600000), attempts: 0, sentAt: new Date(), purpose }, ...extra } }, { upsert: purpose === 'signup' });
  return code;
}
async function deliver(email, code, label, res) {
  if (DEV) { console.log(`[DEV] ${label} code for ${email}: ${code}`); return res.json({ ok: true, devOtp: code }); }
  try { await sendMail(email, `Your Vibely ${label} code`, `Your code is ${code}. It expires in 10 minutes.`); }
  catch (e) { console.error(e); return res.status(500).json({ error: 'Could not send email' }); }
  res.json({ ok: true });
}
const check = (u, purpose, email, otp) => {
  const o = u?.otp;
  if (!o?.hash || o.purpose !== purpose || o.expires < new Date() || o.attempts >= 5) return 'expired';
  return o.hash === hash(email, String(otp || '').trim()) ? 'ok' : 'bad';
};
const cooling = u => u?.otp?.sentAt && Date.now() - u.otp.sentAt < 30000;
const badCreds = (username, password) => !/^[a-z0-9_.]{3,20}$/.test(username) ? 'Username: 3-20 chars, letters, numbers, _ or .'
  : password.length < 8 ? 'Password must be at least 8 characters' : null;

// Signup step 1: email + username + password together -> send code
r.post('/signup', async (req, res) => {
  const email = clean(req.body.email), username = clean(req.body.username), password = req.body.password || '';
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email' });
  const bad = badCreds(username, password); if (bad) return res.status(400).json({ error: bad });
  const u = await User.findOne({ email });
  if (u?.username) return res.status(409).json({ error: 'An account with this email already exists' });
  if (await User.exists({ username })) return res.status(409).json({ error: 'Username already taken' });
  if (cooling(u)) return res.status(429).json({ error: 'Please wait 30 seconds before requesting another code' });
  const code = await issue(email, 'signup', { pending: { username, passwordHash: await bcrypt.hash(password, 10) }, expireAt: new Date(Date.now() + 3600000) });
  await deliver(email, code, 'signup', res);
});

// Signup step 2: verify code -> account is created and logged in
r.post('/verify', async (req, res) => {
  const email = clean(req.body.email), u = await User.findOne({ email });
  if (!u || u.username || !u.pending?.username) return res.status(400).json({ error: 'Code expired. Start again' });
  const c = check(u, 'signup', email, req.body.otp);
  if (c === 'expired') return res.status(400).json({ error: 'Code expired. Start again' });
  if (c === 'bad') { await User.updateOne({ email }, { $inc: { 'otp.attempts': 1 } }); return res.status(400).json({ error: 'Wrong code' }); }
  try {
    const user = await User.findOneAndUpdate({ email, username: { $exists: false } },
      { $set: { username: u.pending.username, passwordHash: u.pending.passwordHash }, $unset: { otp: 1, pending: 1, expireAt: 1 } }, { new: true });
    res.json({ token: sign(user._id), user: pub(user) });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: 'That username was just taken. Start again with another' });
    throw e;
  }
});

// Forgot password: always answers "ok" so emails can't be probed
r.post('/forgot', async (req, res) => {
  const email = clean(req.body.email), u = await User.findOne({ email, username: { $exists: true } });
  if (!u || cooling(u)) return res.json({ ok: true });
  await deliver(email, await issue(email, 'reset'), 'password reset', res);
});
r.post('/reset', async (req, res) => {
  const email = clean(req.body.email), password = req.body.password || '';
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  const u = await User.findOne({ email, username: { $exists: true } }), c = check(u, 'reset', email, req.body.otp);
  if (c === 'expired') return res.status(400).json({ error: 'Code expired. Request a new one' });
  if (c === 'bad') { await User.updateOne({ email }, { $inc: { 'otp.attempts': 1 } }); return res.status(400).json({ error: 'Wrong code' }); }
  await User.updateOne({ email }, { $set: { passwordHash: await bcrypt.hash(password, 10) }, $unset: { otp: 1 } });
  res.json({ ok: true });
});

r.post('/login', async (req, res) => {
  const user = await User.findOne({ email: clean(req.body.email) });
  if (!user?.passwordHash || !(await bcrypt.compare(req.body.password || '', user.passwordHash))) return res.status(401).json({ error: 'Invalid email or password' });
  res.json({ token: sign(user._id), user: pub(user) });
});
module.exports = r;
