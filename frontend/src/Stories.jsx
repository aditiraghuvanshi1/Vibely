import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { Avatar, ago } from './util';

export function StoriesBar({ refreshKey }) {
  const [list, setList] = useState([]), [open, setOpen] = useState(null);
  const load = () => api('/stories').then(setList).catch(() => {});
  useEffect(() => { load(); }, [refreshKey]);
  if (!list.length) return null;
  return (<>
    <div className="v-card p-3 mb-3 d-flex gap-2 overflow-auto">
      {list.map((s, i) => <button key={s.username} className="story-btn" onClick={() => setOpen(i)}>
        <Avatar name={s.username} src={s.avatar} size={58} ring={s.allSeen ? 'seen' : 'new'} /><small>{s.mine ? 'Your story' : s.username}</small></button>)}
    </div>
    {open !== null && <StoryViewer list={list} start={open} onClose={() => { setOpen(null); load(); }} />}
  </>);
}

// Full-screen viewer: images last 5s, videos play through; tap left/right to move.
function StoryViewer({ list, start, onClose }) {
  const [ui, setUi] = useState(start), [items, setItems] = useState([]), [i, setI] = useState(0), [pct, setPct] = useState(0);
  useEffect(() => { setItems([]); setI(0); api(`/stories/user/${list[ui].username}`).then(d => d.length ? setItems(d) : onClose()).catch(onClose); }, [ui]);
  const next = useCallback(() => { if (i < items.length - 1) setI(i + 1); else if (ui < list.length - 1) setUi(ui + 1); else onClose(); }, [i, items, ui]);
  const prev = () => (i > 0 ? setI(i - 1) : ui > 0 && setUi(ui - 1));
  const cur = items[i];
  useEffect(() => {
    setPct(0);
    if (!cur || cur.kind === 'video') return;
    const t0 = Date.now(), id = setInterval(() => { const p = (Date.now() - t0) / 50; if (p >= 100) { clearInterval(id); next(); } else setPct(p); }, 50);
    return () => clearInterval(id);
  }, [cur?.id]);
  return (
    <div className="story-ov"><div className="story-box">
      <div className="bars">{items.map((_, k) => <span key={k}><i style={{ width: k < i ? '100%' : k === i ? pct + '%' : 0 }} /></span>)}</div>
      <div className="position-absolute d-flex align-items-center gap-2" style={{ top: 22, left: 12, zIndex: 3 }}>
        <Avatar name={list[ui].username} src={list[ui].avatar} size={34} /><b>{list[ui].username}</b><small className="opacity-75">{cur && ago(cur.at)}</small>
        {cur?.views !== undefined && <small className="opacity-75 ms-2"><i className="bi bi-eye" /> {cur.views}</small>}
      </div>
      <button className="icon-btn position-absolute text-white" style={{ top: 14, right: 8, zIndex: 3 }} onClick={onClose}><i className="bi bi-x-lg" /></button>
      {cur && (cur.kind === 'video'
        ? <video key={cur.id} className="media" src={cur.media} autoPlay playsInline onEnded={next} onTimeUpdate={e => setPct(e.target.currentTime / e.target.duration * 100)} />
        : <img key={cur.id} className="media" src={cur.media} alt="" />)}
      <div className="position-absolute top-0 bottom-0 start-0" style={{ width: '35%', zIndex: 2 }} onClick={prev} />
      <div className="position-absolute top-0 bottom-0 end-0" style={{ width: '65%', zIndex: 2 }} onClick={next} />
    </div></div>
  );
}
