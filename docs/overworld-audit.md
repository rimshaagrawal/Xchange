# Overworld implementation audit

- React 18.3, TypeScript 5.5 (strict, ES2020), Vite 7 and Tailwind 3. The custom router uses pathname and history in App.tsx.
- main.tsx supplies sound, motion and authentication providers. Existing visual styling lives in index.css and world-theme.css, with local pixel assets and fonts.
- SoundContext and soundManager already persist an opt-in sound preference. Navigation has separate sound buttons in the public, workspace, admin and authentication headers.
- Supabase Auth and profile preparation use AuthProvider and xchange_ensure_profile. Business features including sessions, weekly availability and discovery currently use localStorage and seeded student data.
- Checked-in SQL defines availability and RLS policies, but does not establish a reliable UTC start time or IANA zone for existing sessions. Live database schema and policies could not be inspected without database access.
- Scheduling currently compares weekday/time strings. Existing records cannot safely be converted to UTC without knowing the original date and zone. Preserve them and avoid inventing timestamps.
- Live weather needs a configured provider. Open-Meteo free API terms restrict use to non-commercial use; deployment eligibility is unknown. Use an explicit server-side commercial key or non-commercial opt-in, with attribution and a replaceable proxy.
- Risks include daylight-saving gaps and repeated times, stale localStorage across devices, concurrent bookings, and private location exposure. Additive schema changes require a separately applied migration. Never share coordinates through profile APIs.

Implementation order is settings, weather service and pixel effects, local time and private preferences, UTC-aware scheduling, then tests and deployment notes.
