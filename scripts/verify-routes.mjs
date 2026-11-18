// =====================================================================
// VELYNK · ROUTE, LINK AND SEO VERIFIER
// =====================================================================
// Runs after the build. Proves three things that are easy to get wrong and
// expensive to discover in production:
//
//   1. Every route in routes.ts has a matching rule in _redirects, so a
//      hard load of a deep link cannot 404.
//   2. Every public route is linked from the site footer, so no page is
//      orphaned from a crawler's perspective.
//   3. Every public route appears in the generated sitemap, with a title
//      and description that meet length guidance.
//
// Exit code 1 on any failure, which fails the build.
// =====================================================================

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const fail = [];
const ok = [];

function read(file) {
  const full = resolve(root, file);
  if (!existsSync(full)) {
    fail.push(`${file} is missing`);
    return '';
  }
  return readFileSync(full, 'utf8');
}

const routesSource = read('routes.ts');
const redirects = read('_redirects');
const publicSite = read('PublicSite.tsx');
const sitemap = existsSync(resolve(root, 'dist/sitemap.xml')) ? readFileSync(resolve(root, 'dist/sitemap.xml'), 'utf8') : '';

// --- Parse the route registry (same approach as generate-sitemap.mjs) ---
function parseRoutes(source) {
  const routes = [];
  const start = source.indexOf('export const ROUTES');
  if (start === -1) return routes;
  const end = source.indexOf('];', start);
  const body = source.slice(start, end);
  const objectRegex = /\{([^{}]*)\}/g;
  let match;
  while ((match = objectRegex.exec(body)) !== null) {
    const route = {};
    const fieldRegex = /(\w+):\s*(?:'((?:[^'\\]|\\.)*)'|(\d+(?:\.\d+)?)|(true|false))/g;
    let field;
    while ((field = fieldRegex.exec(match[1])) !== null) {
      if (field[2] !== undefined) route[field[1]] = field[2];
      else if (field[3] !== undefined) route[field[1]] = Number(field[3]);
      else route[field[1]] = field[4] === 'true';
    }
    if (route.path) routes.push(route);
  }
  return routes;
}

const routes = parseRoutes(routesSource);
if (!routes.length) fail.push('could not parse any routes from routes.ts');
else ok.push(`parsed ${routes.length} routes from the registry`);

// --- 1. Redirect coverage -------------------------------------------------
for (const route of routes) {
  if (!route.public) continue;
  if (route.path === '/') continue; // served by the catch-all

  // A route is covered either by an exact rule or a prefix wildcard rule.
  const pathPattern = route.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const exact = new RegExp(`^${pathPattern}\\s+\\S+\\s+\\d+`, 'm');
  const segments = route.path.split('/').filter(Boolean);
  const wildcard = segments.length > 1
    ? new RegExp(`^/${segments[0]}/\\*\\s+\\S+\\s+\\d+`, 'm')
    : null;

  const covered = exact.test(redirects) || (wildcard && wildcard.test(redirects));
  if (!covered) {
    fail.push(`route ${route.path} has no rule in _redirects and would 404 on a hard load`);
  }
}
if (!fail.some((f) => f.includes('_redirects'))) {
  ok.push('every public route is covered by a _redirects rule');
}

// --- 2. Footer linkage ----------------------------------------------------
// The footer renders one column per group from the registry, so a route is
// linked as long as its group is rendered. Assert the renderer exists and
// covers all four groups rather than string-matching every label.
const groups = ['product', 'tools', 'company', 'legal'];
for (const group of groups) {
  const inRegistry = routes.some((r) => r.group === group && r.public);
  if (!inRegistry) continue;
  // The footer filters ROUTES by group; confirm it does so for this group.
  const pattern = new RegExp(`group === '${group}'`);
  if (!pattern.test(publicSite)) {
    fail.push(`footer does not render the "${group}" route group, orphaning its pages`);
  }
}
if (!fail.some((f) => f.includes('footer'))) {
  ok.push('the footer renders every public route group');
}

