import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from './api';
import { useApp } from './ctx';
import { Avatar, toImage } from './util';

export default function Messages() {
  const { username } = useParams(), { refreshCounts } = useApp(), [convs, setConvs] = useState([]);
  const load = useCallback(() => api('/messages/conversations').then(c => { setConvs(c); refreshCounts(); }).catch(() => {}), []);
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [load, username]);
  return (
    <div className="v-card chat-shell">
      <div className={`chat-list ${username ? 'd-none d-md-block' : ''}`}>
        <div className="p-3 fw-bold fs-5">Messages</div>
        {!convs.length && <p className="text-muted px-3 small">No chats yet. Find someone in Search and tap Message.</p>}
        {convs.map(c => <Link key={c.username} to={`/messages/${c.username}`} className={`chat-row ${c.username === username ? 'on' : ''}`}>
          <Avatar name={c.username} src={c.avatar} size={46} />
          <div className="flex-grow-1 text-truncate"><div className={c.unread ? 'fw-bold' : ''}>{c.username}</div>
            <small className="text-muted d-block text-truncate">{c.mine ? 'You: ' : ''}{c.text}</small></div>
          {c.unread > 0 && <b className="dot static">{c.unread}</b>}
        </Link>)}
      </div>
      <div className={`chat-pane ${username ? '' : 'd-none d-md-flex'}`}>
        {username ? <Thread key={username} username={username} /> : <div className="m-auto text-center text-muted"><i className="bi bi-chat-heart display-3 text-brand" /><p className="mt-2">Your messages</p></div>}
      </div>
    </div>
  );
}

// One conversation: polls every 3s, shows "Seen" under your last read message
function Thread({ username }) {
  const [msgs, setMsgs] = useState([]), [peer, setPeer] = useState(null), [text, setText] = useState(''), [img, setImg] = useState(''), [err, setErr] = useState(''), end = useRef(null);
  const load = useCallback(() => api(`/messages/with/${username}`).then(d => { setMsgs(d.messages); setPeer(d.user); }).catch(e => setErr(e.message)), [username]);
  useEffect(() => { load(); const t = setInterval(load, 3000); return () => clearInterval(t); }, [load]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs.length]);
  const send = async e => {
    e.preventDefault(); if (!text.trim() && !img) return;
    const body = { text, image: img }; setText(''); setImg('');
    try { await api(`/messages/to/${username}`, { method: 'POST', body }); load(); } catch (x) { setErr(x.message); }
  };
  const lastMine = [...msgs].reverse().find(m => m.mine);
  return (<>
    <div className="d-flex align-items-center gap-2 p-3 border-bottom" style={{ borderColor: 'var(--ring)' }}>
      <Link to="/messages" className="d-md-none text-reset"><i className="bi bi-chevron-left fs-5" /></Link>
      <Avatar name={username} src={peer?.avatar} size={38} /><Link to={`/u/${username}`} className="fw-bold text-decoration-none text-reset">{username}</Link>
    </div>
    <div className="flex-grow-1 overflow-auto p-3 d-flex flex-column gap-2">
      {!msgs.length && <p className="text-muted text-center my-auto">Say hi to {username} 👋</p>}
      {msgs.map(m => <div key={m.id} className={`bub ${m.mine ? 'me' : 'them'}`}>
        {m.image && <img src={m.image} alt="" className="rounded mb-1" style={{ maxWidth: '100%', maxHeight: 260 }} />}{m.text}
        {m === lastMine && m.read && <div style={{ fontSize: '.65rem', opacity: .8, textAlign: 'right' }}>Seen</div>}
      </div>)}
      <div ref={end} />
    </div>
    {err && <div className="text-danger small px-3">{err}</div>}
    {img && <div className="px-3"><img src={img} alt="" style={{ height: 60 }} className="rounded" /> <button className="link-btn text-muted" onClick={() => setImg('')}>remove</button></div>}
    <form className="d-flex align-items-center gap-2 p-3" onSubmit={send}>
      <label className="icon-btn mb-0" style={{ cursor: 'pointer' }}><i className="bi bi-image" /><input type="file" accept="image/*" hidden onChange={async e => e.target.files[0] && setImg(await toImage(e.target.files[0]))} /></label>
      <input className="form-control rounded-pill" placeholder="Message..." value={text} onChange={e => setText(e.target.value)} maxLength={1000} />
      <button className="btn btn-brand rounded-circle" style={{ width: 42, height: 42 }} type="submit"><i className="bi bi-send-fill" /></button>
    </form>
  </>);
}
