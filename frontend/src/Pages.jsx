import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Alert, Form, Spinner } from 'react-bootstrap';
import { api } from './api';
import { useApp, useAuth } from './ctx';
import { PostCard } from './Posts';
import { StoriesBar } from './Stories';
import { Avatar, Col, Skels, ago } from './util';

export const Home = () => { const { feedKey } = useApp(); return <Col><StoriesBar refreshKey={feedKey} /><Feed key={feedKey} /></Col>; };

// Feed with cursor-based infinite scroll
function Feed() {
  const [posts, setPosts] = useState([]), [cursor, setCursor] = useState(null), [more, setMore] = useState(true), [loading, setLoading] = useState(false), [err, setErr] = useState('');
  const sentinel = useRef(null);
  const loadMore = useCallback(async () => {
    if (loading || !more) return;
    setLoading(true);
    try { const d = await api('/posts/feed' + (cursor ? `?before=${cursor}` : '')); setPosts(p => [...p, ...d.posts]); setCursor(d.nextCursor); setMore(d.hasMore); }
    catch (e) { setErr(e.message); setMore(false); }
    setLoading(false);
  }, [cursor, loading, more]);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && loadMore(), { rootMargin: '300px' });
    sentinel.current && io.observe(sentinel.current);
    return () => io.disconnect();
  }, [loadMore]);
  return (<>
    {err && <Alert variant="danger">{err}</Alert>}
    {loading && !posts.length && <Skels />}
    {posts.map(p => <PostCard key={p.id} post={p} />)}
    <div ref={sentinel} className="text-center py-3">{loading && <Spinner size="sm" />}
      {!more && !err && <span className="text-muted small">{posts.length ? "You're all caught up ✨" : 'No posts yet. Tap Create to share the first one!'}</span>}</div>
  </>);
}

export function Search() {
  const [q, setQ] = useState(''), [res, setRes] = useState([]);
  useEffect(() => {
    const t = setTimeout(() => (q.trim() ? api('/users/search?q=' + encodeURIComponent(q.trim())).then(setRes).catch(() => {}) : setRes([])), 300);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <Col><div className="v-card p-3">
      <Form.Control size="lg" placeholder="Search people..." value={q} onChange={e => setQ(e.target.value)} autoFocus />
      <div className="mt-3">
        {res.map(u => <Link key={u.username} to={`/u/${u.username}`} className="d-flex align-items-center gap-3 p-2 rounded text-decoration-none text-reset chat-row">
          <Avatar name={u.username} src={u.avatar} size={44} /><div><div className="fw-bold">{u.username}{!u.isPublic && <i className="bi bi-lock-fill ms-1 small text-muted" />}</div><small className="text-muted">{u.followers} followers</small></div></Link>)}
        {q.trim() && !res.length && <p className="text-muted text-center mb-0">No one found</p>}
      </div>
    </div></Col>
  );
}

const NOTE = { like: ['heart-fill', 'text-danger', 'liked your post'], comment: ['chat-fill', 'text-primary', 'commented'], follow: ['person-plus-fill', 'text-success', 'started following you'],
  reply: ['reply-fill', 'text-primary', 'replied to your comment'], request: ['person-lock', 'text-warning', 'requested to follow you'], accepted: ['check-circle-fill', 'text-success', 'accepted your follow request'] };
export function Notifications() {
  const [list, setList] = useState(null), { refreshCounts } = useApp();
  const load = () => api('/me/notifications').then(d => { setList(d); refreshCounts(); });
  useEffect(() => { load(); }, []);
  const act = async (n, a) => { await api(`/users/requests/${n.from}/${a}`, { method: 'POST' }); load(); };
  if (!list) return <Col><Skels n={4} /></Col>;
  return (
    <Col><div className="v-card p-2">
      <h5 className="fw-bold p-3 mb-0">Notifications</h5>
      {!list.length && <p className="text-muted text-center py-4">Nothing yet. Likes, comments and follows show up here.</p>}
      {list.map(n => { const [ic, col, label] = NOTE[n.type]; return (
        <div key={n.id} className="d-flex align-items-center gap-3 p-3 rounded" style={n.read ? {} : { background: 'var(--ring)' }}>
          <Avatar name={n.from} src={n.avatar} size={44} />
          <Link to={n.post ? `/post/${n.post}` : `/u/${n.from}`} className="flex-grow-1 text-decoration-none text-reset">
            <b>{n.from}</b> {label}{(n.type === 'comment' || n.type === 'reply') && n.text ? `: "${n.text}"` : ''} <span className="text-muted small">{ago(n.at)}</span></Link>
          {n.type === 'request' && (n.pending ? <span className="d-flex gap-2"><button className="btn btn-brand btn-sm" onClick={() => act(n, 'accept')}>Accept</button><button className="btn btn-ghost btn-sm" onClick={() => act(n, 'decline')}>Decline</button></span> : <small className="text-muted">Done</small>)}
          {n.type !== 'request' && <i className={`bi bi-${ic} ${col}`} />}
        </div>); })}
    </div></Col>
  );
}

export function PostPage() {
  const { id } = useParams(), [p, setP] = useState(null), [err, setErr] = useState('');
  useEffect(() => { api(`/posts/${id}`).then(setP).catch(e => setErr(e.message)); }, [id]);
  if (err) return <Col><Alert variant="danger">{err}</Alert></Col>;
  return <Col>{p ? <PostCard post={p} /> : <Skels n={1} />}</Col>;
}
