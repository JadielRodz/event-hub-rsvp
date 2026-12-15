import type { RegistryLink } from './api/types';

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPassword(password: string): boolean {
  return password.length >= 6;
}

export function parseGuestEmails(text: string): string[] {
  const seen = new Set<string>();
  const emails: string[] = [];
  for (const part of text.split(/[\n,;]+/)) {
    const email = part.trim().toLowerCase();
    if (!email || !isValidEmail(email) || seen.has(email)) continue;
    seen.add(email);
    emails.push(email);
  }
  return emails;
}

const REGISTRY_URL = /^https?:\/\/.+/i;
export const REGISTRY_URL_ERROR =
  'Registry links must have both a name and a valid URL starting with https://';

export function parseRegistryLinks(
  rows: { name: string; url: string }[],
): { ok: true; links: RegistryLink[] } | { ok: false; message: string } {
  const links: RegistryLink[] = [];
  for (const row of rows) {
    const name = row.name.trim();
    const url = row.url.trim();
    if (!name && !url) continue;
    if (name && url && REGISTRY_URL.test(url)) {
      links.push({ name, url });
      continue;
    }
    return { ok: false, message: REGISTRY_URL_ERROR };
  }
  return { ok: true, links };
}

export function safeHttpUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : null;
}

/** Absolute http(s) URLs, or a same-site path. Blocks javascript: and protocol-relative URLs. */
export function safeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  return null;
}

export function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return '/dashboard';
  }
  return raw;
}

export function truncate(text: string, maxLength = 100): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
}
