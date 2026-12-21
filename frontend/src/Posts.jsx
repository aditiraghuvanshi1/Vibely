import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Form, Modal } from 'react-bootstrap';
import { api } from './api';
import { useAuth, useToast } from './ctx';
import { Avatar, ago } from './util';

export function PostCard({ post: init }) {
  const { user } = useAuth(), toast = useToast();
  const [p, setP] = useState(init), [gone, setGone] = useState(false), [editing, setEditing] = useState(false), [draft, setDraft] = useState(''), [rmImg, setRmImg] = useState(false), [askDel, setAskDel] = useState(false);
  const [showC, setShowC] = useState(false), [showL, setShowL] = useState(false), [c, setC] = useState(''), [reply, setReply] = useState(null), [burst, setBurst] = useState(false);
  const mine = user.username === p.author.username;
  const fail = (x, prev) => { setP(prev); toast(x.message, 'danger'); };
  // Optimistic updates: the UI changes instantly, then syncs with the server (rolls back on error).
  const like = async () => {
    const prev = p;
    setP({ ...p, liked: !p.liked, likeCount: p.likeCount + (p.liked ? -1 : 1), likedBy: p.liked ? p.likedBy.filter(n => n !== user.username) : [...p.likedBy, user.username] });
    try { setP(await api(`/posts/${p.id}/like`, { method: 'POST' })); } catch (x) { fail(x, prev); }
  };
  const addComment = async text => {
    const prev = p, parent = reply ? (p.comments.find(x => x.id === reply.id)?.parent || reply.id) : null, body = { text, parent: reply?.id };
    setP({ ...p, commentCount: p.commentCount + 1, comments: [...p.comments, { id: 'tmp' + Date.now(), username: user.username, text, parent, likeCount: 0, liked: false, createdAt: new Date().toISOString() }] });
    setReply(null);
    try { setP(await api(`/posts/${p.id}/comments`, { method: 'POST', body })); } catch (x) { fail(x, prev); }
  };
  const likeComment = async x => {
    const prev = p;
    setP({ ...p, comments: p.comments.map(y => y.id === x.id ? { ...y, liked: !y.liked, likeCount: y.likeCount + (y.liked ? -1 : 1) } : y) });
    try { setP(await api(`/posts/${p.id}/comments/${x.id}/like`, { method: 'POST' })); } catch (e) { fail(e, prev); }
  };
  const startEdit = () => { setDraft(p.text); setRmImg(false); setEditing(true); };
  const saveEdit = async () => {
    try { setP(await api(`/posts/${p.id}`, { method: 'PATCH', body: { text: draft, removeImage: rmImg } })); setEditing(false); toast('Post updated', 'success'); } catch (x) { toast(x.message, 'danger'); }
  };
  const del = async () => { try { await api(`/posts/${p.id}`, { method: 'DELETE' }); setGone(true); toast('Post deleted'); } catch (x) { toast(x.message, 'danger'); } setAskDel(false); };
  const share = () => {
    const url = `${location.origin}/post/${p.id}`;
    if (navigator.share) navigator.share({ title: `Post by @${p.author.username}`, url }).catch(() => {});
    else navigator.clipboard.writeText(url).then(() => toast('Link copied!', 'success'));
  };
  const dbl = () => { if (!p.liked) like(); setBurst(true); setTimeout(() => setBurst(false), 700); };
  if (gone) return null;

  const roots = p.comments.filter(x => !x.parent), kids = id => p.comments.filter(x => x.parent === id);
  const row = (x, sub) => (
    <div key={x.id} className={`d-flex align-items-start gap-2 ${sub ? 'ms-4 mt-1' : 'mt-2'}`}>
      <div className="flex-grow-1"><Link to={`/u/${x.username}`} className="fw-bold text-decoration-none text-reset">{x.username}</Link> {x.text}
        <div className="text-muted d-flex gap-3" style={{ fontSize: '.75rem' }}><span>{ago(x.createdAt)}</span>
          {x.likeCount > 0 && <span>{x.likeCount} {x.likeCount === 1 ? 'like' : 'likes'}</span>}
          <button className="link-btn" onClick={() => setReply({ id: x.id, username: x.username })}>Reply</button></div></div>
      <button className="icon-btn p-0" style={{ fontSize: '.95rem' }} disabled={String(x.id).startsWith('tmp')} onClick={() => likeComment(x)}><i className={`bi ${x.liked ? 'bi-heart-fill text-danger' : 'bi-heart'}`} /></button>
    </div>);

  return (
    <div className="v-card mb-3 overflow-hidden">
      <div className="d-flex align-items-center gap-2 p-3 pb-2">
        <Avatar name={p.author.username} src={p.author.avatar} size={38} />
        <div className="lh-sm"><Link to={`/u/${p.author.username}`} className="fw-bold text-decoration-none text-reset">{p.author.username}</Link>
          {!p.author.isPublic && <i className="bi bi-lock-fill ms-1 small text-muted" />}<div className="small text-muted">{ago(p.createdAt)}{p.editedAt && ' · edited'}</div></div>
        {mine && <span className="ms-auto"><button className="icon-btn" title="Edit" onClick={startEdit}><i className="bi bi-pencil" /></button><button className="icon-btn" title="Delete" onClick={() => setAskDel(true)}><i className="bi bi-trash" /></button></span>}
      </div>
      {p.image && <div className="position-relative" onDoubleClick={dbl}><img src={p.image} alt="" className="post-img" style={editing && rmImg ? { opacity: .3 } : {}} />{burst && <i className="bi bi-heart-fill burst" />}</div>}
      {editing ? <div className="px-3 pt-3">
        <Form.Control as="textarea" rows={3} value={draft} onChange={e => setDraft(e.target.value)} maxLength={2000} />
        {p.image && <Form.Check className="mt-2" label="Remove photo" checked={rmImg} onChange={e => setRmImg(e.target.checked)} />}
        <div className="d-flex gap-2 mt-2"><button className="btn btn-brand btn-sm px-3" onClick={saveEdit}>Save</button><button className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button></div>
      </div> : p.text && <div className="px-3 pt-3" style={{ whiteSpace: 'pre-wrap' }}>{p.text}</div>}
      <div className="d-flex align-items-center px-2 pt-2">
        <button className="icon-btn" onClick={like}><i className={`bi ${p.liked ? 'bi-heart-fill text-danger' : 'bi-heart'}`} /></button>
        <button className="icon-btn" onClick={() => setShowC(!showC)}><i className="bi bi-chat" /></button>
        <button className="icon-btn" onClick={share}><i className="bi bi-send" /></button>
      </div>
      <div className="px-3 pb-3 small">
        <button className="link-btn fw-bold" onClick={() => setShowL(true)}>{p.likeCount} {p.likeCount === 1 ? 'like' : 'likes'}</button>
        <button className="link-btn text-muted ms-3" onClick={() => setShowC(!showC)}>{p.commentCount} {p.commentCount === 1 ? 'comment' : 'comments'}</button>
        {showC && <div className="mt-2">
          {roots.map(x => <div key={x.id}>{row(x)}{kids(x.id).map(k => row(k, true))}</div>)}
          {reply && <div className="mt-2 text-muted">Replying to <b>@{reply.username}</b> <button className="link-btn ms-1" onClick={() => setReply(null)}>✕</button></div>}
          <Form className="d-flex gap-2 mt-2" onSubmit={e => { e.preventDefault(); if (c.trim()) { addComment(c.trim()); setC(''); } }}>
            <Form.Control size="sm" placeholder={reply ? `Reply to @${reply.username}...` : 'Add a comment...'} value={c} onChange={e => setC(e.target.value)} maxLength={500} />
            <button className="btn btn-brand btn-sm px-3" type="submit">Post</button>
          </Form>
        </div>}
      </div>
      <Modal show={showL} onHide={() => setShowL(false)} centered size="sm">
        <Modal.Header closeButton><Modal.Title className="fs-6 fw-bold">Liked by</Modal.Title></Modal.Header>
        <Modal.Body>{p.likedBy.length ? p.likedBy.map(n => <Link key={n} to={`/u/${n}`} onClick={() => setShowL(false)} className="d-flex align-items-center gap-2 mb-2 text-decoration-none text-reset"><Avatar name={n} size={32} />{n}</Link>) : 'No likes yet'}</Modal.Body>
      </Modal>
      <Modal show={askDel} onHide={() => setAskDel(false)} centered size="sm">
        <Modal.Body className="text-center p-4"><p className="fw-bold mb-1">Delete this post?</p><p className="text-muted small">This can't be undone.</p>
          <div className="d-flex gap-2 justify-content-center"><button className="btn btn-ghost" onClick={() => setAskDel(false)}>Cancel</button><button className="btn btn-danger" onClick={del}>Delete</button></div></Modal.Body>
      </Modal>
    </div>
  );
}
