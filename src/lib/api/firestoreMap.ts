import type { DocumentData } from 'firebase/firestore';
import type { EventRecord, Invitation, InvitationStatus, PublicEvent, RegistryLink } from './types';

export interface EventDoc {
  hostId: string;
  title: string;
  description: string | null;
  eventDate: string;
  location: string | null;
  template: string;
  customImageUrl: string | null;
  registryLinks: RegistryLink[] | null;
  specialMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InvitationDoc {
  token: string;
  eventId: string;
  hostId: string;
  email: string | null;
  phone: string | null;
  name: string | null;
  status: InvitationStatus;
  guestCount: number;
  message: string | null;
  sentAt: string | null;
  openedAt: string | null;
  respondedAt: string | null;
  createdAt: string;
}

const STATUSES: InvitationStatus[] = ['pending', 'opened', 'accepted', 'declined'];

function asStatus(value: unknown): InvitationStatus {
  return typeof value === 'string' && STATUSES.includes(value as InvitationStatus)
    ? (value as InvitationStatus)
    : 'pending';
}

function asLinks(value: unknown): RegistryLink[] | null {
  if (!Array.isArray(value)) return null;
  const links = value.filter(
    (item): item is RegistryLink =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as RegistryLink).name === 'string' &&
      typeof (item as RegistryLink).url === 'string',
  );
  return links.length > 0 ? links : null;
}

export function eventToDoc(
  input: {
    hostId: string;
    title: string;
    description: string | null;
    eventDate: string;
    location: string | null;
    template: string;
    customImageUrl?: string | null;
    registryLinks?: RegistryLink[] | null;
    specialMessage?: string | null;
  },
  now: string,
): EventDoc {
  return {
    hostId: input.hostId,
    title: input.title,
    description: input.description,
    eventDate: input.eventDate,
    location: input.location,
    template: input.template || 'shabby-chic',
    customImageUrl: input.customImageUrl ?? null,
    registryLinks: input.registryLinks ?? null,
    specialMessage: input.specialMessage ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

export function eventFromDoc(id: string, data: DocumentData): EventRecord {
  return {
    id,
    user_id: String(data.hostId ?? ''),
    title: String(data.title ?? ''),
    description: (data.description as string | null) ?? null,
    event_date: String(data.eventDate ?? ''),
    location: (data.location as string | null) ?? null,
    template: String(data.template ?? 'shabby-chic'),
    custom_image_url: (data.customImageUrl as string | null) ?? null,
    registry_links: asLinks(data.registryLinks),
    special_message: (data.specialMessage as string | null) ?? null,
    created_at: String(data.createdAt ?? ''),
    updated_at: String(data.updatedAt ?? ''),
  };
}

export function publicEventFromDoc(id: string, data: DocumentData): PublicEvent {
  const event = eventFromDoc(id, data);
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

export function invitationFromDoc(id: string, data: DocumentData): Invitation {
  const token = String(data.token ?? id);
  return {
    id,
    event_id: String(data.eventId ?? ''),
    email: (data.email as string | null) ?? null,
    phone: (data.phone as string | null) ?? null,
    name: (data.name as string | null) ?? null,
    token,
    status: asStatus(data.status),
    guest_count: typeof data.guestCount === 'number' ? data.guestCount : 1,
    message: (data.message as string | null) ?? null,
    sent_at: (data.sentAt as string | null) ?? null,
    opened_at: (data.openedAt as string | null) ?? null,
    responded_at: (data.respondedAt as string | null) ?? null,
    created_at: String(data.createdAt ?? ''),
  };
}

export function newInvitationDoc(input: {
  token: string;
  eventId: string;
  hostId: string;
  email: string | null;
  status?: InvitationStatus;
  name?: string | null;
  phone?: string | null;
  guestCount?: number;
  message?: string | null;
  respondedAt?: string | null;
  createdAt?: string;
}): InvitationDoc {
  return {
    token: input.token,
    eventId: input.eventId,
    hostId: input.hostId,
    email: input.email,
    phone: input.phone ?? null,
    name: input.name ?? null,
    status: input.status ?? 'pending',
    guestCount: input.guestCount ?? 1,
    message: input.message ?? null,
    sentAt: null,
    openedAt: null,
    respondedAt: input.respondedAt ?? null,
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
}
