# Vibely (v2): social app

Two independent projects: `backend/` (Node, Express, Mongoose -> Render) and `frontend/` (React + React-Bootstrap, Vite -> Vercel/Netlify). Database: MongoDB Atlas.

> v2 uses **5 collections** (users, posts, messages, stories, notifications). The Round 1 assignment allowed only 2 (users, posts), so keep the v1 repo/branch for that submission.

## What's new in v2
Single-form signup (email + username + password, then OTP) · forgot password · dark mode · split-screen auth page with logo ·
left sidebar (Home, Search, Messages, Notifications, Create, Profile) · likes/comments/follow notifications with unread badges ·
Instagram-style DMs (text + photos, unread counts, "Seen") · 24-hour stories (photo/video) · private accounts approve or decline follow requests.

## Run locally
```bash
cd backend && cp .env.example .env     # MONGODB_URI, JWT_SECRET, DEV_OTP=true (codes print in the terminal)
npm install && npm run dev             # http://localhost:5000
cd frontend && cp .env.example .env && npm install && npm run dev   # http://localhost:5173
```

## Test
1. **Automatic:** backend running with `DEV_OTP=true`, then `cd backend && npm run smoke` (about 40 checks: signup, forgot password, posts, likes, comments, notifications, stories, messages, privacy, follow requests).
2. **Manual:** use a normal window (A) and an incognito window (B).
   - Signup shows email, username and password together; the code appears in the backend terminal.
   - B follows A, likes and comments: A's sidebar shows red badges; open Notifications to clear them.
   - A switches to Private (profile page); C requests to follow, A accepts or declines under Notifications.
   - Create -> Story; the ring appears at the top of Home; open it, tap right/left to move. Stories vanish after 24h.
   - Messages: open B's profile -> Message; both sides see chats update within a few seconds.
   - Toggle dark mode in the sidebar; shrink the window to see the phone layout.

## Deploy
Same as before: Atlas -> Render (`backend`, env: MONGODB_URI, JWT_SECRET, CLIENT_URL, BREVO_API_KEY, MAIL_FROM; never DEV_OTP) -> Vercel/Netlify (`frontend`, env VITE_API_URL=https://<app>.onrender.com/api).
Stories/photos are stored in MongoDB as base64 (fine for a demo; use Cloudinary or S3 for real traffic).

## v2.1 additions
- **Edit / delete your own posts** (pencil and trash icons; edited posts show "· edited"; deleting also removes related notifications)
- **Profile bio and photo** (Edit profile on your own page; photos are cropped to 160px squares and show in posts, search, chats, stories and notifications)
- **Loading skeletons and toast messages** instead of spinners and browser alerts
- **Comment replies and likes on comments** (replies are one level deep; the person you reply to gets a notification)
- **Security:** `helmet` headers and rate limits (600 requests/min per IP overall, 30 per 15 min on login/signup/OTP routes).
  Rate limits are switched off when `DEV_OTP=true` so `npm run smoke` can run repeatedly. Never set `DEV_OTP` in production.
- `npm install` in `backend/` pulls the two new packages (helmet, express-rate-limit).
