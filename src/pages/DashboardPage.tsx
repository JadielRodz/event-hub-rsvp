import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { HostLayout } from '../components/HostLayout';
import {
  DashboardSkeleton,
  EmptyState,
  ErrorState,
  ServiceUnreachable,
  useDocumentTitle,
} from '../components/ui';
import { useApi } from '../lib/api/context';
import { formatDate, getRelativeTime, isPastDate } from '../lib/dates';
import { displayMessage } from '../lib/result';
import { truncate } from '../lib/validation';

export function DashboardPage() {
  const api = useApi();
  const { user } = useAuth();
  useDocumentTitle('Synathrozo - Dashboard');
  const query = useQuery({
    queryKey: ['events', user?.id],
    queryFn: () => api.events.getAll(),
  });

  const name = user?.full_name || user?.email || 'there';
  const result = query.data;

  return (
    <HostLayout>
      <div className="container">
        <div className="page-header">
          <div>
            <h1>My Events</h1>
            <p className="welcome-text">
              Welcome back, <span>{name}</span>
            </p>
          </div>
          <Link to="/events/new" className="btn btn-primary">
            <span className="btn-icon">+</span> Create Event
          </Link>
        </div>

        {query.isPending ? <DashboardSkeleton /> : null}

        {result && !result.ok && result.error.kind === 'network' ? (
          <ServiceUnreachable onRetry={() => void query.refetch()} />
        ) : null}

        {result && !result.ok && result.error.kind !== 'network' ? (
          <ErrorState
            title="Couldn’t load events"
            message={displayMessage(result.error.message, 'Failed to load events')}
            onRetry={() => void query.refetch()}
          />
        ) : null}

        {result?.ok && result.data.length === 0 ? (
          <EmptyState
            icon="+"
            title="No events yet"
            action={
              <Link to="/events/new" className="btn btn-primary">
                <span className="btn-icon">+</span> Create Your First Event
              </Link>
            }
          >
            Create your first event and start sending beautiful invitations.
          </EmptyState>
        ) : null}

        {result?.ok && result.data.length > 0 ? (
          <div className="events-grid">
            {result.data.map((event) => {
              const past = isPastDate(event.event_date);
              return (
                <article key={event.id} className={`event-card${past ? ' event-past' : ''}`}>
                  <div className={`event-status ${past ? 'status-past' : 'status-upcoming'}`}>
                    {past ? 'Past' : getRelativeTime(event.event_date)}
                  </div>
                  <h3 className="event-title">{event.title}</h3>
                  <div className="event-details">
                    <div className="event-detail">
                      <span className="detail-icon" aria-hidden="true">
                        📅
                      </span>
                      <span>{formatDate(event.event_date)}</span>
                    </div>
                    <div className="event-detail">
                      <span className="detail-icon" aria-hidden="true">
                        📍
                      </span>
                      <span>{event.location || 'No location specified'}</span>
                    </div>
                  </div>
                  <p className="event-description">
                    {truncate(event.description || 'No description provided', 120)}
                  </p>
                  <div className="event-actions">
                    <Link to={`/events/${event.id}`} className="btn-card">
                      View Details →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        ) : null}
      </div>
    </HostLayout>
  );
}
