import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HostLayout } from '../components/HostLayout';
import { ImageUploader } from '../components/ImageUploader';
import { RegistryEditor, type RegistryRow } from '../components/RegistryEditor';
import { TemplatePicker } from '../components/TemplatePicker';
import { ButtonSpinner, FormMessage, useDocumentTitle } from '../components/ui';
import { useApi } from '../lib/api/context';
import { displayMessage, networkMessage } from '../lib/result';
import { DEFAULT_TEMPLATE_ID } from '../lib/templates';
import { parseRegistryLinks } from '../lib/validation';

export function CreateEventPage() {
  const api = useApi();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [location, setLocation] = useState('');
  const [invitationType, setInvitationType] = useState<'template' | 'custom'>('template');
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE_ID);
  const [file, setFile] = useState<File | null>(null);
  const [specialMessage, setSpecialMessage] = useState('');
  const [registry, setRegistry] = useState<RegistryRow[]>([]);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useDocumentTitle('Synathrozo - Create Event');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    if (!title.trim()) {
      setMessage({ type: 'error', text: 'Please enter an event title' });
      return;
    }
    if (!eventDate) {
      setMessage({ type: 'error', text: 'Please select a date and time' });
      return;
    }
    if (invitationType === 'custom' && !file) {
      setMessage({ type: 'error', text: 'Please upload a custom invitation image' });
      return;
    }
    const links = parseRegistryLinks(registry);
    if (!links.ok) {
      setMessage({ type: 'error', text: links.message });
      return;
    }

    setBusy(true);
    let customImageUrl: string | null = null;
    if (invitationType === 'custom' && file) {
      const uploaded = await api.storage.uploadInvitationImage(file);
      if (!uploaded.ok) {
        setBusy(false);
        setMessage({
          type: 'error',
          text:
            uploaded.error.kind === 'network'
              ? networkMessage()
              : displayMessage(uploaded.error.message, 'Failed to upload image'),
        });
        return;
      }
      customImageUrl = uploaded.data.url;
    }

    const result = await api.events.create({
      title: title.trim(),
      description: description.trim() || null,
      event_date: eventDate,
      location: location.trim() || null,
      template: invitationType === 'custom' ? 'custom' : template,
      custom_image_url: customImageUrl,
      registry_links: links.links.length > 0 ? links.links : null,
      special_message: specialMessage.trim() || null,
    });

    if (!result.ok) {
      setBusy(false);
      setMessage({
        type: 'error',
        text:
          result.error.kind === 'network'
            ? networkMessage()
            : displayMessage(result.error.message, 'Failed to create event'),
      });
      return;
    }

    setMessage({ type: 'success', text: 'Event created successfully! Redirecting...' });
    window.setTimeout(() => navigate(`/events/${result.data.id}`), 600);
  }

  return (
    <HostLayout>
      <div className="container container-sm">
        <div className="page-header">
          <div>
            <h1>Create New Event</h1>
            <p>Fill in the details below to create your event</p>
          </div>
        </div>
        <div className="card">
          <form className="form" onSubmit={(event) => void onSubmit(event)} noValidate>
            {message ? <FormMessage type={message.type}>{message.text}</FormMessage> : null}
            <div className="form-group">
              <label htmlFor="title">
                Event Title <span className="required">*</span>
              </label>
              <input
                id="title"
                required
                maxLength={100}
                placeholder="Enter event title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                rows={4}
                maxLength={1000}
                placeholder="Describe your event (optional)"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
              <span className="char-count">{description.length}/1000</span>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="event-date">
                  Date & Time <span className="required">*</span>
                </label>
                <input
                  id="event-date"
                  type="datetime-local"
                  required
                  value={eventDate}
                  onChange={(event) => setEventDate(event.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="location">Location</label>
                <input
                  id="location"
                  maxLength={200}
                  placeholder="Enter location (optional)"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label id="invitation-style-label">Invitation Style</label>
              <p className="form-hint" style={{ marginBottom: 12 }}>
                Choose a preset template or upload your own design
              </p>
              <div
                className="invitation-type-toggle"
                role="group"
                aria-labelledby="invitation-style-label"
              >
                <button
                  type="button"
                  className={`toggle-btn${invitationType === 'template' ? ' active' : ''}`}
                  aria-pressed={invitationType === 'template'}
                  onClick={() => setInvitationType('template')}
                >
                  Use Template
                </button>
                <button
                  type="button"
                  className={`toggle-btn${invitationType === 'custom' ? ' active' : ''}`}
                  aria-pressed={invitationType === 'custom'}
                  onClick={() => setInvitationType('custom')}
                >
                  Upload Custom Image
                </button>
              </div>
              {invitationType === 'template' ? (
                <TemplatePicker value={template} onChange={setTemplate} />
              ) : (
                <>
                  <ImageUploader
                    file={file}
                    onFile={setFile}
                    onError={(text) => setMessage({ type: 'error', text })}
                  />
                  <p className="form-hint" style={{ marginTop: 8 }}>
                    Your custom image will be displayed as the invitation. The RSVP form will appear
                    below it.
                  </p>
                </>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="special-message">Special Activities & Schedule (optional)</label>
              <p className="form-hint" style={{ marginBottom: 8 }}>
                Let guests know about special activities, games, or the event schedule. This will be
                highlighted in confirmation emails.
              </p>
              <textarea
                id="special-message"
                rows={4}
                maxLength={1000}
                placeholder={
                  'Example:\nDiaper Raffle\nGift Opening at 3:00 PM\nCake Cutting at 4:00 PM'
                }
                value={specialMessage}
                onChange={(event) => setSpecialMessage(event.target.value)}
              />
              <span className="char-count">{specialMessage.length}/1000</span>
            </div>

            <RegistryEditor rows={registry} onChange={setRegistry} />

            <div className="form-actions">
              <Link to="/dashboard" className="btn btn-outline">
                Cancel
              </Link>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? <ButtonSpinner /> : null}
                {busy ? 'Creating...' : 'Create Event'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </HostLayout>
  );
}
