// v2 collections: users, posts, messages, stories, notifications (v1 used only users + posts).
const m = require('mongoose'), { Schema } = m, ref = n => ({ type: Schema.Types.ObjectId, ref: n });

const userSchema = new Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  username: { type: String, unique: true, sparse: true, lowercase: true, trim: true }, // sparse: pending signups have none
  passwordHash: String,
  bio: { type: String, default: '', maxlength: 150 },
  avatar: { type: String, default: '' }, // small square photo as a data URL
  isPublic: { type: Boolean, default: true },
  followers: [ref('User')], following: [ref('User')],
  followRequests: [ref('User')], // people waiting for approval (private accounts)
  otp: { hash: String, expires: Date, attempts: { type: Number, default: 0 }, sentAt: Date, purpose: String }, // signup | reset
  pending: { username: String, passwordHash: String }, // signup details held until the OTP is verified
  expireAt: Date // TTL: abandoned signups auto-delete
}, { timestamps: true });
userSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

const postSchema = new Schema({
  author: ref('User'), text: { type: String, default: '', maxlength: 2000 }, image: { type: String, default: '' }, editedAt: Date,
  likes: [ref('User')],
  comments: [{ user: ref('User'), username: String, text: { type: String, maxlength: 500 }, createdAt: { type: Date, default: Date.now },
    parent: Schema.Types.ObjectId, likes: [ref('User')] }] // parent = top-level comment id when this is a reply
}, { timestamps: true });
postSchema.index({ author: 1, _id: -1 });

const messageSchema = new Schema({
  from: ref('User'), to: ref('User'), text: { type: String, default: '', maxlength: 1000 }, image: { type: String, default: '' },
  read: { type: Boolean, default: false }
}, { timestamps: true });
messageSchema.index({ from: 1, to: 1, createdAt: -1 }); messageSchema.index({ to: 1, read: 1 });

const storySchema = new Schema({
  author: ref('User'), media: String, kind: { type: String, enum: ['image', 'video'] }, viewers: [ref('User')],
  createdAt: { type: Date, default: Date.now, expires: 86400 } // auto-deleted after 24h
});

const notificationSchema = new Schema({
  to: ref('User'), from: ref('User'), post: ref('Post'), text: String,
  type: { type: String, enum: ['like', 'comment', 'reply', 'follow', 'request', 'accepted'] },
  read: { type: Boolean, default: false }
}, { timestamps: true });
notificationSchema.index({ to: 1, updatedAt: -1 });

module.exports = {
  User: m.model('User', userSchema), Post: m.model('Post', postSchema), Message: m.model('Message', messageSchema),
  Story: m.model('Story', storySchema), Notification: m.model('Notification', notificationSchema)
};
