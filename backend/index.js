require('dotenv').config();
const express = require('express'), mongoose = require('mongoose'), cors = require('cors'), helmet = require('helmet'), rateLimit = require('express-rate-limit');
const app = express();
app.use(cors({ origin: process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : true }));
app.set('trust proxy', 1); // Render sits behind a proxy
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })); // secure headers
// Rate limits (skipped in DEV_OTP test mode so the smoke test can run repeatedly)
const limit = (max, windowMs) => rateLimit({ windowMs, limit: max, standardHeaders: 'draft-7', legacyHeaders: false, skip: () => process.env.DEV_OTP === 'true', message: { error: 'Too many requests. Please slow down and try again shortly.' } });
app.use('/api', limit(600, 60 * 1000));          // general: 600 requests/min per IP
app.use('/api/auth', limit(30, 15 * 60 * 1000)); // login/signup/OTP: 30 per 15 min per IP
app.use(express.json({ limit: '12mb' })); // stories can carry short videos
app.get('/', (_, res) => res.send('API running'));
for (const [path, file] of [['auth', 'auth'], ['posts', 'posts'], ['users', 'users'], ['messages', 'messages'], ['stories', 'stories'], ['me', 'activity']])
  app.use('/api/' + path, require('./routes/' + file));
app.use((err, req, res, next) => { console.error(err); res.status(500).json({ error: 'Server error' }); });
console.log("MongoDB variable detected:", !!process.env.MONGODB_URI);
mongoose.connect(process.env.MONGODB_URI)
  .then(() => app.listen(process.env.PORT || 5000, () => console.log('Server up')))
  .catch(e => { console.error(e); process.exit(1); });
