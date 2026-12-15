# J.A.R.V.I.S. Movie Center

## Important database behavior

- Movie names/titles are used only in the search/details UI and are not written to Supabase.
- Movie library rows use a generated UUID as the Main ID.
- The Cinesubz page URL is used in server memory to calculate a SHA-256 lookup key; the URL itself is not stored.
- Movie overview/title/source URL fields are not inserted into the movie library or activity events.
- Library pages show Main IDs, not movie names.
- Authorized quality links are stored separately in `jarvis_movie_quality_links`.
- The quality Send & Save action stores the recipient JID, selected quality labels, and quality-link IDs in `jarvis_movie_quality_send_requests`. It does **not** send a WhatsApp message; a separate approved Railway API integration is required for actual delivery.

## Environment variables

Set these in Vercel Project Settings → Environment Variables. Never put server-only tokens in `NEXT_PUBLIC_` variables.

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `JARVIS_OWNER_EMAIL`
- `WORKER_API_URL`
- `WORKER_API_TOKEN` (server-side only)

## Manual GitHub update

Upload the files from this ZIP to the existing repository, preserving their folder paths, then commit and push from your GitHub account. Do not upload `node_modules`.


## Automatic WhatsApp Task Queue

The movie details page now lets the user select provider-reported quality labels directly and create a Supabase task with one **Send to WhatsApp** action. The previous manual Main ID / authorized quality-link editor is removed from this page.

Apply `supabase/migrations/202612150002_create_movie_delivery_tasks.sql` in the Supabase SQL Editor before deploying. Tasks are stored in `jarvis_movie_delivery_tasks` with an auto-generated UUID `task_id`, recipient JID, selected quality labels, a SHA-256 reference hash, and a title-free details JSON object. The original provider URL and movie title are not stored.

The task is queued only. Actual WhatsApp delivery is not implemented until a verified send endpoint is added to the existing Railway worker. The task contains provider-reported quality labels and review/metadata only; it does not download or redistribute movie files.
