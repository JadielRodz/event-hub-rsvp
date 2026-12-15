import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../components/ui';

export function NotFoundPage() {
  useDocumentTitle('Page not found - Synathrozo');
  return (
    <div className="auth-container">
      <div className="auth-card not-found-page" style={{ textAlign: 'center' }}>
        <Link to="/" className="logo">
          Synathrozo
        </Link>
        <h1 style={{ margin: '1rem 0 0.5rem' }}>Page not found</h1>
        <p className="tagline" style={{ marginBottom: '1.5rem' }}>
          That link doesn&apos;t match a page. Check the address, or head back home.
        </p>
        <Link to="/" className="btn btn-primary">
          Go to Synathrozo
        </Link>
      </div>
    </div>
  );
}
