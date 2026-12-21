const r = require('express').Router();
const { User, Post, Notification } = require('../models');
const { optional, required, canView, pop, fmt, notify } = require('../lib');
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

r.get('/search', required, async (req, res) => {
  const q = (req.query.q || '').toLowerCase().trim();
  if (!q) return res.json([]);
  const us = await User.find({ username: { $regex: '^' + esc(q) } }).select('username isPublic avatar followers').limit(20);
  res.json(us.map(u => ({ username: u.username, avatar: u.avatar, isPublic: u.isPublic, followers: u.followers.length })));
});

r.patch('/me/privacy', required, async (req, res) => {
  req.user.isPublic = !!req.body.isPublic; await req.user.save();
  res.json({ isPublic: req.user.isPublic });
});

// Edit my profile: bio (150 chars) and a small square photo
r.patch('/me', required, async (req, res) => {
  const set = {};
  if (typeof req.body.bio === 'string') set.bio = req.body.bio.trim().slice(0, 150);
  if (typeof req.body.avatar === 'string') {
    const a = req.body.avatar;
    if (a && (!a.startsWith('data:image/') || a.length > 80000)) return res.status(400).json({ error: 'Profile photo is too large' });
    set.avatar = a;
  }
  await User.updateOne({ _id: req.user._id }, { $set: set });
  res.json(set);
});

// Private accounts: accept or decline a follow request
r.post('/requests/:username/:action', required, async (req, res) => {
  const f = await User.findOne({ username: req.params.username.toLowerCase() });
  if (!f || !req.user.followRequests.some(i => i.equals(f._id))) return res.status(404).json({ error: 'No such request' });
  await User.updateOne({ _id: req.user._id }, { $pull: { followRequests: f._id } });
  if (req.params.action === 'accept') {
    await User.updateOne({ _id: f._id }, { $addToSet: { following: req.user._id } });
    await User.updateOne({ _id: req.user._id }, { $addToSet: { followers: f._id } });
    await notify(f._id, req.user._id, 'accepted');
  }
  res.json({ ok: true });
});

r.get('/:username', optional, async (req, res) => {
  const t = await User.findOne({ username: req.params.username.toLowerCase() });
  if (!t) return res.status(404).json({ error: 'User not found' });
  const me = req.user, visible = canView(t, me);
  const posts = visible ? await pop(Post.find({ author: t._id }).sort({ _id: -1 }).limit(50)) : [];
  res.json({
    username: t.username, bio: t.bio, avatar: t.avatar, isPublic: t.isPublic, isMe: !!me && me._id.equals(t._id),
    isFollowing: !!me && me.following.some(i => i.equals(t._id)),
    requested: !!me && t.followRequests.some(i => i.equals(me._id)),
    followers: t.followers.length, following: t.following.length, postCount: await Post.countDocuments({ author: t._id }),
    locked: !visible, posts: posts.map(p => fmt(p, me))
  });
});

// Follow / unfollow / request / cancel request. Returns the new state.
r.post('/:username/follow', required, async (req, res) => {
  const t = await User.findOne({ username: req.params.username.toLowerCase() }), me = req.user;
  if (!t || t._id.equals(me._id)) return res.status(400).json({ error: 'Cannot follow this user' });
  if (me.following.some(i => i.equals(t._id))) {
    await User.updateOne({ _id: me._id }, { $pull: { following: t._id } });
    await User.updateOne({ _id: t._id }, { $pull: { followers: me._id } });
    return res.json({ state: 'none' });
  }
  if (t.followRequests.some(i => i.equals(me._id))) {
    await User.updateOne({ _id: t._id }, { $pull: { followRequests: me._id } });
    await Notification.deleteOne({ to: t._id, from: me._id, type: 'request' });
    return res.json({ state: 'none' });
  }
  if (t.isPublic) {
    await User.updateOne({ _id: me._id }, { $addToSet: { following: t._id } });
    await User.updateOne({ _id: t._id }, { $addToSet: { followers: me._id } });
    await notify(t._id, me._id, 'follow');
    return res.json({ state: 'following' });
  }
  await User.updateOne({ _id: t._id }, { $addToSet: { followRequests: me._id } });
  await notify(t._id, me._id, 'request');
  res.json({ state: 'requested' });
});
module.exports = r;