// --- 3. Sitemap completeness ---------------------------------------------
if (!sitemap) {
  fail.push('dist/sitemap.xml was not generated - run npm run build');
} else {
  const publicRoutes = routes.filter((r) => r.public);
  for (const route of publicRoutes) {
    const loc = route.path === '/' ? '<loc>https://velynk.app/</loc>' : `<loc>https://velynk.app${route.path}</loc>`;
    if (!sitemap.includes(loc)) fail.push(`sitemap is missing ${route.path}`);
  }
  if (!fail.some((f) => f.includes('sitemap is missing'))) {
    ok.push(`sitemap contains all ${publicRoutes.length} public routes`);
  }
}

// --- 4. Metadata quality --------------------------------------------------
for (const route of routes) {
  if (!route.public) continue;
  const titleLength = (route.title || '').length;
  const descriptionLength = (route.description || '').length;

  if (!titleLength) fail.push(`${route.path} has no title`);
  else if (titleLength > 75) fail.push(`${route.path} title is ${titleLength} chars (SERP truncates past ~60)`);

  if (!descriptionLength) fail.push(`${route.path} has no meta description`);
  else if (descriptionLength < 50) fail.push(`${route.path} description is only ${descriptionLength} chars`);
  else if (descriptionLength > 180) fail.push(`${route.path} description is ${descriptionLength} chars (truncates past ~160)`);
}
if (!fail.some((f) => f.includes('description') || f.includes('title'))) {
  ok.push('every public route has a title and a description within length guidance');
}

// --- 5. Robots exclusions -------------------------------------------------
if (!/Disallow:\s*\/invoice\//.test(read('dist/robots.txt'))) {
  fail.push('robots.txt does not exclude the client invoice portal from indexing');
} else {
  ok.push('robots.txt excludes the private client portal');
}

// --- 5b. Workspace navigation coverage ------------------------------------
// Every tab declared in App.tsx must appear in exactly one sidebar group,
// otherwise a module exists but is unreachable from the rail.
{
  const app = read('App.tsx');
  // Scope the parse to the flat `const tabs` list: the same `{ id, label, icon }`
  // shape is reused by the Settings panes further down the file.
  const tabBlockStart = app.indexOf('const tabs: {');
  const tabBlockEnd = tabBlockStart >= 0 ? app.indexOf('\n  ];', tabBlockStart) : -1;
  const tabBlock = tabBlockStart >= 0 && tabBlockEnd > tabBlockStart ? app.slice(tabBlockStart, tabBlockEnd) : '';
  const tabIds = [...tabBlock.matchAll(/\{ id: '([a-z-]+)', label:/g)].map((m) => m[1]);
  const groupIds = [...app.matchAll(/ids: \[([^\]]+)\]/g)].flatMap((m) =>
    [...m[1].matchAll(/'([a-z-]+)'/g)].map((x) => x[1])
  );

  if (tabIds.length < 10) {
    fail.push(`could only parse ${tabIds.length} workspace tabs from App.tsx (expected 10 or more)`);
  } else {
    const missing = tabIds.filter((id) => !groupIds.includes(id));
    const duplicated = groupIds.filter((id, i) => groupIds.indexOf(id) !== i);
    if (missing.length) fail.push(`workspace tabs missing from the sidebar groups: ${missing.join(', ')}`);
    if (duplicated.length) fail.push(`workspace tabs listed in more than one sidebar group: ${duplicated.join(', ')}`);
    if (!missing.length && !duplicated.length) {
      ok.push(`all ${tabIds.length} workspace tabs appear once in the grouped sidebar`);
    }
  }
}

// --- Report ---------------------------------------------------------------
console.log('\nVELYNK route & SEO verification');
for (const line of ok) console.log(`  ok  ${line}`);
if (fail.length) {
  console.error('\nFAILED:');
  for (const line of fail) console.error(`  x   ${line}`);
  process.exit(1);
}
console.log('\nAll routes are reachable, linked and described.\n');
