import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { AuthCtx, AppCtx, useAuth, useApp } from './ctx';
import { api } from './api';
import { Login, Signup, Forgot } from './Auth';
import { Home, Search, Notifications, PostPage } from './Pages';
import { Profile } from './Profile';
import { ToastProvider } from './Toast';
import Messages from './Chat';
import { CreateModal } from './Create';
import { Logo } from './Logo';

// Left bar on desktop, bottom bar on phones: Home, Search, Messages, Notifications, Create, Profile
function NavItems() {
  const { user } = useAuth(), { counts, openCreate } = useApp();
  const link = (to, icon, label, badge = 0) => (
    <NavLink to={to} end={to === '/'} className={({ isActive }) => 'nav-it' + (isActive ? ' on' : '')}>
      <span className="ic"><i className={`bi bi-${icon}`} />{badge > 0 && <b className="dot">{badge > 9 ? '9+' : badge}</b>}</span><span className="nav-lbl">{label}</span></NavLink>);
  return (<>
    {link('/', 'house-door', 'Home')}{link('/search', 'search', 'Search')}{link('/messages', 'chat-dots', 'Messages', counts.messages)}
    {link('/notifications', 'heart', 'Notifications', counts.notifications)}
    <button className="nav-it" onClick={openCreate}><span className="ic"><i className="bi bi-plus-square" /></span><span className="nav-lbl">Create</span></button>
    {link(`/u/${user.username}`, 'person-circle', 'Profile')}
  </>);
}
function Sidebar() {
  const { theme, toggleTheme, signOut } = useAuth();
  return (<>
    <aside className="side">
      <div className="px-2 mb-3"><Logo size={38} /></div><NavItems />
      <div className="mt-auto">
        <button className="nav-it w-100" onClick={toggleTheme}><span className="ic"><i className={`bi bi-${theme === 'dark' ? 'sun' : 'moon-stars'}`} /></span><span className="nav-lbl">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span></button>
        <button className="nav-it w-100" onClick={signOut}><span className="ic"><i className="bi bi-box-arrow-right" /></span><span className="nav-lbl">Log out</span></button>
      </div>
    </aside>
    <nav className="bottom"><NavItems /></nav>
    <div className="d-md-none d-flex justify-content-between align-items-center px-3 py-2 sticky-top" style={{ background: 'var(--card)', zIndex: 90 }}>
      <Logo size={30} /><span><button className="icon-btn" onClick={toggleTheme}><i className={`bi bi-${theme === 'dark' ? 'sun' : 'moon-stars'}`} /></button><button className="icon-btn" onClick={signOut}><i className="bi bi-box-arrow-right" /></button></span>
    </div>
  </>);
}

function Shell() {
  const [counts, setCounts] = useState({ notifications: 0, messages: 0 }), [create, setCreate] = useState(false), [feedKey, setFeedKey] = useState(0);
  const refreshCounts = useCallback(() => api('/me/counts').then(setCounts).catch(() => {}), []);
  useEffect(() => { refreshCounts(); const t = setInterval(refreshCounts, 8000); return () => clearInterval(t); }, [refreshCounts]);
  return (
    <AppCtx.Provider value={{ counts, refreshCounts, feedKey, openCreate: () => setCreate(true) }}>
      <Sidebar />
      <div className="shell"><div className="main"><Routes>
        <Route path="/" element={<Home />} /><Route path="/search" element={<Search />} />
        <Route path="/messages/:username?" element={<Messages />} /><Route path="/notifications" element={<Notifications />} />
        <Route path="/u/:username" element={<Profile />} /><Route path="/post/:id" element={<PostPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes></div></div>
      <CreateModal show={create} onHide={() => setCreate(false)} onDone={() => { setCreate(false); setFeedKey(k => k + 1); }} />
    </AppCtx.Provider>
  );
}

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  useEffect(() => { document.documentElement.setAttribute('data-bs-theme', theme); localStorage.setItem('theme', theme); }, [theme]);
  const save = u => { setUser(u); u ? localStorage.setItem('user', JSON.stringify(u)) : localStorage.removeItem('user'); };
  const signIn = d => { localStorage.setItem('token', d.token); save(d.user); };
  const signOut = () => { localStorage.removeItem('token'); save(null); };
  return (
    <AuthCtx.Provider value={{ user, signIn, signOut, save, theme, toggleTheme: () => setTheme(t => (t === 'dark' ? 'light' : 'dark')) }}>
      <ToastProvider><BrowserRouter>
        {user ? <Shell /> : <Routes>
          <Route path="/signup" element={<Signup />} /><Route path="/forgot" element={<Forgot />} /><Route path="*" element={<Login />} />
        </Routes>}
      </BrowserRouter></ToastProvider>
    </AuthCtx.Provider>
  );
}
