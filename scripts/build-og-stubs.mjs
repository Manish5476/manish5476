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
function renderStub({ title, description, canonical, type, image, robots = '', destination, label }) {
  const safeImg = safeImage(image);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}">
${robots}
<link rel="canonical" href="${escapeHtml(canonical)}">
<meta property="og:type" content="${escapeHtml(type)}"><meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${escapeHtml(canonical)}">
${safeImg ? `<meta property="og:image" content="${escapeHtml(safeImg)}">` : ''}
<meta name="twitter:card" content="${safeImg ? 'summary_large_image' : 'summary'}">
<meta http-equiv="refresh" content="0;url=${escapeHtml(destination)}">
<script>location.replace(${JSON.stringify(destination)} + location.search + location.hash);</script>
</head><body><p>Opening ${escapeHtml(label)}… <a href="${escapeHtml(destination)}">Continue</a></p></body></html>`;
}

const brandName = content.config?.full_name || 'Portfolio';
const defaultImage = content.config?.og_image_url;

for (const persona of content.personas ?? []) {
  const expires = persona.expires_at ? Date.parse(persona.expires_at) : Number.POSITIVE_INFINITY;
  if (!persona.is_published || expires <= Date.now()) continue;
  const slug = String(persona.slug);
  if (!/^[a-z0-9-]+$/.test(slug)) continue;
  const canonical = `${siteUrl}/for/${encodeURIComponent(slug)}/`;
  const robots = persona.is_unlisted ? '<meta name="robots" content="noindex,nofollow">' : '';
  if (!persona.is_unlisted) stubs.push({ directory: `dist/for/${slug}`, canonical });
  const html = renderStub({
    title: `${persona.label || 'Portfolio'} — ${brandName}`,
    description: persona.subheadline || persona.bio || '',
    canonical,
    type: 'profile',
    image: defaultImage,
    robots,
    destination: `${basePath}#/for/${encodeURIComponent(slug)}`,
    label: 'portfolio',
  });
  await mkdir(`dist/for/${slug}`, { recursive: true });
  await writeFile(path.join(`dist/for/${slug}`, 'index.html'), html);
}

const visibleProjects = (content.projects ?? []).filter(
  (project) => project.is_visible && /^[a-z0-9-]+$/.test(String(project.slug)),
);
if (visibleProjects.length > 0) {
  const canonical = `${siteUrl}/work/`;
  stubs.push({ directory: 'dist/work', canonical });
  const html = renderStub({
    title: `Selected work — ${brandName}`,
    description: 'Projects, experiments, and ventures.',
    canonical,
    type: 'website',
    image: defaultImage,
    destination: `${basePath}#/work`,
    label: 'project archive',
  });
  await mkdir('dist/work', { recursive: true });
  await writeFile(path.join('dist/work', 'index.html'), html);
}

for (const project of visibleProjects) {
  const slug = String(project.slug);
  const canonical = `${siteUrl}/work/${encodeURIComponent(slug)}/`;
  stubs.push({ directory: `dist/work/${slug}`, canonical });
  const html = renderStub({
    title: `${project.title} — ${brandName}`,
    description: project.tagline || '',
    canonical,
    type: 'article',
    image: project.cover_url || defaultImage,
    destination: `${basePath}#/work/${encodeURIComponent(slug)}`,
    label: 'project',
  });
  await mkdir(`dist/work/${slug}`, { recursive: true });
  await writeFile(path.join(`dist/work/${slug}`, 'index.html'), html);
}

const publishedPosts = (content.blogPosts ?? []).filter(
  (post) => post.is_published && new Date(post.published_at).getTime() <= Date.now() && /^[a-z0-9-]+$/.test(String(post.slug)),
);
if (publishedPosts.length > 0) {
  const canonical = `${siteUrl}/blog/`;
  stubs.push({ directory: 'dist/blog', canonical });
  const html = renderStub({
    title: `Writing — ${brandName}`,
    description: 'Thoughts on engineering, product decisions, and the details behind the work.',
    canonical,
    type: 'website',
    image: defaultImage,
    destination: `${basePath}#/blog`,
    label: 'writing archive',
  });
  await mkdir('dist/blog', { recursive: true });
  await writeFile(path.join('dist/blog', 'index.html'), html);
}

for (const post of publishedPosts) {
  const slug = String(post.slug);
  const canonical = `${siteUrl}/blog/${encodeURIComponent(slug)}/`;
  stubs.push({ directory: `dist/blog/${slug}`, canonical });
  const html = renderStub({
    title: `${post.title} — ${brandName}`,
    description: post.excerpt || '',
    canonical,
    type: 'article',
    image: post.cover_url || defaultImage,
    destination: `${basePath}#/blog/${encodeURIComponent(slug)}`,
    label: 'article',
  });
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
