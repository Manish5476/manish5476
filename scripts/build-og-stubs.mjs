import 'dotenv/config';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const siteUrl = process.env.SITE_URL?.replace(/\/+$/, '');
const basePath = process.env.VITE_BASE_PATH ?? '/';
if (!siteUrl) {
  console.log('SITE_URL is not set; skipping canonical OG stubs and sitemap.');
  process.exit(0);
}

const parsedSiteUrl = new URL(siteUrl);
if (parsedSiteUrl.protocol !== 'https:') {
  throw new Error('SITE_URL must be an HTTPS URL.');
}
if (!/^\/(?:[a-zA-Z0-9._-]+\/)*$/.test(basePath)) {
  throw new Error('VITE_BASE_PATH must be a slash-delimited public path.');
}

const content = JSON.parse(await readFile('public/content.json', 'utf8'));
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
})[character]);
const safeImage = (value) => {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
};

const stubs = [];
for (const persona of content.personas ?? []) {
  const expires = persona.expires_at ? Date.parse(persona.expires_at) : Number.POSITIVE_INFINITY;
  if (!persona.is_published || expires <= Date.now()) continue;
  const slug = String(persona.slug);
  if (!/^[a-z0-9-]+$/.test(slug)) continue;
  const title = `${persona.label || 'Portfolio'} — ${content.config?.full_name || 'Portfolio'}`;
  const description = persona.subheadline || persona.bio || '';
  const canonical = `${siteUrl}/for/${encodeURIComponent(slug)}/`;
  const image = safeImage(content.config?.og_image_url);
  const robots = persona.is_unlisted ? '<meta name="robots" content="noindex,nofollow">' : '';
  const destination = `${basePath}#/for/${encodeURIComponent(slug)}`;
  if (!persona.is_unlisted) stubs.push({ directory: `dist/for/${slug}`, canonical });
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}">
${robots}
<link rel="canonical" href="${escapeHtml(canonical)}">
<meta property="og:type" content="profile"><meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${escapeHtml(canonical)}">
${image ? `<meta property="og:image" content="${escapeHtml(image)}">` : ''}
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
<meta http-equiv="refresh" content="0;url=${escapeHtml(destination)}">
<script>location.replace(${JSON.stringify(destination)} + location.search + location.hash);</script>
</head><body><p>Opening portfolio… <a href="${escapeHtml(destination)}">Continue</a></p></body></html>`;
  await mkdir(`dist/for/${slug}`, { recursive: true });
  await writeFile(path.join(`dist/for/${slug}`, 'index.html'), html);
}

for (const project of content.projects ?? []) {
  if (!project.is_visible || project.tier !== 'flagship') continue;
  const slug = String(project.slug);
  if (!/^[a-z0-9-]+$/.test(slug)) continue;
  const canonical = `${siteUrl}/work/${encodeURIComponent(slug)}/`;
  const title = `${project.title} — ${content.config?.full_name || 'Portfolio'}`;
  const description = project.tagline || '';
  const image = safeImage(project.cover_url);
  const destination = `${basePath}#/work/${encodeURIComponent(slug)}`;
  stubs.push({ directory: `dist/work/${slug}`, canonical });
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${escapeHtml(canonical)}">
<meta property="og:type" content="article"><meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${escapeHtml(canonical)}">
${image ? `<meta property="og:image" content="${escapeHtml(image)}">` : ''}
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
<meta http-equiv="refresh" content="0;url=${escapeHtml(destination)}">
<script>location.replace(${JSON.stringify(destination)} + location.search + location.hash);</script>
</head><body><p>Opening project… <a href="${escapeHtml(destination)}">Continue</a></p></body></html>`;
  await mkdir(`dist/work/${slug}`, { recursive: true });
  await writeFile(path.join(`dist/work/${slug}`, 'index.html'), html);
}

for (const post of content.blogPosts ?? []) {
  if (!post.is_published || new Date(post.published_at).getTime() > Date.now()) continue;
  const slug = String(post.slug);
  if (!/^[a-z0-9-]+$/.test(slug)) continue;
  const canonical = `${siteUrl}/blog/${encodeURIComponent(slug)}/`;
  const title = `${post.title} — ${content.config?.full_name || 'Portfolio'}`;
  const description = post.excerpt || '';
  const image = safeImage(post.cover_url);
  const destination = `${basePath}#/blog/${encodeURIComponent(slug)}`;
  stubs.push({ directory: `dist/blog/${slug}`, canonical });
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${escapeHtml(canonical)}">
<meta property="og:type" content="article"><meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${escapeHtml(canonical)}">
${image ? `<meta property="og:image" content="${escapeHtml(image)}">` : ''}
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
<meta http-equiv="refresh" content="0;url=${escapeHtml(destination)}">
<script>location.replace(${JSON.stringify(destination)} + location.search + location.hash);</script>
</head><body><p>Opening article… <a href="${escapeHtml(destination)}">Continue</a></p></body></html>`;
  await mkdir(`dist/blog/${slug}`, { recursive: true });
  await writeFile(path.join(`dist/blog/${slug}`, 'index.html'), html);
}

const urls = [
  `${siteUrl}/`,
  ...stubs.map((stub) => stub.canonical),
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((url) => `  <url><loc>${escapeHtml(url)}</loc></url>`).join('\n')}
</urlset>
`;
await writeFile('dist/sitemap.xml', sitemap);
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`);
console.log(`Generated ${stubs.length} OG stubs and a sitemap for ${siteUrl}.`);
