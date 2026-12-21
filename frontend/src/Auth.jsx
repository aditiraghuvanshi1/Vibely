import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Form, Button, Alert } from 'react-bootstrap';
import { api } from './api';
import { useAuth } from './ctx';
import { Logo } from './Logo';

// Split screen: brand/logo on the left, form on the right (no user photos here)
function Split({ title, sub, err, ok, children }) {
  return (
    <div className="auth-wrap">
      <div className="auth-art d-none d-lg-flex">
        <span className="blob" style={{ width: 320, height: 320, top: -80, left: -80 }} />
        <span className="blob" style={{ width: 220, height: 220, bottom: -60, right: -40, animationDelay: '-3s' }} />
        <span className="blob" style={{ width: 120, height: 120, top: '58%', left: '16%', animationDelay: '-6s' }} />
        <Logo size={110} text={false} /><h1 className="fw-bolder mt-4 display-4">Vibely</h1>
        <p className="fs-5 opacity-75 mb-0">Share moments. Spark conversations.</p>
      </div>
      <div className="auth-form"><div className="auth-box v-card p-4 p-md-5">
        <div className="d-lg-none text-center mb-3"><Logo size={48} /></div>
        <h3 className="fw-bold mb-1">{title}</h3><p className="text-muted mb-4">{sub}</p>
        {err && <Alert variant="danger" className="py-2">{err}</Alert>}{ok && <Alert variant="success" className="py-2">{ok}</Alert>}
        {children}
      </div></div>
    </div>
  );
}
function useForm(init) {
  const [f, setF] = useState(init), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const run = fn => async e => { e?.preventDefault(); setErr(''); setBusy(true); try { await fn(); } catch (x) { setErr(x.message); } setBusy(false); };
  return { f, set, err, busy, run };
}
const post = (p, body) => api(p, { method: 'POST', body });
const Field = ({ ...p }) => <Form.Control size="lg" className="mb-3" required {...p} />;

export function Login() {
  const { signIn } = useAuth(), ok = useLocation().state?.ok;
  const { f, set, err, busy, run } = useForm({ email: '', password: '' });
  const submit = run(async () => signIn(await post('/auth/login', f)));
  return (
    <Split title="Welcome back" sub="Log in to see what's new" err={err} ok={ok}>
      <Form onSubmit={submit}>
        <Field type="email" placeholder="Email" value={f.email} onChange={set('email')} />
        <Field type="password" placeholder="Password" value={f.password} onChange={set('password')} />
        <div className="text-end mb-3"><Link to="/forgot" className="small text-decoration-none">Forgot password?</Link></div>
        <Button type="submit" size="lg" disabled={busy} className="btn-brand w-100">{busy ? 'Logging in...' : 'Log in'}</Button>
      </Form>
      <div className="mt-4 text-center">New here? <Link to="/signup" className="fw-bold text-decoration-none">Create an account</Link></div>
    </Split>
  );
}

export function Signup() {
  const { signIn } = useAuth(), [sent, setSent] = useState(false);
  const { f, set, err, busy, run } = useForm({ email: '', username: '', password: '', otp: '' });
  const send = run(async () => { await post('/auth/signup', { email: f.email, username: f.username, password: f.password }); setSent(true); });
  const verify = run(async () => signIn(await post('/auth/verify', { email: f.email, otp: f.otp })));
  return (
    <Split title={sent ? 'Check your email' : 'Create your account'} sub={sent ? `We sent a 6-digit code to ${f.email}` : 'Fill in all three to get started'} err={err}>
      {!sent ? <Form onSubmit={send}>
        <Field type="email" placeholder="Email" value={f.email} onChange={set('email')} />
        <Field placeholder="Username (unique)" value={f.username} onChange={set('username')} maxLength={20} />
        <Field type="password" placeholder="Password (min 8 characters)" value={f.password} onChange={set('password')} />
        <Button type="submit" size="lg" disabled={busy} className="btn-brand w-100">{busy ? 'Sending code...' : 'Sign up'}</Button>
      </Form> : <Form onSubmit={verify}>
        <Field inputMode="numeric" maxLength={6} placeholder="6-digit code" value={f.otp} onChange={set('otp')} />
        <Button type="submit" size="lg" disabled={busy} className="btn-brand w-100 mb-2">Verify and join</Button>
        <Button variant="link" className="p-0 text-decoration-none" onClick={send}>Resend code</Button>
      </Form>}
      <div className="mt-4 text-center">Already have an account? <Link to="/login" className="fw-bold text-decoration-none">Log in</Link></div>
    </Split>
  );
}

export function Forgot() {
  const nav = useNavigate(), [sent, setSent] = useState(false);
  const { f, set, err, busy, run } = useForm({ email: '', otp: '', password: '' });
  const send = run(async () => { await post('/auth/forgot', { email: f.email }); setSent(true); });
  const reset = run(async () => { await post('/auth/reset', f); nav('/login', { state: { ok: 'Password updated. Log in with your new password.' } }); });
  return (
    <Split title="Reset password" sub={sent ? 'Enter the code we emailed you and a new password' : "Enter your email and we'll send a code"} err={err}>
      {!sent ? <Form onSubmit={send}>
        <Field type="email" placeholder="Email" value={f.email} onChange={set('email')} />
        <Button type="submit" size="lg" disabled={busy} className="btn-brand w-100">Send code</Button>
      </Form> : <Form onSubmit={reset}>
        <Field inputMode="numeric" maxLength={6} placeholder="6-digit code" value={f.otp} onChange={set('otp')} />
        <Field type="password" placeholder="New password (min 8 characters)" value={f.password} onChange={set('password')} />
        <Button type="submit" size="lg" disabled={busy} className="btn-brand w-100">Update password</Button>
      </Form>}
      <div className="mt-4 text-center"><Link to="/login" className="text-decoration-none">Back to log in</Link></div>
    </Split>
  );
}
