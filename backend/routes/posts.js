const r = require('express').Router(), mongoose = require('mongoose');
const { User, Post, Notification } = require('../models');
const { optional, required, canView, pop, fmt, notify } = require('../lib');

const get = async (req, res) => {
  const p = mongoose.isValidObjectId(req.params.id) ? await pop(Post.findById(req.params.id)) : null;
  if (!p) { res.status(404).json({ error: 'Post not found' }); return null; }
  if (!canView(p.author, req.user)) { res.status(403).json({ error: 'This post is private' }); return null; }
  return p;
};
const own = (p, req, res) => p.author._id.equals(req.user._id) || (res.status(403).json({ error: 'You can only change your own posts' }), false);
const send = async (p, req, res) => res.json(fmt(await pop(Post.findById(p._id)), req.user));

// Public feed: public accounts + people I follow. Cursor pagination (by _id) stays fast at any depth.
r.get('/feed', optional, async (req, res) => {
  const size = 10, { before } = req.query;
  const pub = await User.find({ isPublic: true, username: { $exists: true } }).distinct('_id');
  const q = { author: { $in: [...pub, ...(req.user?.following || [])] } };
  if (before && mongoose.isValidObjectId(before)) q._id = { $lt: before };
  const posts = await pop(Post.find(q).sort({ _id: -1 }).limit(size + 1)); // one extra to know if more exist
  const hasMore = posts.length > size;
  if (hasMore) posts.pop();
  res.json({ posts: posts.map(p => fmt(p, req.user)), hasMore, nextCursor: posts.length ? posts[posts.length - 1]._id : null });
});

r.post('/', required, async (req, res) => {
  const text = (req.body.text || '').trim(), image = req.body.image || '';
  if (!text && !image) return res.status(400).json({ error: 'Add some text or an image' });
  if (image && (!image.startsWith('data:image/') || image.length > 2.5e6)) return res.status(400).json({ error: 'Invalid or too large image' });
  return send(await Post.create({ author: req.user._id, text, image }), req, res);
});

r.get('/:id', optional, async (req, res) => { const p = await get(req, res); if (p) res.json(fmt(p, req.user)); });

// Edit own post (text, optionally drop the photo)
r.patch('/:id', required, async (req, res) => {
  const p = await get(req, res); if (!p || !own(p, req, res)) return;
  const text = (req.body.text || '').trim().slice(0, 2000), rm = !!req.body.removeImage;
  if (!text && (!p.image || rm)) return res.status(400).json({ error: 'A post needs text or an image' });
  await Post.updateOne({ _id: p._id }, { $set: { text, editedAt: new Date(), ...(rm && { image: '' }) } }, { timestamps: false });
  return send(p, req, res);
});

r.delete('/:id', required, async (req, res) => {
  const p = await get(req, res); if (!p || !own(p, req, res)) return;
  await Post.deleteOne({ _id: p._id });
  await Notification.deleteMany({ post: p._id });
  res.json({ ok: true });
});

r.post('/:id/like', required, async (req, res) => {
  const p = await get(req, res); if (!p) return;
  const has = p.likes.some(u => u._id.equals(req.user._id));
  await Post.updateOne({ _id: p._id }, has ? { $pull: { likes: req.user._id } } : { $addToSet: { likes: req.user._id } });
  if (!has) await notify(p.author._id, req.user._id, 'like', { post: p._id });
  return send(p, req, res);
});

// Comment, or reply to a comment (replies are one level deep: replying to a reply attaches to its top-level comment)
r.post('/:id/comments', required, async (req, res) => {
  const p = await get(req, res); if (!p) return;
  const text = (req.body.text || '').trim().slice(0, 500);
  if (!text) return res.status(400).json({ error: 'Comment cannot be empty' });
  let target = null;
  if (req.body.parent) {
    target = mongoose.isValidObjectId(req.body.parent) ? p.comments.id(req.body.parent) : null;
    if (!target) return res.status(400).json({ error: 'That comment no longer exists' });
  }
  await Post.updateOne({ _id: p._id }, { $push: { comments: { user: req.user._id, username: req.user.username, text, ...(target && { parent: target.parent || target._id }) } } });
  await notify(p.author._id, req.user._id, 'comment', { post: p._id, text: text.slice(0, 80) });
  if (target && !target.user.equals(p.author._id)) await notify(target.user, req.user._id, 'reply', { post: p._id, text: text.slice(0, 80) });
  return send(p, req, res);
});

r.post('/:id/comments/:cid/like', required, async (req, res) => {
  const p = await get(req, res); if (!p) return;
  const c = mongoose.isValidObjectId(req.params.cid) ? p.comments.id(req.params.cid) : null;
  if (!c) return res.status(404).json({ error: 'Comment not found' });
  const has = c.likes.some(i => i.equals(req.user._id));
  await Post.updateOne({ _id: p._id, 'comments._id': c._id }, { [has ? '$pull' : '$addToSet']: { 'comments.$.likes': req.user._id } });
  return send(p, req, res);
});
module.exports = r;
