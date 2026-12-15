import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { HostLayout } from '../components/HostLayout';
import { RegistryEditor, type RegistryRow } from '../components/RegistryEditor';
import {
  ButtonSpinner,
  ConfirmDialog,
  FormMessage,
  ServiceUnreachable,
  Spinner,
  useDocumentTitle,
} from '../components/ui';
import { useApi } from '../lib/api/context';
import { formatDate, formatDateForInput, getRelativeTime, isPastDate } from '../lib/dates';
import { displayMessage, networkMessage } from '../lib/result';
import type { EventRecord } from '../lib/api/types';
import { pendingIncludingOpened } from '../lib/api/invitations';
import { parseRegistryLinks } from '../lib/validation';

export function EventDetailPage() {
  const { id = '' } = useParams();
  const api = useApi();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const eventQuery = useQuery({
    queryKey: ['event', id],
    queryFn: () => api.events.getById(id),
    enabled: Boolean(id),
  });
  const statsQuery = useQuery({
    queryKey: ['event-stats', id],
    queryFn: () => api.invitations.getStats(id),
    enabled: Boolean(id) && eventQuery.data?.ok === true,
  });

  const event = eventQuery.data?.ok ? eventQuery.data.data : null;
  const owned = Boolean(event && user && event.user_id === user.id);
  useDocumentTitle(event && owned ? `${event.title} - Synathrozo` : 'Event - Synathrozo');

  async function save(current: EventRecord, form: FormEvent<HTMLFormElement>) {
    form.preventDefault();
    setMessage(null);
    const data = new FormData(form.currentTarget);
    const title = String(data.get('title') || '').trim();
    const eventDate = String(data.get('event-date') || '');
    const description = String(data.get('description') || '').trim();
    const location = String(data.get('location') || '').trim();
    const special = String(data.get('special-message') || '').trim();
    if (!title) {
      setMessage({ type: 'error', text: 'Please enter an event title' });
      return;
    }
    if (!eventDate) {
      setMessage({ type: 'error', text: 'Please select a date and time' });
      return;
    }
    const registry = readRegistry(form.currentTarget);
    const links = parseRegistryLinks(registry);
    if (!links.ok) {
      setMessage({ type: 'error', text: links.message });
      return;
    }
    setBusy(true);
    const result = await api.events.update(current.id, {
      title,
      description: description || null,
      event_date: eventDate,
      location: location || null,
      special_message: special || null,
      registry_links: links.links.length > 0 ? links.links : null,
    });
    setBusy(false);
    if (!result.ok) {
      setMessage({
        type: 'error',
        text:
          result.error.kind === 'network'
            ? networkMessage()
            : displayMessage(result.error.message, 'Failed to update event'),
      });
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ['event', id] });
    await queryClient.invalidateQueries({ queryKey: ['events'] });
    setEditing(false);
  }

  async function remove() {
    setBusy(true);
    const result = await api.events.delete(id);
    setBusy(false);
    if (!result.ok) {
      setConfirmDelete(false);
      setMessage({
        type: 'error',
        text:
          result.error.kind === 'network'
            ? networkMessage()
            : displayMessage(result.error.message, 'Failed to delete event'),
      });
      return;
    }
    navigate('/dashboard');
  }

  let body = <Spinner label="Loading event details..." />;
  if (!id) {
    body = <Missing />;
  } else if (eventQuery.data && !eventQuery.data.ok) {
    body =
      eventQuery.data.error.kind === 'network' ? (
        <ServiceUnreachable onRetry={() => void eventQuery.refetch()} />
      ) : (
        <Missing />
      );
  } else if (event && !owned && user) {
    body = <Missing />;
  } else if (event && owned && !editing) {
    const past = isPastDate(event.event_date);
    const stats = statsQuery.data?.ok ? statsQuery.data.data : null;
    body = (
      <div className="card event-detail-card">
        <div className="event-detail-header">
          <div className={`event-status ${past ? 'status-past' : 'status-upcoming'}`}>
            {past ? 'Past Event' : getRelativeTime(event.event_date)}
          </div>
          <h1 className="event-detail-title">{event.title}</h1>
        </div>
        <div className="event-detail-info">
          <div className="info-item">
            <span className="info-icon" aria-hidden="true">
              📅
            </span>
            <div>
              <label>Date & Time</label>
              <p>{formatDate(event.event_date)}</p>
            </div>
          </div>
          <div className="info-item">
            <span className="info-icon" aria-hidden="true">
              📍
            </span>
            <div>
              <label>Location</label>
              <p>{event.location || 'No location specified'}</p>
            </div>
          </div>
        </div>
        <div className="event-detail-description">
          <label>Description</label>
          <p>{event.description || 'No description provided'}</p>
        </div>
        <div className="event-detail-meta">
          <small>Created: {new Date(event.created_at).toLocaleDateString()}</small>
          {event.updated_at && event.updated_at !== event.created_at ? (
            <small>Last updated: {new Date(event.updated_at).toLocaleDateString()}</small>
          ) : null}
        </div>
        {stats && stats.total > 0 ? (
          <div className="invitation-stats-mini">
            <h4>RSVP Status</h4>
            <div className="stats-mini">
              <span className="stat-mini">
                <strong>{stats.accepted}</strong> Attending
              </span>
              <span className="stat-mini">
                <strong>{stats.declined}</strong> Declined
              </span>
              <span className="stat-mini">
                <strong>{pendingIncludingOpened(stats)}</strong> Pending
              </span>
              <span className="stat-mini stat-highlight">
                <strong>{stats.totalGuests}</strong> Total Guests
              </span>
            </div>
          </div>
        ) : null}
        <div className="event-detail-actions">
          <Link to={`/events/${event.id}/invitations`} className="btn btn-secondary">
            Manage Invitations
          </Link>
          <button type="button" className="btn btn-primary" onClick={() => setEditing(true)}>
            Edit Event
          </button>
          <button type="button" className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
            Delete Event
          </button>
        </div>
      </div>
    );
  } else if (event && owned && editing) {
    body = (
      <EditForm
        event={event}
        busy={busy}
        message={message}
        onCancel={() => {
          setMessage(null);
          setEditing(false);
        }}
        onSubmit={(form) => void save(event, form)}
      />
    );
  }

  return (
    <HostLayout>
      <div className="container container-sm">
        <div className="page-header">
          <Link to="/dashboard" className="back-link">
            ← Back to Events
          </Link>
        </div>
        {message && !editing ? <FormMessage type={message.type}>{message.text}</FormMessage> : null}
        {body}
      </div>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete Event?"
        body="Are you sure you want to delete this event? This action cannot be undone."
        confirmLabel="Delete"
        danger
        busy={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void remove()}
      />
    </HostLayout>
  );
}

