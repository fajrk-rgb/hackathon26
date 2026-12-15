# Explaining Saathi

A patient can ask about a doctor, choose a time, change an existing booking or cancel. Reception sees the shared schedule and an activity log. The app handles scheduling only.

## How it works

1. The server compares the demo password against a bcrypt hash. It signs an eight-hour cookie with jose. Each protected request looks up the user and role again.
2. The assistant first checks for urgent or private requests and simple decisions. For natural language, Gemini receives the message and a few scheduling fields. Groq can take over on an error. Zod checks the returned JSON. The model cannot send SQL or pick another patient.
3. The server resolves words such as “parson” from the clinic clock. It searches the signed-in patient's visits, checks the doctor's weekly hours and removes occupied times. Hard limits exclude unsuitable choices. Closer times on the requested date come first.
4. A proposal records the old visit, its version and the requested slot. The chat and proposal are saved in PostgreSQL. The appointment is unchanged until the patient confirms.
5. The server locks the patient's row and original appointment, checks the active proposal and rechecks availability. A move updates the same row. The change log and booking commit together. Reception polls for updates.

## Questions judges may ask

**What if two people choose the same time?** Both can review it. A partial unique index allows just one active row for that doctor and start time. If the write collides, the service rolls it back to a savepoint and offers new options. The old visit survives.

**Can I confirm twice?** The server checks the latest conversation revision and a single-use proposal ID with a ten-minute expiry. A replay cannot apply twice.

**Can the AI authorize a change?** Only a direct confirmation from the session with the current proposal can do that. The model has no confirmation operation.

**What happens if AI is down?** After provider failure the app identifies local mode. A smaller bilingual parser and the doctor, day and slot controls remain available. It understands fewer phrasings.

**Why this stack?** Next.js shares types across the UI and server. PostgreSQL keeps records consistent across devices. SWR refreshes the desk without a separate messaging service.

**How private is the demo?** Patients can query their own records only. The demo passwords are public, so use fictional data exclusively. A configured provider receives request text. No clinical or regulatory validation is claimed.
