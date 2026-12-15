import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApi } from '../lib/api/context';
import type { Invitation, PublicEvent, RegistryLink } from '../lib/api/types';
import { downloadIcs } from '../lib/calendar';
import { formatDate, invitationDateParts } from '../lib/dates';
import { clampGuestCount, formatPhoneInput, isValidPhone } from '../lib/phone';
import {
  asApiError,
  displayMessage,
  fail,
  networkMessage,
  ok,
  type ApiResult,
} from '../lib/result';
import { canSubmitRSVP, recordRSVPSubmission } from '../lib/rsvpThrottle';
import { templateClass } from '../lib/templates';
import { isValidEmail, safeHttpUrl, safeImageUrl } from '../lib/validation';
import { ServiceUnreachable, useDocumentTitle } from '../components/ui';

interface RsvpEvent {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  location: string | null;
  template: string | null;
  custom_image_url: string | null;
  registry_links: RegistryLink[] | null;
}

type Load =
  | { type: 'invitation'; invitation: Invitation; event: RsvpEvent }
  | { type: 'walkin'; event: RsvpEvent };

const GUEST_OPTIONS: Array<[number, string]> = [
  [1, 'Just myself'],
  [2, '2 guests'],
  [3, '3 guests'],
  [4, '4 guests'],
  [5, '5 guests'],
  [6, '6+ guests'],
];

function toRsvpEvent(event: PublicEvent | RsvpEvent): RsvpEvent {
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    event_date: event.event_date,
    location: event.location,
    template: event.template,
    custom_image_url: event.custom_image_url,
    registry_links: event.registry_links,
  };
}

export function RsvpPage() {
  const api = useApi();
  const [params] = useSearchParams();
  const token = params.get('token');
  const eventId = params.get('event');
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("You're Invited! - Synathrozo");
  useDocumentTitle(title);

  const query = useQuery({
    queryKey: ['rsvp', token, eventId],
    enabled: Boolean(token || eventId),
    queryFn: async (): Promise<ApiResult<Load>> => {
      try {
        if (token) {
          const result = await api.guest.getInvitationByToken(token);
          if (!result.ok) return result;
          if (!result.data.events) return fail('not_found', 'Not found');
          return ok({
            type: 'invitation',
            invitation: result.data,
            event: toRsvpEvent(result.data.events),
          });
        }
        const result = await api.events.getById(eventId || '');
        if (!result.ok) return result;
        return ok({ type: 'walkin', event: toRsvpEvent(result.data) });
      } catch (error) {
        return asApiError(error);
      }
    },
  });

  const loaded = query.data?.ok ? query.data.data : null;

  useEffect(() => {
    if (token && loaded?.type === 'invitation' && loaded.invitation.status === 'pending') {
      void api.guest.markOpened(token);
    }
  }, [api, loaded, token]);

  useEffect(() => {
    if (loaded) setTitle(`You're Invited: ${loaded.event.title}`);
  }, [loaded]);

  if (!token && !eventId) {
    return (
      <Shell templateId="shabby-chic">
        <NotFound />
      </Shell>
    );
  }

  if (query.isPending) {
    return (
      <Shell templateId="shabby-chic">
        <div className="evite-card" role="status">
          <div className="evite-frame">
            <div className="evite-inner">
              <div className="evite-loading">
                <div className="evite-spinner" />
                <p>Opening your invitation...</p>
              </div>
            </div>
          </div>
        </div>
      </Shell>
    );
  }

  const loadError = query.isError
    ? asApiError(query.error)
    : query.data && !query.data.ok
      ? query.data
      : null;
  if (loadError && !loadError.ok && loadError.error.kind !== 'not_found') {
    return (
      <Shell templateId="shabby-chic">
        <div className="evite-card">
          <ServiceUnreachable onRetry={() => void query.refetch()} />
        </div>
      </Shell>
    );
  }

  if (loadError && !loadError.ok) {
    return (
      <Shell templateId="shabby-chic">
        <NotFound />
      </Shell>
    );
  }

  if (!loaded) return null;

  const invitation = loaded.type === 'invitation' ? loaded.invitation : null;
  const answered =
    invitation && (invitation.status === 'accepted' || invitation.status === 'declined');
  const custom =
    loaded.event.template === 'custom' && Boolean(safeImageUrl(loaded.event.custom_image_url));

  return (
    <Shell templateId={custom && (editing || !answered) ? 'custom' : loaded.event.template}>
      {answered && invitation && !editing ? (
        <AlreadyResponded
          event={loaded.event}
          invitation={invitation}
          onChange={() => setEditing(true)}
        />
      ) : (
        <RsvpForm
          event={loaded.event}
          invitation={invitation}
          token={loaded.type === 'invitation' ? token : null}
          custom={custom}
        />
      )}
    </Shell>
  );
}

