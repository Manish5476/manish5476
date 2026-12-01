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

`npm run build` creates the content snapshot, type-checks the app, and builds the static site. Set `SITE_URL` to an HTTPS origin to generate persona/project/article social-preview stubs and a sitemap. The generated snapshot and `dist/` output are build artifacts.

## Supabase setup

1. Create a Supabase project and a single administrator Auth user.
2. Replace `PASTE-YOUR-ADMIN-UUID-HERE` in `supabase/migrations/001_portfolio_schema.sql` with the administrator's Auth UID, then apply `001_portfolio_schema.sql` in the SQL Editor.
3. Apply `supabase/migrations/002_blog_posts.sql` in the SQL Editor to enable the managed blog. If migration 001 is already installed, apply only migration 002; do not rerun 001.
4. Disable public sign-ups and enable MFA. The browser only uses the publishable key; RLS policies are the write boundary.
5. Configure Edge Function secrets: `SITE_ORIGIN=https://manish5476.github.io`, `ADMIN_UID`, and `IP_SALT`; optionally `RESEND_API_KEY`, `MAIL_FROM`, and `MAIL_TO`. Configure `GH_REPOSITORY=Manish5476/manish5476` and a narrowly scoped `GH_TOKEN` for publish dispatch. For private repository import, configure a separate `GH_REPOSITORIES_TOKEN` fine-grained GitHub token with **Metadata: read-only** access to only the repositories you want to import.
6. Deploy `submit-inquiry`, `track`, `trigger-publish`, and `github-repositories` with the Supabase CLI. Test anonymous RLS behavior before entering real content. The `submit-inquiry` and `track` functions must be deployed for the public form and analytics to work.

The GitHub repository picker calls the `github-repositories` Edge Function. Create a fine-grained PAT under GitHub **Settings → Developer settings → Personal access tokens**, grant only **Metadata: read-only**, and select only the repositories the picker should see. Store it as the Supabase Edge Function secret `GH_REPOSITORIES_TOKEN`; never add it to `.env`, GitHub Pages variables, or browser code. The function verifies the Supabase admin UID and returns repository metadata only. Deploy it after setting the secret.

The SQL migration contains a placeholder admin UID intentionally; it is not safe to apply until replaced. Media and résumé buckets are public by URL.

## Admin capabilities

The authenticated admin is at `/#/admin`. Theme editing validates light/dark text contrast before saving. Persona controls can pin existing projects and skills, order public sections, and hide or rewrite experience bullets while keeping company, title, dates, and skills fixed. The JD matcher compares pasted text locally against published portfolio data and can create an unpublished persona draft; it does not send the job description to an AI service or suggest adding missing skills as facts.

Project editing is grouped into responsive sections. Case-study, architecture, and retrospective notes use a Markdown toolbar with write/split/preview modes, outline insertion, word counts, and a sanitized live preview.

Profile settings edit the default persona's homepage headline, subtitle, and introduction, plus identity, availability, contact, SEO, and public-link details. The Writing / blog admin section supports drafts, scheduled or immediate publishing, image uploads, tags, and sanitized Markdown article pages. Published posts appear in the homepage's persona-ordered Writing section; drafts remain private under RLS. Admin sections are grouped in a desktop sidebar and switch to horizontally scrollable groups on smaller screens.

The Revisions section restores prior updates/deletions for themes, personas, projects, experience, skills, and testimonials. The Media & backups section lists files in the signed-in admin's storage folders, identifies files not referenced by portfolio records, and offers deletion only after confirmation. JSON import is a non-destructive merge by row ID; it does not delete records absent from the file. Backups exclude inquiries, traffic analytics, and the actual bytes of uploaded files.

## GitHub Pages deployment

The selected target is the current public repository, `Manish5476/manish5476`. Its default project Pages origin is `https://manish5476.github.io/manish5476/`; the workflow uses `/manish5476/` as Vite's base path. Override `SITE_URL` or `VITE_BASE_PATH` with repository Variables if a custom domain or different Pages path is configured.

Before deploying, set repository Secrets `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, enable GitHub Pages with **GitHub Actions** as the source, then push to `main` or run the Deploy portfolio workflow. The workflow fails explicitly if the Supabase secrets are missing; it does not publish the starter content by mistake. For admin-triggered publishes, set Supabase Edge Function secrets `GH_REPOSITORY=Manish5476/manish5476` and a narrowly scoped `GH_TOKEN`.

If the admin cannot reach `trigger-publish`, deploy that function to the configured Supabase project and set `SITE_ORIGIN` to the exact browser origin, without the repository path (for this GitHub Pages site: `https://manish5476.github.io`). Also verify the function's `ADMIN_UID`, `GH_REPOSITORY`, and `GH_TOKEN` secrets.

The Pages workflow does not deploy Edge Functions. Set the repository Secret `SUPABASE_ACCESS_TOKEN` (a Supabase personal access token) to enable the `Deploy portfolio Edge Functions` workflow. It deploys `track` and `submit-inquiry` when their code changes, or when run manually. These public functions use `verify_jwt = false` and enforce `SITE_ORIGIN`; it defaults to `https://manish5476.github.io` if that Edge Function secret is unset. For a different deployment origin, set `SITE_ORIGIN` to the exact browser origin, without a repository path (for example, `https://manish5476.github.io`, not `https://manish5476.github.io/manish5476/`). If browser requests show `Requested function was not found`, run this workflow to publish the functions.
