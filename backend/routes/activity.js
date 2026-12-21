const r = require('express').Router();
const { Notification, Message } = require('../models');
const { required } = require('../lib');
r.use(required);

r.get('/counts', async (req, res) => res.json({
  notifications: await Notification.countDocuments({ to: req.user._id, read: false }),
  messages: await Message.countDocuments({ to: req.user._id, read: false })
}));

r.get('/notifications', async (req, res) => {
  const list = (await Notification.find({ to: req.user._id }).sort('-updatedAt').limit(50).populate('from', 'username avatar')).filter(n => n.from);
  const out = list.map(n => ({ id: n._id, type: n.type, from: n.from.username, avatar: n.from.avatar, post: n.post, text: n.text, read: n.read, at: n.updatedAt,
    pending: n.type === 'request' && req.user.followRequests.some(i => i.equals(n.from._id)) }));
  await Notification.updateMany({ to: req.user._id, read: false }, { $set: { read: true } }, { timestamps: false });
  res.json(out);
});
module.exports = r;
