# Supabase to Firebase migration

This is a plan for Jadiel to run after the paused Supabase project can be opened again. This branch does not export data, create a Firebase project, or deploy anything.

The live project ref is `dhzabegjcdzxgtguisuc`. Public DNS for that host was not resolving when this rebuild started. Only Jadiel can resume or restore it.

## 1. Export from Supabase

Do this in the Supabase dashboard or with the CLI after the project is active. Do not run it from this pull request.

- **Auth users:** Dashboard → Authentication → Users → export, or `supabase auth` admin export if a backup exists. Password hashes from GoTrue do not import into Firebase as usable passwords. Hosts will need a password reset, or Jadiel imports users with Firebase Auth's import tool only if a compatible hash export exists. Expect a reset email for each host.
- **profiles:** `select id, email, full_name, created_at from profiles`. The id matches `auth.users.id`.
- **events:** `select * from events`. Columns used by the app include `id`, `user_id`, `title`, `description`, `event_date`, `location`, `template`, `custom_image_url`, `registry_links`, `special_message`, `created_at`, `updated_at`. The last three columns are not in the old README SQL. Confirm they exist before exporting.
- **invitations:** `select * from invitations`. Keep `id`, `event_id`, `email`, `phone`, `name`, `token`, `status`, `guest_count`, `message`, `sent_at`, `opened_at`, `responded_at`, `created_at`.
- **Images:** download the `invitation-images` bucket. Paths look like `<user id>/<timestamp>.<ext>`.
- **Edge Function secrets:** `RESEND_API_KEY` and `FROM_EMAIL` live in Supabase secrets. Copy them into Firebase function secrets later. Do not put them in git.

Take the export before deleting the Supabase project. If the project was already deleted, this data is gone unless a backup exists.

## 2. Firestore collections

Use string timestamps so the values survive the export without a timezone conversion surprise. `eventDate` stays the offset ISO string the host picked.

### `profiles/{uid}`

| Firestore   | Supabase                     |
| ----------- | ---------------------------- |
| document id | `profiles.id` / auth user id |
| `email`     | `email`                      |
| `fullName`  | `full_name`                  |
| `createdAt` | `created_at`                 |

### `events/{eventId}`

| Firestore                                      | Supabase                             |
| ---------------------------------------------- | ------------------------------------ |
| document id                                    | `events.id`                          |
| `hostId`                                       | `user_id`                            |
| `title`, `description`, `location`, `template` | same names                           |
| `eventDate`                                    | `event_date`                         |
| `customImageUrl`                               | `custom_image_url`                   |
| `registryLinks`                                | `registry_links` (`[{ name, url }]`) |
| `specialMessage`                               | `special_message`                    |
| `createdAt`, `updatedAt`                       | `created_at`, `updated_at`           |

### `invitations/{token}`

The document id **is the guest token**, not `invitations.id`. That is what lets a guest read one invitation without listing the collection.

| Firestore                                        | Supabase                                             |
| ------------------------------------------------ | ---------------------------------------------------- |
| document id and `token`                          | `token`                                              |
| `eventId`                                        | `event_id`                                           |
| `hostId`                                         | `events.user_id` for that `event_id` (denormalized)  |
| `email`, `phone`, `name`, `status`, `message`    | same                                                 |
| `guestCount`                                     | `guest_count`                                        |
| `sentAt`, `openedAt`, `respondedAt`, `createdAt` | `sent_at`, `opened_at`, `responded_at`, `created_at` |

The old numeric-looking row `id` can be dropped. Host screens in this app address an invitation by its token. Links that already went out use the token, so those keep working. Regenerate-link creates a new document id and deletes the old one.

Composite indexes are in `firebase/firestore.indexes.json`:

- `events`: `hostId` + `eventDate`
- `invitations`: `hostId` + `eventId` + `createdAt` desc

## 3. Firebase project setup

Jadiel creates the project in the Firebase console. This repository has no `.firebaserc`, so a deploy cannot target a project until someone runs `firebase use` on their own machine.

1. Create a Firebase project and a web app.
2. Enable Authentication → Email/Password.
3. Create a Firestore database.
4. Create a Storage bucket.
5. Put the public web config in `.env.local` or in GitHub Actions variables. It is public, like the old anon key. It is not a service account.
6. Publish rules only after Trey reviews `firebase/firestore.rules` and `firebase/storage.rules`. The copies in git are drafts.
7. Deploy indexes.
8. Upload exported images to `invitation-images/<uid>/<filename>` and rewrite `customImageUrl` to the new download URL.
9. Import profiles, events, then invitations.
10. Set function secrets `RESEND_API_KEY` and `FROM_EMAIL`.
11. Deploy `sendInvitationEmail` from `functions/` when Trey has reviewed it. The source is in the branch and typechecks. It has not been deployed.
12. Point the web app at the project with `VITE_USE_MOCK_API=false`.

Auth users will not keep their Supabase passwords. Send password resets after the accounts exist.

## 4. Email

`functions/src/index.ts` is the replacement for `supabase/functions/send-invitation-email`.

- The host sends a Firebase ID token as `Authorization: Bearer`.
- The function checks the token, loads the invitation by token, and checks `hostId`.
- It only accepts `https://synathrozo.com/rsvp.html?token=<uuid>` or the `www` host.
- It sends through Resend using secrets that are not in git.
- CORS allows `https://synathrozo.com` and `https://www.synathrozo.com`. Localhost is allowed only when `FUNCTIONS_EMULATOR=true`.

Do not deploy it until the project, secrets, and review exist.

## 5. Rules that still need review

The drafts try to do four things:

- A host can list and edit only their events and invitations.
- Anyone can `get` one event by id, because walk-in links (`?event=`) need that. They cannot list events.
- Anyone can `get` one invitation whose document id they already know. They cannot list invitations, so they cannot read other guests' email or phone.
- A guest update cannot change `hostId`, `eventId`, or `token`.

Trey should tighten status transitions, decide whether event `get` should hide `specialMessage`, and decide whether Storage reads should stay public. Public image read matches today's public bucket. It is not an approval.

## 6. What not to recreate

The old README created invitation policies with `USING (true)` for select, update, and insert. Those policies expose every guest and allow edits without a token. Do not copy them into Firestore. The tracked files under `supabase/.temp` (project ref, pooler URL, version files) should be removed in a later commit once Jadiel and Trey agree. This migration does not delete them.
