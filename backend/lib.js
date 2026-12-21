const jwt = require('jsonwebtoken');
const { User, Notification } = require('./models');
const load = async req => {
  const h = req.headers.authorization;
  if (!h) return null;
  try { return await User.findById(jwt.verify(h.split(' ')[1], process.env.JWT_SECRET).id); } catch { return null; }
};
exports.optional = async (req, _res, next) => { req.user = await load(req); next(); };
exports.required = async (req, res, next) => {
  req.user = await load(req);
  req.user ? next() : res.status(401).json({ error: 'Please log in' });
};
// Public, or it's me, or I follow them (following a private account only happens after they accept).
exports.canView = (a, me) => a.isPublic || (!!me && (me._id.equals(a._id) || me.following.some(i => i.equals(a._id))));
exports.pop = q => q.populate('author', 'username isPublic avatar').populate('likes', 'username');
exports.fmt = (p, me) => ({
  id: p._id, author: { username: p.author.username, isPublic: p.author.isPublic, avatar: p.author.avatar || '' },
  text: p.text, image: p.image, createdAt: p.createdAt, editedAt: p.editedAt || null,
  likeCount: p.likes.length, likedBy: p.likes.map(u => u.username),
  liked: !!me && p.likes.some(u => u._id.equals(me._id)),
  commentCount: p.comments.length,
  comments: p.comments.map(c => ({ id: c._id, username: c.username, text: c.text, createdAt: c.createdAt, parent: c.parent || null,
    likeCount: c.likes.length, liked: !!me && c.likes.some(i => i.equals(me._id)) }))
});
// Create (or refresh) a notification. Comments are always new; other types are de-duplicated.
exports.notify = async (to, from, type, { post, text } = {}) => {
  if (to.equals(from)) return;
  const f = { to, from, type, ...(post && { post }) };
  if (type === 'comment' || type === 'reply') return Notification.create({ ...f, text });
  await Notification.updateOne(f, { $set: { read: false, text: text || '' } }, { upsert: true });
};
