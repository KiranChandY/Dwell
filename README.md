# Dwell

Small, invite-only rooms to pray for each other, read the Bible verse by verse and talk by voice, as your own character.
Dwell grew out of the rooms in [Bible Atlas](https://bible-atlas-murex.vercel.app) and now stands on its own: its own
site, database and accounts.

## What's inside

- **Rooms**: prayer, Bible study or quiet time, in a courtyard chapel, a prayer garden or a living room. Join with an 8-character code or link.
- **Characters**: twenty-five people who stand, walk, sit down, hold a Bible to read, fold their hands to pray, and wave, worship or clap.
- **Prayer wall**: share a request (with or without your name) and see when someone has prayed. Requests disappear after 30 days.
- **Read together**: the host steps through a passage (WEB or KJV) and it changes on every screen. "See it on the map" opens it in Bible Atlas.
- **Voice**: the room's voice (up to 8 people), or walk up to someone and ask to talk nearby.
- **Safety**: invite-only, no private messages, no email addresses, links, phone numbers or money requests; hosts can mute, remove, lock and end; anyone can report or block.
- **Notifications**: when a room is about to start, or the host starts it.

## Built with

Next.js 15, React 19, Supabase (Postgres with row-level security, Realtime, Vault, pg_cron), WebRTC, web push.
The rooms are pictures (`public/rooms`), each with a plan of where people can walk and sit and what stands in front of them (`lib/rooms`), drawn by `lib/roomworld.ts`. The twenty-five characters are pictures (`public/people`), animated by `lib/avatar.ts`.

## Set up

1. **Database**: create a Supabase project and run `supabase/migrations/20261227000000_dwell.sql` (SQL editor or `supabase db push`).
2. **Sign-in**: in Authentication, turn on Email (6-digit code). To send the code from Dwell, add a Send Email hook
   pointing to `https://<your-domain>/api/auth/email-hook` and set `SEND_EMAIL_HOOK_SECRET`, `RESEND_API_KEY` and `EMAIL_FROM`.
   To let people in as guests, turn on "Allow anonymous sign-ins". Optional: Google sign-in (set `NEXT_PUBLIC_AUTH_GOOGLE=1`).
3. **Site**: deploy to Vercel with these environment variables:

   | Name | What |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the Supabase project |
   | `NEXT_PUBLIC_SITE_URL`, `SITE_URL` | the site's own address |
   | `RESEND_API_KEY`, `EMAIL_FROM`, `SEND_EMAIL_HOOK_SECRET` | sign-in emails |
   | `CF_TURN_KEY_ID`, `CF_TURN_KEY_API_TOKEN` | optional: a voice relay for strict networks |

4. **Notifications**: once the site is live, tell the database where to send them:
   `select vault.create_secret('https://<your-domain>/api/push', 'dw_push_url', 'Where notifications are sent from');`
   The push route makes its own keys on first run.

## Develop

```
npm install
npm run dev
```
