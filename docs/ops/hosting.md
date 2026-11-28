# Hosting the GridLens demo

The API runs on Render's free plan from `Dockerfile.api`, described by `render.yaml`. The web app goes on Vercel once
`apps/web` exists (Plan 4 Task 5); its `vercel.json` rewrites `/api/*` and `/openadr3/*` to the Render URL, so the
browser sees one origin and the session cookie stays first-party.

## API on Render (owner: Krishna)

1. Sign in to Render with the GitHub account that can see `krish2105/GridLens`.
2. Create a Blueprint from the repository. Render reads `render.yaml` and proposes one free web service,
   `gridlens-api`, deployed from `main` once its CI checks pass.
3. When asked for `GRIDLENS_SECRET`, paste a fresh random value of at least 32 characters, for example the output of
   `python3 -c "import secrets; print(secrets.token_hex(32))"`. Never commit it. Leave `GRIDLENS_ALLOWED_ORIGIN`
   empty until the Vercel URL exists.
4. After the first deploy, open `https://<service>.onrender.com/api/health`. It should return
   `{"status": "ok", "mode": "hosted", "seed": ...}`. If the service fails to start with "hosted mode needs
   GRIDLENS_SECRET", the secret is missing or shorter than 32 characters.
5. Record the URL in `README.md`.

Free instances sleep when idle and take about a minute to wake: open the hosted demo 10 minutes before the slot.

## Web app on Vercel (after Plan 4 Task 5)

Project root `apps/web`; production branch `main`; previews for pull requests; `apps/web/vercel.json` rewrites
`/api/:path*` and `/openadr3/:path*` to the Render URL. Then set `GRIDLENS_ALLOWED_ORIGIN` on Render to the Vercel URL.

## What hosted mode changes

- The API refuses to start without `GRIDLENS_SECRET`.
- Responses carry `Strict-Transport-Security`; the session cookie is `Secure`.
- `/api/health` reports the mode and the seed version (`var/seed/manifest.json`, built later by `scripts/build_seed.py`).
- The demo sign-in has no passwords. It is a demo, not access control for real data.
