# Portfolio development

## Local app

Use Node.js 22.18.0 or newer:

```sh
npm ci
npm run dev
```

The site starts with the verified starter content in `src/data/seed.ts`. Without Supabase variables, the snapshot script writes this starter content to `public/content.json`. To enable live content, put the Supabase project URL and publishable key in a local `.env` using `.env.example` as the template. Never put the service-role key in the frontend.

```sh
npm run test
npm run lint
npm run build
```

`npm run build` creates the content snapshot, type-checks the app, and builds the static site. Set `SITE_URL` to an HTTPS origin to generate persona/project social-preview stubs and a sitemap. The generated snapshot and `dist/` output are build artifacts.

## Supabase setup

1. Create a Supabase project and a single administrator Auth user.
2. Replace `PASTE-YOUR-ADMIN-UUID-HERE` in `supabase/migrations/001_portfolio_schema.sql` with the administrator's Auth UID, then apply the migration once in the SQL Editor.
3. Disable public sign-ups and enable MFA. The browser only uses the publishable key; RLS policies are the write boundary.
4. Configure Edge Function secrets: `SITE_ORIGIN=https://manish5476.github.io`, `ADMIN_UID`, and `IP_SALT`; optionally `RESEND_API_KEY`, `MAIL_FROM`, and `MAIL_TO`. Configure `GH_REPOSITORY=Manish5476/manish5476` and a narrowly scoped `GH_TOKEN` for publish dispatch.
5. Deploy `submit-inquiry`, `track`, and `trigger-publish` with the Supabase CLI. Test anonymous RLS behavior before entering real content.

The SQL migration contains a placeholder admin UID intentionally; it is not safe to apply until replaced. Media and résumé buckets are public by URL.

## GitHub Pages deployment

The selected target is the current public repository, `Manish5476/manish5476`. Its default project Pages origin is `https://manish5476.github.io/manish5476/`; the workflow uses `/manish5476/` as Vite's base path. Override `SITE_URL` or `VITE_BASE_PATH` with repository Variables if a custom domain or different Pages path is configured.

Before deploying, set repository Variables `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, enable GitHub Pages with **GitHub Actions** as the source, then push to `main` or run the Deploy portfolio workflow. The workflow fails explicitly if the Supabase variables are missing; it does not publish the starter content by mistake. For admin-triggered publishes, set Supabase Edge Function secrets `GH_REPOSITORY=Manish5476/manish5476` and a narrowly scoped `GH_TOKEN`.
