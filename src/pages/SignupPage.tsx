import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApi } from '../lib/api/context';
import { displayMessage, networkMessage } from '../lib/result';
import { isValidEmail, isValidPassword } from '../lib/validation';
import { ButtonSpinner, FormMessage, useDocumentTitle } from '../components/ui';

export function SignupPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useDocumentTitle('Synathrozo - Sign Up');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (!fullName.trim()) {
      setMessage({ type: 'error', text: 'Please enter your full name' });
      return;
    }
    if (!isValidEmail(email.trim())) {
      setMessage({ type: 'error', text: 'Please enter a valid email address' });
      return;
    }
    if (!isValidPassword(password)) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters long' });
      return;
    }
    if (password !== confirm) {
      setMessage({ type: 'error', text: 'Passwords do not match' });
      return;
    }
    setBusy(true);
    const result = await api.auth.signUp(email.trim(), password, fullName.trim());
    if (!result.ok) {
      setBusy(false);
      const text =
        result.error.kind === 'network'
          ? networkMessage()
          : displayMessage(result.error.message, 'Signup failed. Please try again.');
      setMessage({ type: 'error', text });
      return;
    }
    if (result.data.user && !result.data.session) {
      setBusy(false);
      setMessage({
        type: 'success',
        text: 'Account created! Please check your email to confirm your account.',
      });
      return;
    }
    setMessage({ type: 'success', text: 'Account created! Redirecting...' });
    window.setTimeout(() => navigate('/dashboard'), 600);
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
          <h2>Create Account</h2>
          {message ? <FormMessage type={message.type}>{message.text}</FormMessage> : null}
          <div className="form-group">
            <label htmlFor="fullname">Full Name</label>
            <input
              id="fullname"
              name="fullname"
              type="text"
              required
              autoComplete="name"
              maxLength={100}
              placeholder="Enter your full name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
          </div>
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
              minLength={6}
              autoComplete="new-password"
              placeholder="Create a password (min 6 characters)"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <div className="form-group">
            <label htmlFor="confirm-password">Confirm Password</label>
            <input
              id="confirm-password"
              name="confirm-password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Confirm your password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? <ButtonSpinner /> : null}
            {busy ? 'Creating account...' : 'Create Account'}
          </button>
          <p className="auth-switch">
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
