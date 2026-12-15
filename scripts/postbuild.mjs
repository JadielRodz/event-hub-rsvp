import { copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const index = join(dist, 'index.html');

if (!existsSync(index)) {
  console.error('postbuild: dist/index.html is missing. Run vite build first.');
  process.exit(1);
}

// GitHub Pages serves these paths as real files (HTTP 200) and falls back to 404.html.
// /index.html is already the SPA shell, so a copy is not required for that path.
const targets = [
  '404.html',
  'signup.html',
  'landing.html',
  'dashboard.html',
  'create-event.html',
  'event-detail.html',
  'manage-invitations.html',
  'rsvp.html',
];

for (const name of targets) {
  copyFileSync(index, join(dist, name));
}

console.log(`postbuild: copied index.html to ${targets.join(', ')}`);