function Missing() {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">
        !
      </div>
      <h2>Event Not Found</h2>
      <p>
        The event you&apos;re looking for doesn&apos;t exist or you don&apos;t have permission to
        view it.
      </p>
      <Link to="/dashboard" className="btn btn-primary">
        Back to Dashboard
      </Link>
    </div>
  );
}

function readRegistry(form: HTMLFormElement): RegistryRow[] {
  const names = Array.from(form.querySelectorAll<HTMLInputElement>('.registry-name'));
  const urls = Array.from(form.querySelectorAll<HTMLInputElement>('.registry-url'));
  return names.map((name, index) => ({ name: name.value, url: urls[index]?.value ?? '' }));
}

function EditForm({
  event,
  busy,
  message,
  onCancel,
  onSubmit,
}: {
  event: EventRecord;
  busy: boolean;
  message: { type: 'error' | 'success'; text: string } | null;
  onCancel: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [registry, setRegistry] = useState<RegistryRow[]>(event.registry_links ?? []);
  return (
    <>
      <div className="page-header">
        <div>
          <h1>Edit Event</h1>
          <p>Update your event details below</p>
        </div>
      </div>
      <div className="card">
        <form className="form" onSubmit={onSubmit} noValidate>
          {message ? <FormMessage type={message.type}>{message.text}</FormMessage> : null}
          <div className="form-group">
            <label htmlFor="edit-title">
              Event Title <span className="required">*</span>
            </label>
            <input
              id="edit-title"
              name="title"
              required
              maxLength={100}
              defaultValue={event.title}
            />
          </div>
          <div className="form-group">
            <label htmlFor="edit-description">Description</label>
            <textarea
              id="edit-description"
              name="description"
              rows={4}
              maxLength={1000}
              defaultValue={event.description ?? ''}
            />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="edit-date">
                Date & Time <span className="required">*</span>
              </label>
              <input
                id="edit-date"
                name="event-date"
                type="datetime-local"
                required
                defaultValue={formatDateForInput(event.event_date)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="edit-location">Location</label>
              <input
                id="edit-location"
                name="location"
                maxLength={200}
                defaultValue={event.location ?? ''}
              />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="edit-special-message">Special Activities & Schedule (optional)</label>
            <p className="form-hint" style={{ marginBottom: 8 }}>
              Let guests know about special activities, games, or the event schedule. This will be
              highlighted in confirmation emails.
            </p>
            <textarea
              id="edit-special-message"
              name="special-message"
              rows={4}
              maxLength={1000}
              defaultValue={event.special_message ?? ''}
            />
          </div>
          <RegistryEditor rows={registry} onChange={setRegistry} />
          <div className="form-actions">
            <button type="button" className="btn btn-outline" onClick={onCancel}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? <ButtonSpinner /> : null}
              {busy ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
