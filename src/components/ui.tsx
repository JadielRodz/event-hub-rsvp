import { Component, useEffect, type ReactNode } from 'react';
import { displayMessage } from '../lib/result';

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title;
  }, [title]);
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="loading-container page-loading" role="status">
      <div className="spinner-large" />
      <p>{label}</p>
    </div>
  );
}

export function ButtonSpinner() {
  return <span className="spinner" aria-hidden="true" />;
}

export function FormMessage({
  type,
  children,
}: {
  type: 'error' | 'success' | 'warning';
  children: ReactNode;
}) {
  return (
    <div className={`message ${type}`} role={type === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: string;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">
        {icon}
      </div>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}

export function ErrorState({
  title,
  message,
  onRetry,
}: {
  title: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="empty-state" role="alert">
      <div className="empty-icon" aria-hidden="true">
        !
      </div>
      <h2>{title}</h2>
      <p>{displayMessage(message, 'Something went wrong. Please try again.')}</p>
      {onRetry ? (
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function ServiceUnreachable({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="empty-state unreachable" role="alert">
      <div className="empty-icon" aria-hidden="true">
        …
      </div>
      <h2>Can&apos;t reach the service right now — try again soon</h2>
      <p>Synathrozo couldn&apos;t contact the service. Check your connection, then try again.</p>
      {onRetry ? (
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="skeleton-grid" aria-hidden="true">
      {[0, 1, 2].map((item) => (
        <div className="skeleton-card" key={item}>
          <div className="skeleton-line" style={{ height: 18, width: '45%', marginBottom: 14 }} />
          <div className="skeleton-line" style={{ height: 22, width: '80%', marginBottom: 12 }} />
          <div className="skeleton-line" style={{ height: 14, width: '70%', marginBottom: 8 }} />
          <div className="skeleton-line" style={{ height: 14, width: '55%', marginBottom: 20 }} />
          <div className="skeleton-line" style={{ height: 32, width: 110, borderRadius: 6 }} />
        </div>
      ))}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return (
    <div className="modal" role="presentation">
      <button
        type="button"
        className="modal-overlay"
        aria-label="Close dialog"
        onClick={onCancel}
      />
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
      >
        <h2 id="confirm-title">{title}</h2>
        <p>{body}</p>
        <div className="modal-actions">
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? <ButtonSpinner /> : null}
            {busy ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface BoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorState
          title="Something went wrong"
          message="This page hit an unexpected error."
          onRetry={() => this.setState({ error: null })}
        />
      );
    }
    return this.props.children;
  }
}
