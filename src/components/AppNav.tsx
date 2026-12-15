import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useApi } from '../lib/api/context';
import { useAuth } from '../auth/AuthProvider';

function itemClass({ isActive }: { isActive: boolean }): string {
  return `nav-link${isActive ? ' active' : ''}`;
}

export function AppNav() {
  const api = useApi();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  async function logout() {
    await api.auth.signOut();
    setOpen(false);
    navigate('/login');
  }

  return (
    <nav className="navbar">
      <div className="nav-container">
        <NavLink to="/dashboard" className="nav-logo" onClick={() => setOpen(false)}>
          Synathrozo
        </NavLink>
        <div className={`nav-menu${open ? ' active' : ''}`}>
          <NavLink to="/dashboard" className={itemClass} onClick={() => setOpen(false)}>
            My Events
          </NavLink>
          <NavLink to="/events/new" className={itemClass} onClick={() => setOpen(false)}>
            Create Event
          </NavLink>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => void logout()}>
            Logout
          </button>
        </div>
        <button
          type="button"
          className="nav-toggle"
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
      <span className="sr-only">{user?.email}</span>
    </nav>
  );
}
