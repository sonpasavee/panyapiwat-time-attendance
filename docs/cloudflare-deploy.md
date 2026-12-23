# Cloudflare Workers deployment

This repository uses Next.js App Router and is prepared for the OpenNext
Cloudflare adapter. The Worker entrypoint and static assets are configured in
[`wrangler.jsonc`](../wrangler.jsonc).

## Local setup

Install the adapter and Wrangler with a package manager before running the
Cloudflare scripts:

```bash
npm install @opennextjs/cloudflare@1.21.2
npm install --save-dev wrangler@4.176.2
```

Copy `.dev.vars.example` to `.dev.vars` only if you need to select the local
Next.js environment. Keep application secrets in `.env.local` for `next dev`
and never commit either file.

Use these commands to build or preview the Worker:

```bash
npm run cf:build
npm run cf:preview
```

## Workers Builds / auto-deploy

In Cloudflare Dashboard, create a Worker under **Workers & Pages → Create →
Import a repository**, connect this GitHub repository, and select `def-cf` as the
production branch. Use:

- **Project name:** `pat-kk-dev`
- **Build command:** `npm run cf:build`
- **Deploy command:** `npx wrangler deploy`
- **Preview command:** `npx wrangler preview`
- **Build output directory:** leave empty (the adapter uses `.open-next`)
- **Root directory:** `/`

Workers Builds will deploy after pushes to the production branch. Preview
deployments can be enabled for pull requests if desired.

Use a push to `dev-cf` to trigger this development Worker. The manual Deploy
buttons in the build history can replay an older build from `main`; they do not
change the Git branch. If a new build still shows `main`, verify that the
`dev-cf` branch exists on GitHub and that the commit was pushed to that exact
branch.

## Variables and secrets

This application currently reads these names; it does not use Supabase client
variables directly:

- `DATABASE_URL`
- `AUTH_SECRET`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `CRON_SECRET`

For the `pat-kk-dev` Worker, set the **development** database URL and
development Cloudinary values for the Worker runtime. Store
`AUTH_SECRET`, `CLOUDINARY_API_SECRET`, and `CRON_SECRET` as encrypted Secrets.
If the build prerenders a page that needs a variable, also add the required
value under Workers Builds **Build variables and secrets**.

`DATABASE_URL` points to PostgreSQL, not a Supabase REST URL. For this Worker,
copy the development value into `DATABASE_URL`; do not use `DATABASE_URL_PROD`.
If Supabase is the PostgreSQL provider, use its development connection string.
Create a separate production Worker/environment before switching to a
production database.

## Important compatibility checks before production

- Prisma 7 is configured with `runtime = "cloudflare"` in
  [`prisma/schema.prisma`](../prisma/schema.prisma).
- `argon2` is a native Node addon. Cloudflare Workers does not support native
  addons, so the login/password flow must be tested with `cf:preview`; if it
  fails, replace the password hashing implementation with a Workers-compatible
  Web Crypto/WASM implementation and migrate existing hashes deliberately.
- The existing image-retention endpoint is an HTTP route. `vercel.json` cron
  settings are not applied by Workers. Configure an external scheduler or a
  custom Worker `scheduled()` handler before removing the Vercel deployment.
- Run database migrations from a controlled environment with the production
  database URL; do not run Prisma migrations as part of every Worker request.

## Supabase billing

Upgrading Supabase to Pro and enabling Spend Cap are account-level actions and
cannot be represented in repository configuration. Perform them in the
Supabase dashboard after confirming the project and billing owner.
