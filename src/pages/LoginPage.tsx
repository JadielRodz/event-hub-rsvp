import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useApi } from '../lib/api/context';
import { displayMessage, networkMessage } from '../lib/result';
import { isValidEmail, safeNextPath } from '../lib/validation';
import { ButtonSpinner, FormMessage, useDocumentTitle } from '../components/ui';

export function LoginPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useDocumentTitle('Synathrozo - Login');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (!isValidEmail(email.trim())) {
      setMessage({ type: 'error', text: 'Please enter a valid email address' });
      return;
    }
    if (!password) {
      setMessage({ type: 'error', text: 'Please enter your password' });
      return;
    }
    setBusy(true);
    const result = await api.auth.signIn(email.trim(), password);
    if (result.ok) {
      setMessage({ type: 'success', text: 'Login successful! Redirecting...' });
      window.setTimeout(() => navigate(safeNextPath(params.get('next'))), 600);
      return;
    }
    setBusy(false);
    const text =
      result.error.kind === 'network'
        ? networkMessage()
        : displayMessage(result.error.message, 'Login failed. Please try again.');
    setMessage({ type: 'error', text });
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <Link to="/" className="logo">
            Synathrozo
          </Link>
          <p className="tagline">Create and manage your events with ease</p>
        </div>
        <form className="auth-form" onSubmit={(event) => void onSubmit(event)} noValidate>
          <h2>Welcome Back</h2>
          {message ? <FormMessage type={message.type}>{message.text}</FormMessage> : null}
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="Enter your email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? <ButtonSpinner /> : null}
            {busy ? 'Logging in...' : 'Log In'}
          </button>
          <p className="auth-switch">
            Don&apos;t have an account? <Link to="/signup">Sign up</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
