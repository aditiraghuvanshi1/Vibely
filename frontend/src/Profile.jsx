import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Alert, Form, Modal } from 'react-bootstrap';
import { api } from './api';
import { useAuth, useToast } from './ctx';
import { PostCard } from './Posts';
import { Avatar, Col, Skels, toAvatar } from './util';

function EditProfile({ d, onHide, onSaved }) {
  const toast = useToast(), [bio, setBio] = useState(d.bio || ''), [avatar, setAvatar] = useState(d.avatar || ''), [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try { await api('/users/me', { method: 'PATCH', body: { bio, avatar } }); toast('Profile updated', 'success'); onSaved(); } catch (x) { toast(x.message, 'danger'); }
    setBusy(false);
  };
  const pick = async e => { try { e.target.files[0] && setAvatar(await toAvatar(e.target.files[0])); } catch (x) { toast(x.message, 'danger'); } };
  return (
    <Modal show onHide={onHide} centered>
      <Modal.Header closeButton><Modal.Title className="fw-bold">Edit profile</Modal.Title></Modal.Header>
      <Modal.Body className="text-center">
        <div className="d-flex justify-content-center"><Avatar name={d.username} src={avatar} size={96} /></div>
        <div className="d-flex justify-content-center gap-2 my-3">
          <label className="btn btn-ghost btn-sm mb-0">Change photo<input type="file" accept="image/*" hidden onChange={pick} /></label>
          {avatar && <button className="btn btn-ghost btn-sm" onClick={() => setAvatar('')}>Remove</button>}
        </div>
        <Form.Control as="textarea" rows={3} maxLength={150} placeholder="Write a short bio..." value={bio} onChange={e => setBio(e.target.value)} />
        <div className="text-end small text-muted">{bio.length}/150</div>
      </Modal.Body>
      <Modal.Footer><button className="btn btn-brand px-4" disabled={busy} onClick={save}>Save</button></Modal.Footer>
    </Modal>
  );
}

export function Profile() {
  const { username } = useParams(), { user, save } = useAuth(), toast = useToast();
  const [d, setD] = useState(null), [err, setErr] = useState(''), [edit, setEdit] = useState(false);
  const load = () => api(`/users/${username}`).then(setD).catch(e => setErr(e.message));
  useEffect(() => { setD(null); setErr(''); load(); }, [username]);
  if (err) return <Col><Alert variant="danger">{err}</Alert></Col>;
  if (!d) return <Col><Skels n={2} /></Col>;
  const follow = async () => {
    try { const r = await api(`/users/${username}/follow`, { method: 'POST' }); toast(r.state === 'requested' ? 'Follow request sent' : r.state === 'following' ? `You now follow @${username}` : 'Done'); load(); } catch (e) { toast(e.message, 'danger'); }
  };
  const toggle = async e => { const r = await api('/users/me/privacy', { method: 'PATCH', body: { isPublic: e.target.checked } }); save({ ...user, isPublic: r.isPublic }); toast(r.isPublic ? 'Account is public' : 'Account is private'); load(); };
  return (
    <Col>
      <div className="v-card p-4 mb-4">
        <div className="d-flex align-items-center gap-4 flex-wrap">
          <Avatar name={d.username} src={d.avatar} size={86} />
          <div className="flex-grow-1">
            <h4 className="fw-bold mb-1">{d.username} {!d.isPublic && <i className="bi bi-lock-fill fs-6 text-muted" />}</h4>
            <div className="d-flex gap-4 text-muted"><span><b className="text-reset">{d.postCount}</b> posts</span><span><b className="text-reset">{d.followers}</b> followers</span><span><b className="text-reset">{d.following}</b> following</span></div>
          </div>
        </div>
        {d.bio && <p className="mt-3 mb-0" style={{ whiteSpace: 'pre-wrap' }}>{d.bio}</p>}
        {!d.isMe && <div className="d-flex gap-2 mt-3">
          <button className={`btn flex-fill ${d.isFollowing || d.requested ? 'btn-ghost' : 'btn-brand'}`} onClick={follow}>{d.isFollowing ? 'Following' : d.requested ? 'Requested' : 'Follow'}</button>
          <Link to={`/messages/${d.username}`} className="btn btn-ghost flex-fill">Message</Link>
        </div>}
        {d.isMe && <>
          <button className="btn btn-ghost w-100 mt-3" onClick={() => setEdit(true)}><i className="bi bi-pencil me-2" />Edit profile</button>
          <Form.Check type="switch" className="mt-3" label={d.isPublic ? 'Public account' : 'Private account (you approve followers)'} checked={d.isPublic} onChange={toggle} />
        </>}
      </div>
      {edit && <EditProfile d={d} onHide={() => setEdit(false)} onSaved={() => { setEdit(false); load(); }} />}
      {d.locked ? <div className="v-card p-5 text-center text-muted"><i className="bi bi-lock display-4" /><p className="mt-2 mb-0">This account is private.<br />Follow to request access.</p></div>
        : d.posts.length ? d.posts.map(p => <PostCard key={p.id} post={p} />) : <p className="text-center text-muted">No posts yet.</p>}
    </Col>
  );
}
