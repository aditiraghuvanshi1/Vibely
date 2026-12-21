import { useState } from 'react';
import { Modal, Nav, Form, Alert } from 'react-bootstrap';
import { api } from './api';
import { readMedia } from './util';
import { useToast } from './ctx';

// "Create" from the sidebar: write a post, or add a 24-hour story
export function CreateModal({ show, onHide, onDone }) {
  const toast = useToast();
  const [tab, setTab] = useState('post'), [text, setText] = useState(''), [media, setMedia] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const switchTab = t => { setTab(t); setMedia(''); setErr(''); };
  const pick = async e => {
    const file = e.target.files[0]; if (!file) return; setErr('');
    try { setMedia(await readMedia(file, tab === 'story')); } catch (x) { setErr(x.message); }
  };
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      if (tab === 'post') await api('/posts', { method: 'POST', body: { text, image: media } });
      else await api('/stories', { method: 'POST', body: { media } });
      setText(''); setMedia(''); toast(tab === 'post' ? 'Posted! 🎉' : 'Story shared ✨', 'success'); onDone();
    } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  const can = tab === 'post' ? text.trim() || media : media;
  return (
    <Modal show={show} onHide={onHide} centered>
      <Modal.Header closeButton><Modal.Title className="fw-bold">Create</Modal.Title></Modal.Header>
      <Modal.Body>
        <Nav variant="pills" className="mb-3 gap-2">
          <Nav.Link active={tab === 'post'} onClick={() => switchTab('post')}>Post</Nav.Link>
          <Nav.Link active={tab === 'story'} onClick={() => switchTab('story')}>Story (24h)</Nav.Link>
        </Nav>
        {err && <Alert variant="danger" className="py-2">{err}</Alert>}
        {tab === 'post' && <Form.Control as="textarea" rows={3} className="mb-3" placeholder="What's on your mind?" value={text} onChange={e => setText(e.target.value)} maxLength={2000} />}
        <Form.Control key={tab} type="file" accept={tab === 'story' ? 'image/*,video/*' : 'image/*'} onChange={pick} />
        {tab === 'story' && <div className="small text-muted mt-1">Photo or video up to 6 MB. Disappears after 24 hours.</div>}
        {media && (media.startsWith('data:video') ? <video src={media} controls className="w-100 rounded mt-3" style={{ maxHeight: 300 }} />
          : <img src={media} alt="preview" className="w-100 rounded mt-3" style={{ maxHeight: 300, objectFit: 'cover' }} />)}
      </Modal.Body>
      <Modal.Footer><button className="btn btn-brand px-4" disabled={busy || !can} onClick={submit}>{busy ? 'Sharing...' : 'Share'}</button></Modal.Footer>
    </Modal>
  );
}
