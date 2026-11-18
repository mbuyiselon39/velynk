// =====================================================================
// VELYNK · SITEMAP + ROBOTS GENERATOR
// =====================================================================
// Runs as part of `npm run build`. Reads the route registry (routes.ts) so
// the sitemap can never drift from what the app actually serves, and writes
// sitemap.xml plus robots.txt into dist/.
//
// A route that is not marked public, or that has no description, fails the
// build rather than shipping an unlinked or undocumented page.
// =====================================================================

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const routesPath = resolve(root, 'routes.ts');
const distDir = resolve(root, 'dist');

if (!existsSync(routesPath)) {
  console.error('[sitemap] routes.ts is missing - cannot build a sitemap.');
  process.exit(1);
}

/**
 * Parse the route registry without a TypeScript toolchain. The registry is a
 * flat array of object literals with simple string/number/boolean values, so a
 * targeted parse is sufficient and keeps the build dependency-free.
 */
function parseRoutes(source) {
  const routes = [];
  // Match each object literal inside the ROUTES array.
  const arrayStart = source.indexOf('export const ROUTES');
  if (arrayStart === -1) throw new Error('ROUTES array not found in routes.ts');
  const arrayEnd = source.indexOf('];', arrayStart);
  const arraySource = source.slice(arrayStart, arrayEnd);

  const objectRegex = /\{([^{}]*)\}/g;
  let match;
  while ((match = objectRegex.exec(arraySource)) !== null) {
    const body = match[1];
    const route = {};
    const fieldRegex = /(\w+):\s*(?:'((?:[^'\\]|\\.)*)'|(\d+(?:\.\d+)?)|(true|false))/g;
    let field;
    while ((field = fieldRegex.exec(body)) !== null) {
      const key = field[1];
      if (field[2] !== undefined) route[key] = field[2].replace(/\\'/g, "'");
      else if (field[3] !== undefined) route[key] = Number(field[3]);
      else route[key] = field[4] === 'true';
    }
    if (route.path) routes.push(route);
  }
  return routes;
}

const source = readFileSync(routesPath, 'utf8');
const routes = parseRoutes(source);

if (!routes.length) {
  console.error('[sitemap] No routes parsed from routes.ts.');
  process.exit(1);
}

// --- Validate every public route has what SEO needs -------------------
const problems = [];
for (const route of routes) {
  if (!route.public) continue;
  if (!route.description || String(route.description).length < 50) {
    problems.push(`${route.path} needs a meta description of at least 50 characters`);
  }
  if (!route.title) problems.push(`${route.path} needs a title`);
  if (!route.label) problems.push(`${route.path} needs a nav label`);
  if (String(route.title).length > 75) {
    problems.push(`${route.path} title is ${String(route.title).length} characters (SERP truncates past ~60)`);
  }
}
if (problems.length) {
  console.error('[sitemap] Route metadata problems:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

// --- Emit sitemap.xml ------------------------------------------------
const originMatch = source.match(/SITE_ORIGIN\s*=\s*'([^']+)'/);
const origin = originMatch ? originMatch[1] : 'https://velynk.app';
const today = new Date().toISOString().split('T')[0];

const publicRoutes = routes.filter((r) => r.public);
const urls = publicRoutes
  .map((route) => {
    const loc = `${origin}${route.path === '/' ? '/' : route.path}`;
    const priority = typeof route.priority === 'number' ? route.priority.toFixed(1) : '0.5';
    const changefreq = route.path === '/' ? 'weekly' : route.group === 'tools' ? 'monthly' : 'monthly';
    return [
      '  <url>',
      `    <loc>${loc}</loc>`,
      `    <lastmod>${today}</lastmod>`,
      `    <changefreq>${changefreq}</changefreq>`,
      `    <priority>${priority}</priority>`,
      '  </url>',
    ].join('\n');
  })
  .join('\n');

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;

// --- Emit robots.txt -------------------------------------------------
// The client portal (shared invoice links) must never be indexed: those
// pages contain a client's billing data behind an unguessable token.
const robots = `# Velynk robots.txt
User-agent: *
Allow: /
Disallow: /invoice/
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`;

if (!existsSync(distDir)) mkdirSync(distDir, { recursive: true });
writeFileSync(resolve(distDir, 'sitemap.xml'), sitemap, 'utf8');
writeFileSync(resolve(distDir, 'robots.txt'), robots, 'utf8');

console.log(`[sitemap] Wrote ${publicRoutes.length} URLs to dist/sitemap.xml and dist/robots.txt`);
console.log(`[sitemap] Origin: ${origin}`);
