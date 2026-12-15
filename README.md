# Synathrozo

Synathrozo is a host-and-guest invitation app. Hosts create an event, pick a template or upload an image, add guests, and send email. Guests RSVP from a link. They do not need an account.

This branch rebuilds the front end with Vite, React 19, and TypeScript. The backend in this rebuild is **Firebase** (Auth, Firestore, and Storage), not Supabase. Local development and the tests use an in-memory mock. No Firebase project is created or contacted from this branch.

## Do not merge this yet

GitHub Pages for this repo publishes the **main branch source**. Merging would publish the source tree, not `dist/`.

Cutover order:

1. Jadiel approves this pull request.
2. Switch Settings → Pages → Source to **GitHub Actions**.
3. Set the public `VITE_FIREBASE_*` repository variables. Do not commit them.
4. Merge.
5. Run the manual **Deploy GitHub Pages** workflow. It refuses to run until those variables exist, and it does not run on push or pull request.
6. Smoke-test `https://synathrozo.com/rsvp.html?token=<uuid>`.

Rollback tag, for Jadiel to create: `legacy-static-1491cc3b`.

CI builds and tests. It does not deploy.

## Stack

- Vite, React 19, TypeScript, React Router, TanStack Query
- Plain CSS ported from the current zinc and amber UI (`#09090b`, accent `#f59e0b`)
- Firebase Auth, Cloud Firestore, and Cloud Storage for a real project
- In-memory mock when `VITE_USE_MOCK_API=true`
- A Cloud Function source file for invitation email (`functions/`). It is not deployed.

The old static site is in `legacy/` so it can be checked out again. `supabase/` is unchanged and is the current live backend until Jadiel migrates. See [docs/MIGRATION.md](docs/MIGRATION.md).

## Local development

Mock mode is the default. It does not call Firebase or Supabase.

```bash
npm install
npm run dev
```

Open http://localhost:5173.

Mock host:

- email: `host@synathrozo.test`
- password: `password123`

The mock starts with sample events and guest links. Tokens are listed in `src/lib/api/mock.ts`.

To use the Firebase emulators instead (still no cloud project):

```bash
# requires the Firebase CLI and Java, installed by Jadiel locally
firebase emulators:start
VITE_USE_MOCK_API=false VITE_USE_FIREBASE_EMULATOR=true npm run dev
```

The emulator project id defaults to `demo-synathrozo`.

To point at a real Firebase project later, copy `.env.example` to `.env.local`, set the public web config, and set `VITE_USE_MOCK_API=false`. Do not put a service account or the Resend API key in the web app.

## Environment variables

| Variable                            | Purpose                                                     |
| ----------------------------------- | ----------------------------------------------------------- |
| `VITE_USE_MOCK_API`                 | `true` uses the in-memory API                               |
| `VITE_USE_FIREBASE_EMULATOR`        | Connect Auth, Firestore, and Storage to localhost emulators |
| `VITE_FIREBASE_API_KEY`             | Public web API key                                          |
| `VITE_FIREBASE_AUTH_DOMAIN`         | Auth domain                                                 |
| `VITE_FIREBASE_PROJECT_ID`          | Project id                                                  |
| `VITE_FIREBASE_STORAGE_BUCKET`      | Storage bucket                                              |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Sender id from the web config                               |
| `VITE_FIREBASE_APP_ID`              | Web app id                                                  |
| `VITE_EMAIL_FUNCTION_URL`           | Optional override for the email function                    |

## Project structure

```
src/                 React app
src/lib/api/         Auth, events, invitations, guest RSVPs, storage, email
src/lib/firebase.ts  Firebase init. Used only when mock mode is off
firebase/            Draft Firestore and Storage rules. Not approved. Not deployed
functions/           sendInvitationEmail source. Not deployed
legacy/              Previous static site
supabase/            Current Supabase function. Untouched
public/CNAME         synathrozo.com
```

## Routes

| Route                     | Page             |
| ------------------------- | ---------------- |
| `/`                       | Landing          |
| `/login`, `/signup`       | Host auth        |
| `/dashboard`              | Event list       |
| `/events/new`             | Create event     |
| `/events/:id`             | Event detail     |
| `/events/:id/invitations` | Guests and email |
| `/rsvp.html`, `/rsvp`     | Public RSVP      |
| anything else             | 404              |

Legacy URLs keep working, including the query string. A postbuild script copies `dist/index.html` onto the old `.html` paths and `404.html`, so GitHub Pages returns 200 for links that already went out.

| Old URL                           | New route                 |
| --------------------------------- | ------------------------- |
| `/index.html`                     | `/login`                  |
| `/signup.html`                    | `/signup`                 |
| `/landing.html`                   | `/`                       |
| `/dashboard.html`                 | `/dashboard`              |
| `/create-event.html`              | `/events/new`             |
| `/event-detail.html?id=`          | `/events/:id`             |
| `/manage-invitations.html?id=`    | `/events/:id/invitations` |
| `/rsvp.html?token=` and `?event=` | same page                 |

Guest links stay `https://synathrozo.com/rsvp.html?token=<uuid>`. Walk-in links stay `/rsvp.html?event=<eventId>`.

## Scripts

```bash
npm run dev
npm run build
npm run preview
npm run typecheck
npm run lint
npm test
npm run test:e2e
```

`npm run build` writes static files to `dist/` and does not deploy.

## Security

The draft rules are in `firebase/firestore.rules` and `firebase/storage.rules`. They are **not approved** and have not been deployed. Trey needs to review them.

Guest reads use the invitation document id, which is the token. The rules allow `get` of that one document and do not allow a guest to `list` invitations. A guest who has a token cannot read other guests' email or phone through a collection query.

The old Supabase README policies used `USING (true)` on invitation select, update, and insert. That would let anyone read or edit every guest row. Do not recreate those policies. The migration notes describe the replacement.

`supabase/.temp` is still tracked from the current repo. It is now gitignored for new files. Jadiel and Trey should decide whether to remove the tracked copies. This pull request does not delete them.

The Firebase web config is public by design, the same way the Supabase anon key was. It is not a secret. Service account JSON and `RESEND_API_KEY` are secrets and are not in this repo.

## What this branch does not do

- It does not resume, query, or change the paused Supabase project `dhzabegjcdzxgtguisuc`.
- It does not create or change a Firebase project.
- It does not deploy functions, rules, or the website.
- It does not merge pull requests 1 or 2.
- It does not change DNS, the CNAME value, Pages settings, or repository secrets.

Details and the parity checklist are in [docs/REBUILD.md](docs/REBUILD.md). The export and Firebase setup steps are in [docs/MIGRATION.md](docs/MIGRATION.md).
