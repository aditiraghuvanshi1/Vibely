const r = require('express').Router();
const { User, Message } = require('../models');
const { required } = require('../lib');
r.use(required);

// Inbox: latest message per person + unread count
r.get('/conversations', async (req, res) => {
  const me = req.user._id;
  const rows = await Message.aggregate([
    { $match: { $or: [{ from: me }, { to: me }] } }, { $sort: { createdAt: -1 } },
    { $group: { _id: { $cond: [{ $eq: ['$from', me] }, '$to', '$from'] }, last: { $first: '$$ROOT' },
      unread: { $sum: { $cond: [{ $and: [{ $eq: ['$to', me] }, { $eq: ['$read', false] }] }, 1, 0] } } } },
    { $sort: { 'last.createdAt': -1 } }, { $limit: 50 }]);
  const us = await User.find({ _id: { $in: rows.map(x => x._id) } }).select('username avatar');
  const name = Object.fromEntries(us.map(u => [u._id.toString(), u.username])), av = Object.fromEntries(us.map(u => [u._id.toString(), u.avatar]));
  res.json(rows.map(x => ({ username: name[x._id.toString()], avatar: av[x._id.toString()], text: x.last.text || '📷 Photo', mine: x.last.from.equals(me), at: x.last.createdAt, unread: x.unread })).filter(c => c.username));
});

// Open a chat (marks their messages as seen)
r.get('/with/:username', async (req, res) => {
  const o = await User.findOne({ username: req.params.username.toLowerCase() }), me = req.user._id;
  if (!o) return res.status(404).json({ error: 'User not found' });
  const msgs = await Message.find({ $or: [{ from: me, to: o._id }, { from: o._id, to: me }] }).sort('-createdAt').limit(100);
  await Message.updateMany({ from: o._id, to: me, read: false }, { $set: { read: true } }, { timestamps: false });
  res.json({ user: { username: o.username, avatar: o.avatar }, messages: msgs.reverse().map(m => ({ id: m._id, mine: m.from.equals(me), text: m.text, image: m.image, read: m.read, at: m.createdAt })) });
});

r.post('/to/:username', async (req, res) => {
  const o = await User.findOne({ username: req.params.username.toLowerCase() });
  if (!o || o._id.equals(req.user._id)) return res.status(400).json({ error: 'Cannot message this user' });
  const text = (req.body.text || '').trim().slice(0, 1000), image = req.body.image || '';
  if (!text && !image) return res.status(400).json({ error: 'Write a message' });
  if (image && (!image.startsWith('data:image/') || image.length > 2.5e6)) return res.status(400).json({ error: 'Invalid image' });
  await Message.create({ from: req.user._id, to: o._id, text, image });
  res.json({ ok: true });
});
module.exports = r;
