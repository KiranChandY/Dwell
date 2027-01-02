# Dwell

Communities and live rooms to pray for each other, read the Bible verse by verse and talk by voice.
Dwell grew out of the rooms in [Bible Atlas](https://bible-atlas-murex.vercel.app) and now stands on its own: its own
site, database and accounts.

## What's inside

- **Communities**: a church, a small group or a family. A community lasts: it holds its people, its prayer requests and its live rooms. People are invited once, by link (or it is open to anyone, on Discover), and can then walk into every room opened in it. Its members get a notification when a room opens, at most once in 30 minutes. The leader can remove people, lock it, end its rooms or close it. In the database a community is a room with `is_group`, so the same rules protect both.
- **Quick rooms**: every new room is for a community, for people you invite, or for anyone on Dwell. It closes by itself 15 minutes after the last person has left, and if the host leaves, someone still there takes over. Prayer requests made in a community's room are kept by the community. Rooms made before communities stay as they were; their host can turn one into a community.
- **Rooms**: live audio rooms for prayer, Bible study or quiet time. The host and the people the host brings up speak; everyone else listens and can ask to speak. Put a room away and keep listening while you look around the app. Share a room through other apps, by copying its link, or by inviting friends already on Dwell; the link carries the key, so nobody types a code.
- **Discover**: communities and rooms that are open to anyone on Dwell. People find them by kind or by searching, and see who hosts, how many are there now and what it's about before joining. A room can't be switched from private to public. Locked, ended, full, long-quiet and repeatedly reported rooms are left out, and sharing only a public room doesn't let people nudge each other.
- **Today**: the rooms with people in them, each with its name and faces: those in your communities and your own, then public ones. Only members can see who is in a room; from outside, a public room shows its host and a count. A private room keeps no history of when people were there.
- **Nudges**: tap a friend and send their character a nudge: thinking of you, let's pray, read with me (a chapter), or got 5 minutes (opens a quick room for the two). Yours leans in on their Today page, and they can answer or nudge back. One nudge per friend every 3 hours, no free text, and anyone can turn off a person's nudges without that person being told.
- **On your own**: a short psalm and a prayer for each day. It keeps your streak going, and no one else can see it. "Your prayers today" on Today holds it with the requests you prayed for, and each can be opened again.
- **Reports**: the people who look after Dwell get a notification for each report and read it under You → Reports, then mark it as nothing wrong, remove what was written, remove the person from the room, end the room, or suspend the person. A report keeps its own copy of the words. To choose who can see it, add their user ID to `dw_keepers` in the database.
- **Fun, behind one button** (🎉): in a room, reactions and Amen together; on Today and People, nudges, flames, reading and verse cards.
- **Who can do what** (`components/Rights.tsx`, `dw_set_rights`): a host chooses who uses the fun, who writes in the chat and whether listeners may ask to speak; a community's leader chooses who starts rooms and can turn fun off in all of them. Chat and rooms are checked by the database; reactions, Amen and raised hands by every phone.
- **Characters**: twenty-five drawn people to choose from as your picture.
- **Prayer wall**: share a request (with or without your name) and see when someone has prayed. Requests disappear after 30 days.
- **Bible**: every book, in the World English Bible and the King James Version (both come with the app) and about 1,500 more translations in over 1,100 languages. Those come from the [Free Use Bible API](https://bible.helloao.org) through `/scripture` on our own address (`next.config.mjs`, `lib/passage.ts`). Translations without a stated licence are left out, and each chapter names its translation and links to its licence.
- **Read together**: the host shows everyone a verse and moves it on. Each person reads it in their own language, can read ahead on their own, and can go back to where the host is. "See it on the map" opens it in Bible Atlas.
- **Ask about a verse** (off until it is switched on, because each answer costs money): an AI answers questions about a verse. Questions and answers are not kept, only how many were asked: 15 a day for each person and 200 a day for everyone (`dw_ask_take`).
- **Amen together**: someone who can speak starts it, everyone in the room holds a button, their characters light up, and it is said on every phone at once (`lib/amen.ts`). Anyone can say "Not now", and nobody who is elsewhere holds the room up. It travels on the live channel and nothing is saved.
- **Characters** (`lib/avatar.ts`, `components/AvatarMaker.tsx`): 25 characters in 10 colours. In a community, whoever joined later and looks the same as someone is offered a free colour.
- **Bible as reels** (`components/Bible.tsx`): a switch at the top of the Bible tab shows a verse to a screen, and swiping goes on through every chapter and book. The device remembers the view and the verse.
- **With friends** (`components/Together.tsx`, `lib/together.ts`): a shared flame that grows on days two friends both pray; reading a book together, moving along a path chapter by chapter; and verse cards held by your character. Both people agree before a flame shows either of them whether the other prayed.
- **Community garden** (`components/Garden.tsx`): each prayer for a request in a community grows a plant, starting afresh each Monday.
- **Voice**: up to 8 speakers and about 20 people live at once, sent directly between phones. Nothing is recorded. The host can turn microphones off, move someone back to listening, or mute them.
- **Safety**: private by default, no private messages, no email addresses, links, phone numbers or money requests; hosts can mute, remove, lock and end; anyone can report or block.
- **Notifications**: when the host says a room is starting.

## Built with

Next.js 15, React 19, Supabase (Postgres with row-level security, Realtime, Vault, pg_cron), WebRTC, web push.
Who may speak is kept in the database (`dw_set_speaker`) and followed by every phone (`lib/voice.ts`). The characters are pictures in `public/people`.

## Set up

1. **Database**: create a Supabase project and run the files in `supabase/migrations` in order (SQL editor or `supabase db push`).
2. **Sign-in**: in Authentication, turn on Email (6-digit code). To send the code from Dwell, add a Send Email hook
   pointing to `https://<your-domain>/api/auth/email-hook` and set `SEND_EMAIL_HOOK_SECRET`, `RESEND_API_KEY` and `EMAIL_FROM`.
   To let people in as guests, turn on "Allow anonymous sign-ins". Optional: Google sign-in (set `NEXT_PUBLIC_AUTH_GOOGLE=1`).
3. **Site**: deploy to Vercel with these environment variables:

   | Name | What |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the Supabase project |
   | `NEXT_PUBLIC_ASK_ON` | optional: `1` shows "Ask about it". On Vercel it uses the AI Gateway with the project's own identity, so there is no key to add; elsewhere set `AI_GATEWAY_API_KEY` |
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
