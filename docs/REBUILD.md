# Rebuild notes

Jadiel asked for a new front end and, after the first pass started, asked to leave Supabase for Firebase. The UI stack is still Vite, React 19, and TypeScript. Supabase was not a better fit once that decision was made: the app is a client talking to auth, a database, file upload, and one email endpoint, which Firebase covers with Auth, Firestore, Storage, and a Cloud Function.

## What changed for Firebase

The React pages, routes, mock API, and tests stayed. The Supabase client behind `src/lib/api` was replaced.

- `src/lib/firebase.ts` reads public `VITE_FIREBASE_*` variables. There is no fallback project and no private key.
- `VITE_USE_MOCK_API=true` is still the default for `npm run dev` and the unit tests.
- `VITE_USE_FIREBASE_EMULATOR=true` points Auth, Firestore, and Storage at the local emulators.
- Invitation documents use the token as the document id. Guest code reads that one document. It does not query the collection.
- Host list queries filter on `hostId`.
- Email is a POST to `sendInvitationEmail` with the host's ID token. The function source is in `functions/` and is not deployed.
- `firebase/firestore.rules` and `firebase/storage.rules` are drafts for Trey. They are not deployed and not treated as approved.
- `supabase/` is untouched, including the Edge Function.

`@supabase/supabase-js` is not a dependency of this branch. Pull request 1, which pinned that package on the old HTML pages, is superseded here. Pull request 2 hardens the Supabase function. It stays a separate review. The new function copies the useful checks (signed-in caller, owner, canonical `/rsvp.html?token=` link) and still needs its own review before deploy.

## Decisions

- One client bundle. No server rendering. GitHub Pages can host `dist/` after the source setting changes.
- App types keep the names the pages already use (`user_id`, `event_date`, `guest_count`). Firestore fields are camelCase. The mapping is in `src/lib/api/firestoreMap.ts`.
- The single-guest envelope still sends `isConfirmation: true`, because that is what the current manage page does. Bulk send does not. That split looks accidental and is called out rather than silently changed.
- A second script at the bottom of the old `rsvp.html` referenced undefined Supabase globals and is not ported. The real RSVP behavior is the first script.
- Primary buttons use near-black text on amber so the accent meets contrast on the dark background.

## Parity checklist

| Behavior                                                                         | Status                                                                           |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Landing, login, signup, redirect if already signed in                            | In the app, covered by mock tests and screenshots                                |
| Signup stores the full name                                                      | Mock and Firebase Auth `displayName` plus a `profiles` doc                       |
| Password at least 6 characters, email shape, matching confirmation               | Ported                                                                           |
| Dashboard list, relative time, past events                                       | Ported, including the old `Math.ceil` day labels                                 |
| Create event with 4 templates or a custom image                                  | Ported                                                                           |
| Registry links and special message                                               | Ported                                                                           |
| `toLocalISOString` offset on the host's clock                                    | Ported and tested                                                                |
| Edit and delete event, delete asks first                                         | Ported                                                                           |
| Guest add, duplicates skipped, bulk paste                                        | Ported                                                                           |
| Stats: attending, declined, pending (includes opened), guest count               | Ported                                                                           |
| Copy walk-in link, copy guest link, regenerate link                              | Links stay `/rsvp.html?token=` and `?event=`                                     |
| Single and bulk email, 200ms gap, per-recipient errors                           | Client ported. Real send needs the function and Resend, which are not deployed   |
| RSVP skins: shabby-chic, modern-dark, garden-party, classic-formal, custom image | Ported                                                                           |
| Already responded, change response, success, calendar file, registry links       | Ported                                                                           |
| Phone mask and 10–15 digit check, guest count 1–20 or 0 when declining           | Tested                                                                           |
| One walk-in submit per event per hour in localStorage                            | Tested                                                                           |
| Loading, empty, not found, unreachable, validation                               | Tested. Unreachable copy is "Can't reach the service right now — try again soon" |
| Old `.html` URLs                                                                 | Router redirects plus postbuild copies                                           |
| Favicon, theme color, per-route titles, landing social tags                      | Added                                                                            |

## Not verified

The Supabase project was not called. No Firebase project was created. These are unverified until Jadiel has a project:

- Real email/password login and email-verification settings
- Firestore rules as actually published (the file in git is a draft)
- Storage upload and download URLs
- The email function against Resend
- That exported Supabase columns match this map, especially `custom_image_url`, `registry_links`, and `special_message`
- Walk-in reads against live rules
- GitHub Pages after the source is switched to Actions

The emulator path is documented. It was not started here, because that needs the Firebase CLI, Java, and a local project choice this branch is not allowed to create. Tests use the mock instead.

## Screenshots

`docs/screenshots/` is generated from mock mode with Playwright. It includes desktop and mobile landing, login, dashboard, create, detail, manage, and the RSVP skins, plus loading, empty, not-found, and unreachable states.
