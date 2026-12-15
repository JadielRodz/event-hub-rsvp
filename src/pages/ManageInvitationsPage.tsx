import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { HostLayout } from '../components/HostLayout';
import {
  ButtonSpinner,
  ConfirmDialog,
  FormMessage,
  ServiceUnreachable,
  Spinner,
  useDocumentTitle,
} from '../components/ui';
import { useToast } from '../components/toast';
import { useApi } from '../lib/api/context';
import { getStatusDisplay, pendingIncludingOpened, tallyStats } from '../lib/api/invitations';
import type { EventRecord, Invitation } from '../lib/api/types';
import { formatPhoneDisplay } from '../lib/phone';
import { formatSentDate } from '../lib/dates';
import { displayMessage, networkMessage } from '../lib/result';
import { browserOrigin, getRsvpLink, getWalkInLink } from '../lib/routes';
import { parseGuestEmails } from '../lib/validation';

export function ManageInvitationsPage() {
  const { id = '' } = useParams();
  const api = useApi();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [emails, setEmails] = useState('');
  const [notice, setNotice] = useState<{
    type: 'error' | 'success' | 'warning';
    text: string;
  } | null>(null);
  const [adding, setAdding] = useState(false);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [regenId, setRegenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [sendingAll, setSendingAll] = useState(false);
  const [progress, setProgress] = useState<{
    current: number;
    total: number;
    success: number;
    failed: number;
  } | null>(null);

  const eventQuery = useQuery({
    queryKey: ['event', id],
    queryFn: () => api.events.getById(id),
    enabled: Boolean(id),
  });
  const listQuery = useQuery({
    queryKey: ['invitations', id],
    queryFn: () => api.invitations.getByEvent(id),
    enabled: Boolean(id),
  });

  const event = eventQuery.data?.ok ? eventQuery.data.data : null;
  const owned = Boolean(event && user && event.user_id === user.id);
  const invitations = listQuery.data?.ok ? listQuery.data.data : [];
  useDocumentTitle(event ? `Invitations: ${event.title} - Synathrozo` : 'Invitations - Synathrozo');

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: ['invitations', id] });
    await queryClient.invalidateQueries({ queryKey: ['event-stats', id] });
  }

  async function addGuests() {
    setNotice(null);
    const parsed = parseGuestEmails(emails);
    if (!emails.trim()) {
      setNotice({ type: 'error', text: 'Please enter at least one email address' });
      return;
    }
    if (parsed.length === 0) {
      setNotice({ type: 'error', text: 'Please enter valid email addresses' });
      return;
    }
    const existing = new Set(invitations.map((item) => item.email?.toLowerCase()));
    const fresh = parsed.filter((email) => !existing.has(email));
    if (fresh.length === 0) {
      setNotice({ type: 'warning', text: 'All email addresses are already invited' });
      return;
    }
    setAdding(true);
    const result = await api.invitations.create(id, fresh);
    setAdding(false);
    if (!result.ok) {
      setNotice({
        type: 'error',
        text:
          result.error.kind === 'network'
            ? networkMessage()
            : displayMessage(result.error.message, 'Failed to add guests'),
      });
      return;
    }
    setEmails('');
    setNotice({ type: 'success', text: `${fresh.length} guest(s) added successfully!` });
    await refresh();
  }

  async function sendOne(invitation: Invitation, current: EventRecord) {
    setBusyId(invitation.id);
    // The legacy manage page sends the per-guest envelope as a confirmation email.
    const result = await api.email.sendInvitation(invitation, current, { isConfirmation: true });
    setBusyId(null);
    if (!result.ok) {
      toast(`Failed to send: ${displayMessage(result.error.message, 'Unknown error')}`);
      return;
    }
    toast('Email sent!');
    await refresh();
  }

  async function sendAll(current: EventRecord) {
    const toSend = invitations.filter((item) => item.email && !item.sent_at);
    if (toSend.length === 0) {
      toast('No unsent emails to send');
      return;
    }
    if (!window.confirm(`Send invitation emails to ${toSend.length} guest(s)?`)) return;
    setSendingAll(true);
    setProgress({ current: 0, total: toSend.length, success: 0, failed: 0 });
    const results = await api.email.sendBulk(toSend, current, (update) => setProgress(update));
    setProgress((previous) =>
      previous
        ? { ...previous, success: results.success, failed: results.failed, current: previous.total }
        : previous,
    );
    if (results.errors.length > 0) {
      setNotice({
        type: 'warning',
        text: results.errors.map((item) => `${item.email}: ${item.error}`).join(' · '),
      });
    }
    window.setTimeout(() => {
      setSendingAll(false);
      setProgress(null);
    }, 2500);
    await refresh();
  }

  async function regenerate(invitationId: string) {
    setBusyId(invitationId);
    const result = await api.invitations.regenerateToken(invitationId);
    setBusyId(null);
    setRegenId(null);
    if (!result.ok) {
      toast(`Failed: ${displayMessage(result.error.message, 'Unknown error')}`);
      return;
    }
    toast('New link generated!');
    await refresh();
  }

  async function remove(invitationId: string) {
    setBusyId(invitationId);
    const result = await api.invitations.delete(invitationId);
    setBusyId(null);
    setRemoveId(null);
    if (!result.ok) {
      toast('Failed to remove guest');
      return;
    }
    toast('Guest removed');
    await refresh();
  }

  async function copy(text: string, okMessage: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }
    toast(okMessage);
  }

  if (!id) return <Missing />;

  let content = <Spinner label="Loading invitations..." />;
  if (eventQuery.data && !eventQuery.data.ok) {
    content =
      eventQuery.data.error.kind === 'network' ? (
        <ServiceUnreachable onRetry={() => void eventQuery.refetch()} />
      ) : (
        <Missing />
      );
  } else if (listQuery.data && !listQuery.data.ok) {
    content =
      listQuery.data.error.kind === 'network' ? (
        <ServiceUnreachable onRetry={() => void listQuery.refetch()} />
      ) : (
        <Missing />
      );
  } else if (event && user && !owned) {
    content = <Missing />;
  } else if (event && owned && listQuery.data?.ok) {
    const stats = tallyStats(
      invitations.map((item) => ({ status: item.status, guest_count: item.guest_count })),
    );
    const share = getWalkInLink(event.id, browserOrigin());
    content = (
      <>
        <div className="page-header">
          <div>
            <Link to={`/events/${event.id}`} className="back-link">
              ← Back to Event
            </Link>
            <h1>Invitations: {event.title}</h1>
          </div>
        </div>
        <div className="stats-bar">
          <div className="stat-item">
            <span className="stat-number">{stats.total}</span>
            <span className="stat-label">Invited</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{stats.accepted}</span>
            <span className="stat-label">Attending</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{stats.declined}</span>
            <span className="stat-label">Declined</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{pendingIncludingOpened(stats)}</span>
            <span className="stat-label">Pending</span>
          </div>
          <div className="stat-item stat-highlight">
            <span className="stat-number">{stats.totalGuests}</span>
            <span className="stat-label">Total Guests</span>
          </div>
        </div>

        <div className="card share-card">
          <h3>Share Event Link</h3>
          <p>Copy this link to share with guests. They can RSVP without needing an account.</p>
          <div className="copy-link-container">
            <input
              className="copy-link-input"
              readOnly
              value={share}
              aria-label="Shareable RSVP link"
            />
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void copy(share, 'Link copied to clipboard!')}
            >
              Copy Link
            </button>
          </div>
        </div>

        <div className="card">
          <h3>Add Guests</h3>
          <p>Enter email addresses (one per line, or separated by commas)</p>
          {notice ? <FormMessage type={notice.type}>{notice.text}</FormMessage> : null}
          <div className="form-group">
            <label htmlFor="emails-input" className="sr-only">
              Guest emails
            </label>
            <textarea
              id="emails-input"
              rows={3}
              placeholder={'email1@example.com\nemail2@example.com'}
              value={emails}
              onChange={(input) => setEmails(input.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={adding}
            onClick={() => void addGuests()}
          >
            {adding ? <ButtonSpinner /> : null}
            {adding ? 'Adding...' : 'Add Guests'}
          </button>
        </div>

        <div className="bulk-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={sendingAll}
            onClick={() => void sendAll(event)}
          >
            Send All Invitations
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              const phones = invitations
                .filter((item) => item.phone && item.status === 'accepted')
                .map((item) => item.phone)
                .join('\n');
              if (!phones) {
                toast('No phone numbers to copy');
                return;
              }
              void copy(phones, 'Phone numbers copied!');
            }}
          >
            Copy All Phones
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              const list = invitations
                .filter((item) => item.email)
                .map((item) => item.email)
                .join(', ');
              if (!list) {
                toast('No emails to copy');
                return;
              }
              void copy(list, 'Emails copied!');
            }}
          >
            Copy All Emails
          </button>
        </div>

        {progress ? (
          <div className="email-progress-bar">
            <div className="progress-content">
              <span>
                {progress.current >= progress.total
                  ? `Done! ${progress.success} sent, ${progress.failed} failed`
                  : `Sending... (${progress.success} sent, ${progress.failed} failed)`}
              </span>
              <div className="progress-bar-container">
                <div
                  className="progress-bar-fill"
                  style={{
                    width: `${progress.total ? (progress.current / progress.total) * 100 : 0}%`,
                  }}
                />
              </div>
              <span>
                {progress.current} / {progress.total}
              </span>
            </div>
          </div>
        ) : null}

        <div className="card">
          <h3>Guest List</h3>
          {invitations.length === 0 ? (
            <div className="empty-state-small">
              <p>No guests invited yet. Add some emails above to get started.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="invitations-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Status</th>
                    <th>Sent</th>
                    <th>Guests</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invitations.map((invitation) => {
                    const status = getStatusDisplay(invitation.status);
                    const link = getRsvpLink(invitation.token, browserOrigin());
                    return (
                      <tr key={invitation.id}>
                        <td>{invitation.name || '—'}</td>
                        <td>{invitation.email || '—'}</td>
                        <td>{formatPhoneDisplay(invitation.phone)}</td>
                        <td>
                          <span className={`status-badge ${status.className}`}>{status.label}</span>
                        </td>
                        <td className="sent-status">
                          {invitation.sent_at ? (
                            <span className="sent-badge">{formatSentDate(invitation.sent_at)}</span>
                          ) : (
                            <span className="not-sent">Not sent</span>
                          )}
                        </td>
                        <td>{invitation.status === 'accepted' ? invitation.guest_count : '—'}</td>
                        <td className="actions-cell">
                          {invitation.email ? (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline"
                              aria-label={`Send email to ${invitation.email}`}
                              disabled={busyId === invitation.id}
                              onClick={() => void sendOne(invitation, event)}
                            >
                              Send
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            aria-label="Copy RSVP link"
                            onClick={() => void copy(link, 'Link copied!')}
                          >
                            Copy link
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            aria-label="Regenerate link"
                            onClick={() => setRegenId(invitation.id)}
                          >
                            New link
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            aria-label="Remove guest"
                            onClick={() => setRemoveId(invitation.id)}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>
    );
  }

  return (
    <HostLayout>
      <div className="container">
        {content}
        <ConfirmDialog
          open={Boolean(removeId)}
          title="Remove guest?"
          body="Are you sure you want to remove this guest from the invitation list?"
          confirmLabel="Remove"
          danger
          busy={busyId === removeId}
          onCancel={() => setRemoveId(null)}
          onConfirm={() => {
            if (removeId) void remove(removeId);
          }}
        />
        <ConfirmDialog
          open={Boolean(regenId)}
          title="Generate a new link?"
          body="The old link will stop working."
          confirmLabel="Generate"
          busy={busyId === regenId}
          onCancel={() => setRegenId(null)}
          onConfirm={() => {
            if (regenId) void regenerate(regenId);
          }}
        />
      </div>
    </HostLayout>
  );
}

function Missing() {
  return (
    <HostLayout>
      <div className="container">
        <div className="empty-state">
          <div className="empty-icon" aria-hidden="true">
            !
          </div>
          <h2>Event Not Found</h2>
          <p>
            The event you&apos;re looking for doesn&apos;t exist or you don&apos;t have permission
            to manage it.
          </p>
          <Link to="/dashboard" className="btn btn-primary">
            Back to Dashboard
          </Link>
        </div>
      </div>
    </HostLayout>
  );
}
