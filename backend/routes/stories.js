const r = require('express').Router();
const { User, Story } = require('../models');
const { required, canView } = require('../lib');
r.use(required);
const live = () => ({ createdAt: { $gt: new Date(Date.now() - 864e5) } }); // last 24 hours only

r.post('/', async (req, res) => {
  const m = req.body.media || '', kind = m.startsWith('data:video/') ? 'video' : m.startsWith('data:image/') ? 'image' : null;
  if (!kind || m.length > 8.5e6) return res.status(400).json({ error: 'Add a photo or a video under 6 MB' });
  const s = await Story.create({ author: req.user._id, media: m, kind });
  res.json({ id: s._id });
});

// Story ring list (no media payload): me first, then unseen, then seen
r.get('/', async (req, res) => {
  const me = req.user, authors = await Story.distinct('author', live());
  const us = (await User.find({ _id: { $in: authors } }).select('username isPublic avatar')).filter(u => canView(u, me));
  const st = await Story.find({ author: { $in: us.map(u => u._id) }, ...live() }).select('-media').sort('createdAt');
  const out = us.map(u => {
    const mine = st.filter(s => s.author.equals(u._id));
    return { username: u.username, avatar: u.avatar, mine: u._id.equals(me._id), count: mine.length, allSeen: mine.every(s => s.viewers.some(v => v.equals(me._id))), at: mine[mine.length - 1]?.createdAt };
  }).filter(x => x.count);
  out.sort((a, b) => b.mine - a.mine || a.allSeen - b.allSeen || new Date(b.at) - new Date(a.at));
  res.json(out);
});

r.get('/user/:username', async (req, res) => {
  const u = await User.findOne({ username: req.params.username.toLowerCase() });
  if (!u || !canView(u, req.user)) return res.status(403).json({ error: 'This account is private' });
  const st = await Story.find({ author: u._id, ...live() }).sort('createdAt'), mine = u._id.equals(req.user._id);
  await Story.updateMany({ author: u._id, viewers: { $ne: req.user._id } }, { $addToSet: { viewers: req.user._id } }, { timestamps: false });
  res.json(st.map(s => ({ id: s._id, media: s.media, kind: s.kind, at: s.createdAt, views: mine ? s.viewers.length : undefined })));
});
module.exports = r;
