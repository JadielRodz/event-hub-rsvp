export type InvitationStatus = 'pending' | 'opened' | 'accepted' | 'declined';

export interface RegistryLink {
  name: string;
  url: string;
}

export interface EventRecord {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  event_date: string;
  location: string | null;
  template: string;
  custom_image_url: string | null;
  registry_links: RegistryLink[] | null;
  special_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface Invitation {
  id: string;
  event_id: string;
  email: string | null;
  phone: string | null;
  name: string | null;
  token: string;
  status: InvitationStatus;
  guest_count: number;
  message: string | null;
  sent_at: string | null;
  opened_at: string | null;
  responded_at: string | null;
  created_at: string;
}

export interface PublicEvent {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  location: string | null;
  template: string | null;
  custom_image_url: string | null;
  registry_links: RegistryLink[] | null;
}

export interface InvitationWithEvent extends Invitation {
  events: PublicEvent | null;
}

export interface InvitationStats {
  total: number;
  pending: number;
  opened: number;
  accepted: number;
  declined: number;
  totalGuests: number;
}

export interface SessionUser {
  id: string;
  email: string;
  full_name: string | null;
}

export interface AuthSession {
  accessToken: string;
  user: SessionUser;
}

export interface SignUpResult {
  user: SessionUser | null;
  session: AuthSession | null;
}

export interface EventInput {
  title: string;
  description: string | null;
  event_date: string;
  location: string | null;
  template?: string;
  custom_image_url?: string | null;
  registry_links?: RegistryLink[] | null;
  special_message?: string | null;
}

export interface EventUpdate {
  title: string;
  description: string | null;
  event_date: string;
  location: string | null;
  template?: string;
  special_message?: string | null;
  registry_links?: RegistryLink[] | null;
}

export interface RsvpResponseInput {
  name: string;
  phone: string;
  email: string | null;
  attending: boolean;
  guest_count: number;
  message: string | null;
}

export interface EmailPayloadOptions {
  isConfirmation?: boolean;
}

export interface BulkEmailProgress {
  current: number;
  total: number;
  success: number;
  failed: number;
}

export interface BulkEmailResult {
  success: number;
  failed: number;
  errors: { email: string; error: string }[];
}

export interface StatusDisplay {
  label: string;
  className: string;
}
