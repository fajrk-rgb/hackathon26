# ShifaCare · Saathi AI
Your appointment, on your terms.

hackathon26 · Promptique

Team [name] · Members [names] · University [university]

Live app [production URL] · Demo video [Drive URL] · Repository [fajrk-rgb/hackathon26](https://github.com/fajrk-rgb/hackathon26)

Changing a clinic visit can involve repeated calls and a risk of losing the original slot. Saathi lets patients negotiate times in English or Roman Urdu, compare options and explicitly approve changes. Reception sees bookings, filters, cancellations and the change history.

## Architecture

```text
Patient browser ── signed session ── Next.js App Router ── PostgreSQL
                                      │          ▲           │
                           structured intent     │     slots, proposals,
                           Gemini → Groq → local │     chat, history
                                      │          │
                              Zod + scheduling ──┘
Reception browser ── role check + SWR every 2 seconds ── shared database
```

React, strict TypeScript, Tailwind, a shadcn-style Radix button, Lucide and local fonts provide the UI. pg handles transactions. jose signs sessions and bcryptjs hashes passwords. date-fns handles clinic calendars and date-fns-tz renders audit timestamps.

The AI extracts intent, dates and time preferences. The server resolves the signed-in patient's records and validates 30-minute starts. Doctor schedules are stored in doctors. Users hold the current conversation context. Messages and pending_actions retain reviews across refreshes. Appointments use clinic-local timestamps, while audit records, sessions and proposal expiry use actual time. The unique partial index on active doctor/time pairs releases cancelled slots. A single transaction updates the visit and change_logs. See EXPLANATION.md for the confirmation race.

## Run locally

Use Node 24 and npm. In PowerShell use npm.cmd if script execution is restricted.

```sh
npm ci
```

Copy .env.example to .env.local only if absent. For a local demo with automatically generated secrets, this command creates the file once and refuses to overwrite it.

```sh
node -e "const f=require('fs'),key=()=>require('crypto').randomBytes(32).toString('hex');f.writeFileSync('.env.local',f.readFileSync('.env.example','utf8').replace('DATABASE_URL=','DATABASE_URL=postgresql://postgres:'+key()+'@127.0.0.1:55432/postgres').replace('SESSION_SECRET=','SESSION_SECRET='+key()),{flag:'wx'})"
npm run db:local
```

Leave PostgreSQL running and open a second terminal. Skip db:local for a hosted database.

```sh
npm run db:setup
npm run dev
```

Open http://localhost:3000. The local PostgreSQL data directory is .local/pg. Both db:setup and db:seed create missing tables and provision a fresh clinic only once. Use reception’s confirmed reset to restore the demo, including clearing messages and history.

## Configuration

| Variable | Value |
| --- | --- |
| DATABASE_URL | Private PostgreSQL connection string. Use a pooled TLS Neon connection on Vercel. |
| SESSION_SECRET | Secret random string of at least 32 characters, shared across instances |
| GEMINI_API_KEY, GEMINI_MODEL | Primary key and gemini-3.1-flash-lite |
| GROQ_API_KEY, GROQ_MODEL | Backup key and openai/gpt-oss-20b |
| CLINIC_TODAY, CLINIC_TIME | 2026-12-15 and 09:00 |
| CLINIC_TIMEZONE | Asia/Karachi |

Configure at least one AI key for judging. Without keys the labeled local mode handles common phrases and guided selections. Use fictional requests only. Avoid personal health information. Never put credentials in public variables.

## Demo accounts

All five use **Demo123!** with a capital D.

| Account | Role or initial booking |
| --- | --- |
| reception@shifacare.example | Reception |
| bilal@shifacare.example | Nadia · Thu 17 Dec 2026 · 11 AM |
| usama@shifacare.example | Kashif · Wed 16 Dec 2026 · 4 PM |
| rabia@shifacare.example | Amna · Thu 17 Dec 2026 · 11 AM for her child |
| hira@shifacare.example | No bookings |

## Verify

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm start
```

With the server running, run **npm run test:e2e** in a separate terminal against an isolated local demo only. It resets the connected database. Use installed Edge or set PW_CHANNEL=chrome. The browser tests use the official clock and local fallback. Provider failover tests simulate responses. Check live keys separately with a short bilingual exchange and verify available quota.

## Publish before the cutoff

1. Create a dedicated Neon database. Set DATABASE_URL in the setup shell to its pooled URL, run npm run db:setup and verify the seed. Existing shell variables take precedence over .env.local. Keep the local demo separate.
2. Fill in team details. Review git status and exclude all real secrets and database files. With team authorization publish a public GitHub repository.
3. Import that repository into Vercel as Next.js. Add all production environment values from the table, including a fresh session secret. Deploy once ready. Allow public access on the production domain. Keep it live through judging.
4. Test the domain signed out in incognito and on mobile data with all five accounts. Check progress, protected changes and reception reset. Record the live walkthrough in DEMO_SCRIPT.md. Share the video in Drive as Anyone with the link, Viewer. Verify it plays signed out and is three minutes or less.
5. Fill all README links and SUBMISSION.txt. Put SUBMISSION.txt in the organizers’ Drive under TeamID - TeamName. Check all three public links and reset the live demo before judging. Finish changes and any redeployment within the official window.

## Limits and next steps

Demo-only shared credentials, date-specific seed, process-local rate limits and a 15-day alternatives search. The fallback parser covers common scheduling language only. No diagnosis, real patient data, automated reminders or waitlist. Future work could add opt-in cancellation alerts and private accounts.
