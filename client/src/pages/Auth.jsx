import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth.jsx';

function Card({ title, children }) {
  return (
    <div className="auth">
      <div className="card">
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

function useForm(initial) {
  const [v, setV] = useState(initial);
  return [v, (e) => setV({ ...v, [e.target.name]: e.target.value })];
}

export function Register() {
  const [f, on] = useForm({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      await api('/auth/register', { method: 'POST', body: f });
      setDone(true);
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <Card title="Check your inbox">
        <p>We sent a verification link to <b>{f.email}</b>. Click it to activate your account.</p>
        <p className="muted">(In dev mode without SMTP, the link is printed in the server console.)</p>
        <Link to="/login">Go to login</Link>
      </Card>
    );

  return (
    <Card title="Create account">
      <form onSubmit={submit}>
        <label>Name<input name="name" value={f.name} onChange={on} required /></label>
        <label>Email<input name="email" type="email" value={f.email} onChange={on} required /></label>
        <label>Password<input name="password" type="password" minLength={8} value={f.password} onChange={on} required /></label>
        {err && <p className="error">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Register'}</button>
      </form>
      <p className="muted">Already have an account? <Link to="/login">Log in</Link></p>
    </Card>
  );
}

export function VerifyEmail() {
  const [params] = useSearchParams();
  const [state, setState] = useState({ loading: true });
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return; // the token is single-use, so only call once
    ran.current = true;
    api('/auth/verify-email', { method: 'POST', body: { token: params.get('token') } })
      .then((d) => setState({ ok: d.message }))
      .catch((e) => setState({ error: e.message }));
  }, [params]);

  return (
    <Card title="Email verification">
      {state.loading && <p className="muted">Verifying…</p>}
      {state.ok && <p className="success">{state.ok}</p>}
      {state.error && <p className="error">{state.error}</p>}
      {!state.loading && <Link to="/login">Go to login</Link>}
    </Card>
  );
}

export function Login() {
  const [f, on] = useForm({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [unverified, setUnverified] = useState(false);
  const [info, setInfo] = useState('');
  const { signIn } = useAuth();
  const nav = useNavigate();

  async function submit(e) {
    e.preventDefault();
    setErr('');
    setInfo('');
    setUnverified(false);
    try {
      signIn(await api('/auth/login', { method: 'POST', body: f }));
      nav('/');
    } catch (x) {
      setErr(x.message);
      setUnverified(x.code === 'UNVERIFIED');
    }
  }

  async function resend() {
    const d = await api('/auth/resend-verification', { method: 'POST', body: { email: f.email } });
    setInfo(d.message);
  }

  return (
    <Card title="Log in">
      <form onSubmit={submit}>
        <label>Email<input name="email" type="email" value={f.email} onChange={on} required /></label>
        <label>Password<input name="password" type="password" value={f.password} onChange={on} required /></label>
        {err && <p className="error">{err}</p>}
        {unverified && <button type="button" className="link" onClick={resend}>Resend verification email</button>}
        {info && <p className="success">{info}</p>}
        <button className="btn">Log in</button>
      </form>
      <p className="muted"><Link to="/forgot-password">Forgot password?</Link></p>
      <p className="muted">New here? <Link to="/register">Create an account</Link></p>
    </Card>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      setMsg((await api('/auth/forgot-password', { method: 'POST', body: { email } })).message);
    } catch (x) {
      setErr(x.message);
    }
  }

  return (
    <Card title="Forgot password">
      <form onSubmit={submit}>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        {err && <p className="error">{err}</p>}
        {msg && <p className="success">{msg}</p>}
        <button className="btn">Send reset link</button>
      </form>
      <p className="muted"><Link to="/login">Back to login</Link></p>
    </Card>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      setMsg((await api('/auth/reset-password', { method: 'POST', body: { token: params.get('token'), password } })).message);
    } catch (x) {
      setErr(x.message);
    }
  }

  return (
    <Card title="Set a new password">
      <form onSubmit={submit}>
        <label>New password<input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {err && <p className="error">{err}</p>}
        {msg && <p className="success">{msg}</p>}
        <button className="btn">Update password</button>
      </form>
      <p className="muted"><Link to="/login">Go to login</Link></p>
    </Card>
  );
}

export function AdminLogin() {
  const [f, on] = useForm({ email: '', password: '' });
  const [err, setErr] = useState('');
  const { signIn } = useAuth();
  const nav = useNavigate();

  async function submit(e) {
    e.preventDefault();
    setErr('');
    try {
      signIn(await api('/auth/admin/login', { method: 'POST', body: f }));
      nav('/admin');
    } catch (x) {
      setErr(x.message);
    }
  }

  return (
    <Card title="Admin sign in">
      <form onSubmit={submit}>
        <label>Email<input name="email" type="email" value={f.email} onChange={on} required /></label>
        <label>Password<input name="password" type="password" value={f.password} onChange={on} required /></label>
        {err && <p className="error">{err}</p>}
        <button className="btn">Sign in</button>
      </form>
    </Card>
  );
}