function Shell({ templateId, children }: { templateId: string | null; children: ReactNode }) {
  return <div className={`evite-page ${templateClass(templateId)}`}>{children}</div>;
}

function NotFound() {
  return (
    <div className="evite-card" role="alert">
      <div className="evite-frame">
        <div className="evite-inner">
          <div className="evite-error">
            <div className="evite-error-icon" aria-hidden="true">
              ✿
            </div>
            <h2>Invitation Not Found</h2>
            <p>This invitation link is no longer available.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function AlreadyResponded({
  event,
  invitation,
  onChange,
}: {
  event: RsvpEvent;
  invitation: Invitation;
  onChange: () => void;
}) {
  const attending = invitation.status === 'accepted';
  return (
    <div className="evite-card">
      <div className="evite-frame">
        <div className="evite-inner">
          <div className="evite-oval-frame">
            <div className="evite-header">
              <div className="evite-preheader">you&apos;re invited to</div>
              <h1 className="evite-title">{event.title}</h1>
            </div>
          </div>
          <div className="evite-responded">
            <div className="evite-responded-icon" aria-hidden="true">
              {attending ? '🌷' : '🌸'}
            </div>
            <h2>{attending ? "You're Attending!" : 'Response Received'}</h2>
            <p>
              {attending ? "We can't wait to see you there!" : 'Thank you for letting us know.'}
            </p>
            <div className="evite-success-details">
              <p>
                <strong>Your Response:</strong> {attending ? 'Attending' : 'Not Attending'}
              </p>
              {attending && invitation.guest_count > 1 ? (
                <p>
                  <strong>Guests:</strong> {invitation.guest_count}
                </p>
              ) : null}
            </div>
            <button type="button" className="evite-change-btn" onClick={onChange}>
              Change Response
            </button>
          </div>
        </div>
      </div>
      <div className="evite-footer">
        <p>✿ Powered by Synathrozo ✿</p>
      </div>
    </div>
  );
}

function RsvpForm({
  event,
  invitation,
  token,
  custom,
}: {
  event: RsvpEvent;
  invitation: Invitation | null;
  token: string | null;
  custom: boolean;
}) {
  const api = useApi();
  const [attending, setAttending] = useState<boolean | null>(null);
  const [name, setName] = useState(invitation?.name ?? '');
  const [phone, setPhone] = useState(invitation?.phone ? formatPhoneInput(invitation.phone) : '');
  const [email, setEmail] = useState(invitation?.email ?? '');
  const [guestCount, setGuestCount] = useState(
    invitation?.guest_count && invitation.guest_count > 0 ? invitation.guest_count : 1,
  );
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState<{ attending: boolean; guestCount: number } | null>(null);

  async function onSubmit(formEvent: FormEvent) {
    formEvent.preventDefault();
    setError(null);
    if (attending === null) {
      setError('Please select your response');
      return;
    }
    if (!name.trim()) {
      setError('Please enter your name');
      return;
    }
    if (!isValidPhone(phone)) {
      setError('Please enter a valid phone number');
      return;
    }
    if (!email.trim() || !isValidEmail(email.trim())) {
      setError('Please enter a valid email address');
      return;
    }
    if (!token && !canSubmitRSVP(event.id)) {
      setError('You have already submitted a response for this event. Please try again later.');
      return;
    }

    const count = clampGuestCount(attending, guestCount);
    setBusy(true);
    const payload = {
      name: name.trim(),
      phone,
      email: email.trim() || null,
      attending,
      guest_count: count,
      message: note.trim() || null,
    };
    const result = token
      ? await api.guest.respondToInvitation(token, payload)
      : await api.guest.createWalkInRsvp(event.id, payload);
    setBusy(false);
    if (!result.ok) {
      setError(
        result.error.kind === 'network' ||
          result.error.kind === 'auth' ||
          result.error.kind === 'unknown'
          ? networkMessage()
          : displayMessage(result.error.message, 'Failed to submit response'),
      );
      return;
    }
    if (!token) recordRSVPSubmission(event.id);
    setSuccess({ attending, guestCount: count });
  }

  if (success) {
    return (
      <Success
        event={event}
        attending={success.attending}
        guestCount={success.guestCount}
        custom={custom}
      />
    );
  }

  const fields = (
    <form onSubmit={(formEvent) => void onSubmit(formEvent)} noValidate>
      {error ? (
        <div className={custom ? 'message error' : 'evite-message error'} role="alert">
          {error}
        </div>
      ) : null}
      <ResponseChoices attending={attending} custom={custom} onChange={setAttending} />
      <NamePhoneEmail
        custom={custom}
        name={name}
        phone={phone}
        email={email}
        onName={setName}
        onPhone={(value) => setPhone(formatPhoneInput(value))}
        onEmail={setEmail}
      />
      {attending === true ? (
        <div
          className={custom ? 'form-group' : 'evite-form-group evite-guest-count show'}
          id="guest-count-section"
        >
          <label htmlFor="guest-count">Number of Guests Attending</label>
          <select
            id="guest-count"
            value={String(Math.min(guestCount, 6))}
            onChange={(input) => setGuestCount(Number(input.target.value))}
          >
            {GUEST_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <div className={custom ? 'form-group' : 'evite-form-group'}>
        <label htmlFor="rsvp-message">Message to Host (optional)</label>
        <textarea
          id="rsvp-message"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(input) => setNote(input.target.value)}
        />
      </div>
      <button
        type="submit"
        className={custom ? 'btn btn-primary btn-block' : 'evite-submit'}
        disabled={busy}
      >
        {busy ? 'Sending...' : 'Send Response'}
      </button>
    </form>
  );

  if (custom) {
    const image = safeImageUrl(event.custom_image_url);
    const parts = invitationDateParts(event.event_date);
    return (
      <div className="custom-invitation-container">
        {image ? <img className="custom-invitation-image" src={image} alt={event.title} /> : null}
        <div className="custom-rsvp-form">
          <div className="custom-event-details">
            <h3>{event.title}</h3>
            <p>
              <strong>{parts.longDate}</strong> at {parts.time}
            </p>
            <p>{event.location || 'Location to be announced'}</p>
            {event.description ? (
              <p style={{ marginTop: 12, fontStyle: 'italic' }}>{event.description}</p>
            ) : null}
          </div>
          <h2>RSVP</h2>
          {fields}
        </div>
      </div>
    );
  }

  const parts = invitationDateParts(event.event_date);
  return (
    <div className="evite-card" id="rsvp-form-container">
      <div className="evite-border" />
      <div className="evite-frame">
        <div className="evite-inner">
          <div className="evite-oval-frame">
            <div className="evite-header">
              <div className="evite-preheader">join us for</div>
              <h1 className="evite-title">{event.title}</h1>
            </div>
            <div className="evite-divider">
              <span className="evite-divider-line" />
              <span className="evite-divider-icon">✿</span>
              <span className="evite-divider-line" />
            </div>
            {invitation?.name ? (
              <div className="evite-honoree">
                <div className="evite-honoree-label">honoring</div>
                <div className="evite-honoree-name">{invitation.name}</div>
              </div>
            ) : null}
            <div className="evite-date-display">
              <div className="evite-date-col">
                <div className="evite-date-day">{parts.day}</div>
              </div>
              <div className="evite-date-col">
                <div className="evite-date-num">{parts.dateNum}</div>
              </div>
              <div className="evite-date-col">
                <div className="evite-date-month">{parts.month}</div>
              </div>
            </div>
            <div className="evite-details">
              <div className="evite-details-line">
                <span>at {parts.time}</span>
              </div>
              <div className="evite-details-line">
                <span>{event.location || 'Location to be announced'}</span>
              </div>
            </div>
          </div>
          {event.description ? (
            <div className="evite-description">
              <p className="evite-description-text">{event.description}</p>
            </div>
          ) : null}
        </div>
      </div>
      <div className="evite-rsvp">
        <div className="evite-rsvp-title">Kindly respond by replying below</div>
        {fields}
      </div>
      <div className="evite-footer">
        <p>✿ Powered by Synathrozo ✿</p>
      </div>
    </div>
  );
}

function ResponseChoices({
  attending,
  custom,
  onChange,
}: {
  attending: boolean | null;
  custom: boolean;
  onChange: (value: boolean) => void;
}) {
  if (custom) {
    return (
      <div className="form-group">
        <label>Will you be attending?</label>
        <div className="custom-attending-options">
          <label className="custom-attending-option">
            <input
              type="radio"
              name="attending"
              checked={attending === true}
              onChange={() => onChange(true)}
            />
            <span>Yes, I&apos;ll be there!</span>
          </label>
          <label className="custom-attending-option">
            <input
              type="radio"
              name="attending"
              checked={attending === false}
              onChange={() => onChange(false)}
            />
            <span>Sorry, can&apos;t make it</span>
          </label>
        </div>
      </div>
    );
  }
  return (
    <div className="evite-response-options">
      <label className="evite-response-option">
        <input
          type="radio"
          name="attending"
          checked={attending === true}
          onChange={() => onChange(true)}
        />
        <span className="evite-response-card response-yes">
          <span className="evite-response-emoji" aria-hidden="true">
            🌸
          </span>
          <span className="evite-response-text">Joyfully Accepts</span>
        </span>
      </label>
      <label className="evite-response-option">
        <input
          type="radio"
          name="attending"
          checked={attending === false}
          onChange={() => onChange(false)}
        />
        <span className="evite-response-card response-no">
          <span className="evite-response-emoji" aria-hidden="true">
            🥀
          </span>
          <span className="evite-response-text">Regretfully Declines</span>
        </span>
      </label>
    </div>
  );
}

function NamePhoneEmail({
  custom,
  name,
  phone,
  email,
  onName,
  onPhone,
  onEmail,
}: {
  custom: boolean;
  name: string;
  phone: string;
  email: string;
  onName: (value: string) => void;
  onPhone: (value: string) => void;
  onEmail: (value: string) => void;
}) {
  const group = custom ? 'form-group' : 'evite-form-group';
  const row = custom ? 'form-row' : 'evite-form-row';
  return (
    <>
      <div className={group}>
        <label htmlFor="name">
          Your Name <span className="required">*</span>
        </label>
        <input
          id="name"
          required
          maxLength={100}
          placeholder="Enter your full name"
          value={name}
          onChange={(event) => onName(event.target.value)}
        />
      </div>
      <div className={row}>
        <div className={group}>
          <label htmlFor="phone">
            Phone Number <span className="required">*</span>
          </label>
          <input
            id="phone"
            type="tel"
            required
            maxLength={20}
            placeholder="(555) 123-4567"
            value={phone}
            onChange={(event) => onPhone(event.target.value)}
          />
          {custom ? null : <div className="evite-form-hint">For event updates</div>}
        </div>
        <div className={group}>
          <label htmlFor="email">
            Email <span className="required">*</span>
          </label>
          <input
            id="email"
            type="email"
            required
            maxLength={254}
            placeholder="your@email.com"
            value={email}
            onChange={(event) => onEmail(event.target.value)}
          />
          {custom ? null : <div className="evite-form-hint">For invitation details</div>}
        </div>
      </div>
    </>
  );
}

function Success({
  event,
  attending,
  guestCount,
  custom,
}: {
  event: RsvpEvent;
  attending: boolean;
  guestCount: number;
  custom: boolean;
}) {
  const registry = <RegistryLinks links={event.registry_links} attending={attending} />;
  const response = attending
    ? `Joyfully Attending (${guestCount} guest${guestCount > 1 ? 's' : ''})`
    : 'Regretfully Declined';
  const message = attending
    ? "We're so excited to celebrate with you!"
    : "Thank you for letting us know. You'll be missed!";

  if (custom) {
    return (
      <div className="custom-invitation-container">
        <div className="custom-rsvp-form" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3rem', marginBottom: 16 }} aria-hidden="true">
            {attending ? '🎉' : '💌'}
          </div>
          <h2>Thank You!</h2>
          <p>
            {attending
              ? `We're so excited to celebrate with you! (${guestCount} guest${guestCount > 1 ? 's' : ''})`
              : "Thank you for letting us know. You'll be missed!"}
          </p>
          <div style={{ textAlign: 'left', marginTop: 16 }}>
            <p>
              <strong>Event:</strong> {event.title}
            </p>
            <p>
              <strong>Date:</strong> {formatDate(event.event_date)}
            </p>
            <p>
              <strong>Your Response:</strong> {attending ? 'Attending' : 'Not Attending'}
            </p>
          </div>
          {registry}
          {attending ? (
            <button
              type="button"
              className="btn btn-outline"
              style={{ marginTop: 16 }}
              onClick={() => downloadIcs(event)}
            >
              Add to Calendar
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="evite-card">
      <div className="evite-frame">
        <div className="evite-inner">
          <div className="evite-success">
            <div className="evite-success-icon" aria-hidden="true">
              ✓
            </div>
            <h2>Thank You!</h2>
            <p>{message}</p>
            <div className="evite-success-details">
              <p>
                <strong>Event:</strong> {event.title}
              </p>
              <p>
                <strong>Date:</strong> {formatDate(event.event_date)}
              </p>
              <p>
                <strong>Your Response:</strong> {response}
              </p>
            </div>
            {registry}
            {attending ? (
              <button
                type="button"
                className="evite-calendar-btn"
                onClick={() => downloadIcs(event)}
              >
                Add to Calendar
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <div className="evite-footer">
        <p>✿ Powered by Synathrozo ✿</p>
      </div>
    </div>
  );
}

function RegistryLinks({ links, attending }: { links: RegistryLink[] | null; attending: boolean }) {
  const safe = (links ?? [])
    .map((link) => ({ name: link.name, url: safeHttpUrl(link.url) }))
    .filter((link): link is { name: string; url: string } => Boolean(link.url));
  if (safe.length === 0) return null;
  return (
    <div className="registry-links-section">
      <p className="registry-intro">
        {attending
          ? 'The hosts have shared their gift registry:'
          : 'No worries! You can still send them some love:'}
      </p>
      <div className="registry-links-list">
        {safe.map((link) => (
          <a
            key={link.url}
            className="registry-link-btn"
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {link.name}
          </a>
        ))}
      </div>
    </div>
  );
}
