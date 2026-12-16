#!/usr/bin/env node
// Builds docs/changelog.html and docs/changelog.md from GitHub releases and git history.
// Usage: node scripts/generate-changelog.js  (set GITHUB_TOKEN to avoid API rate limits)
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const REPO = 'QAInsights/achu';
const REPO_URL = `https://github.com/${REPO}`;
const SITE_URL = 'https://www.achu.app';
const DOCS_DIR = path.join(__dirname, '../docs');
const HIDDEN_TYPES = new Set(['ci', 'test', 'tests', 'docs', 'chore', 'build', 'refactor', 'style']);
const HIDDEN_PR_TYPES = new Set(['ci', 'test', 'tests', 'docs', 'build', 'style']);
const HIDDEN_SCOPES = new Set(['docs', 'website', 'site']);
const HIDDEN_SUBJECTS = [/^Please provide the code changes/i, /^Delete CNAME$/i, /^Add wrangler$/i, /lockfile/i];
// Website, CI, test and internal-refactor commits pushed straight to main that read like app features.
const HIDDEN_COMMITS = new Set([
  '114e427', 'e564e84', '58fff7d', '9db9933', '04cdc43', 'e27ffc2', '41f336f', 'b1c02b6', '77f9122', '6fd2681',
  'fbca023', 'bb0ebf7', 'd979b00', '59cf447', '076e700', '3952de7', '3e7633b', '2fb7b39', '94c5418', 'ef83672',
  '658a6ef', 'c8e1824', '190ed71', 'f373feb',
]);
const CATEGORY_ORDER = ['New', 'Improved', 'Fixed'];

function git(args) {
  return execFileSync('git', args, { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
}

async function fetchReleases() {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'achu-changelog' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const releases = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
    const batch = await res.json();
    releases.push(...batch);
    if (batch.length < 100) break;
  }
  return releases
    .filter((r) => !r.draft)
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
}

function prTitlesFromReleaseNotes(releases) {
  const titles = new Map();
  const re = /^\* (.+?) by @\S+ in https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/(\d+)\s*$/gm;
  for (const r of releases) {
    for (const m of (r.body || '').matchAll(re)) titles.set(Number(m[2]), m[1].trim());
  }
  return titles;
}

function classify(text) {
  const match = text.match(/^([a-z]+)(\([^)]*\))?!?:\s*/i);
  let type = match ? match[1].toLowerCase() : '';
  const scope = match && match[2] ? match[2].slice(1, -1).toLowerCase() : '';
  let clean = match ? text.slice(match[0].length) : text;
  clean = clean.trim().replace(/\.$/, '');
  clean = clean.charAt(0).toUpperCase() + clean.slice(1);
  if (!type) {
    const first = clean.split(/\s/)[0].toLowerCase();
    if (/^fix/.test(first)) type = 'fix';
    else if (/^(add|support|offer|show|introduce|implement)/.test(first)) type = 'feat';
  }
  const category = type === 'feat' ? 'New' : type === 'fix' ? 'Fixed' : 'Improved';
  return { type, scope, text: clean, category };
}

function isHidden(item, rawSubject, hiddenTypes = HIDDEN_TYPES) {
  return hiddenTypes.has(item.type) || HIDDEN_SCOPES.has(item.scope) || HIDDEN_SUBJECTS.some((re) => re.test(rawSubject));
}

function changesBetween(from, to, prTitles) {
  const range = from ? `${from}..${to}` : to;
  const log = git(['log', '--first-parent', '--reverse', '--format=%H%x1f%P%x1f%s%x1f%b%x1e', range]);
  const items = [];
  for (const record of log.split('\x1e')) {
    const [sha, parents, subject = '', body = ''] = record.trim().split('\x1f');
    if (!sha) continue;
    const pr = subject.match(/^Merge pull request #(\d+) from \S+?\/(\S+)/);
    if (pr) {
      const number = Number(pr[1]);
      const title = body.trim().split('\n')[0] || prTitles.get(number) || pr[2].replace(/^[^/]*\//, '').replace(/[-_]/g, ' ');
      const item = classify(title);
      if (!isHidden(item, title, HIDDEN_PR_TYPES)) items.push({ ...item, pr: number });
      continue;
    }
    if (parents.split(' ').length > 1 || HIDDEN_COMMITS.has(sha.slice(0, 7))) continue;
    const firstLine = subject.split('\\n')[0];
    const item = classify(firstLine);
    if (isHidden(item, firstLine)) continue;
    const squashed = item.text.match(/\s*\(#(\d+)\)$/);
    if (squashed) items.push({ ...item, text: item.text.slice(0, squashed.index), pr: Number(squashed[1]) });
    else items.push({ ...item, sha });
  }
  return items;
}

function groupItems(items) {
  return CATEGORY_ORDER.map((category) => ({ category, items: items.filter((i) => i.category === category) }))
    .filter((g) => g.items.length);
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderInlineCode(s) {
  return escapeHtml(s).replace(/`([^`]+)`/g, '<code>$1</code>');
}

const dateFmt = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const monthFmt = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' });

function buildEntries(releases) {
  const prTitles = prTitlesFromReleaseNotes(releases);
  const tags = new Set(git(['tag']).split('\n').filter(Boolean));
  const ordered = [...releases].reverse();
  const entries = ordered.map((r, idx) => {
    if (!tags.has(r.tag_name)) throw new Error(`Tag ${r.tag_name} not found locally; run git fetch --tags`);
    const prev = idx > 0 ? ordered[idx - 1].tag_name : null;
    const items = prev ? changesBetween(prev, r.tag_name, prTitles) : [];
    const name = (r.name || '').replace(r.tag_name, '').replace(/^[^\p{L}\p{N}]+/u, '').trim();
    return {
      tag: r.tag_name,
      id: r.tag_name.replace(/\./g, '-'),
      name,
      date: new Date(r.published_at),
      url: r.html_url,
      compareUrl: prev ? `${REPO_URL}/compare/${prev}...${r.tag_name}` : `${REPO_URL}/commits/${r.tag_name}`,
      initial: !prev,
      groups: groupItems(items),
    };
  });
  const latest = releases[0].tag_name;
  const unreleased = groupItems(changesBetween(latest, 'origin/main', prTitles));
  return { entries: entries.reverse(), unreleased, latest };
}

function itemLinkHtml(item) {
  if (item.pr) return ` <a class="changelog-ref" href="${REPO_URL}/pull/${item.pr}">#${item.pr}</a>`;
  return ` <a class="changelog-ref" href="${REPO_URL}/commit/${item.sha}">${item.sha.slice(0, 7)}</a>`;
}

function itemLinkMd(item) {
  if (item.pr) return ` ([#${item.pr}](${REPO_URL}/pull/${item.pr}))`;
  return ` ([${item.sha.slice(0, 7)}](${REPO_URL}/commit/${item.sha}))`;
}

function groupsHtml(groups, emptyText) {
  if (!groups.length) return `        <p class="changelog-empty">${emptyText}</p>\n`;
  return groups.map((g) => [
    `        <h3><span class="changelog-pill changelog-pill-${g.category.toLowerCase()}">${g.category}</span></h3>`,
    '        <ul class="subpage-list changelog-list">',
    ...g.items.map((i) => `          <li>${renderInlineCode(i.text)}${itemLinkHtml(i)}</li>`),
    '        </ul>',
  ].join('\n')).join('\n') + '\n';
}

function groupsMd(groups, emptyText) {
  if (!groups.length) return `${emptyText}\n`;
  return groups.map((g) => [`**${g.category}**`, '', ...g.items.map((i) => `- ${i.text}${itemLinkMd(i)}`)].join('\n')).join('\n\n') + '\n';
}

const MAINTENANCE_TEXT = 'Maintenance release with build, packaging and internal improvements.';
const INITIAL_TEXT = 'The first public release of achu.';

function renderHtml({ entries, unreleased, latest }) {
  const months = [];
  for (const e of entries) {
    const label = monthFmt.format(e.date);
    if (!months.find((m) => m.label === label)) months.push({ label, id: `month-${e.id}` });
  }
  const firstOfMonth = new Set(months.map((m) => m.id));
  const latestEntry = entries[0];
  const description = `Release notes for achu, the free open-source screenshot beautifier. ${entries.length} releases from ${monthFmt.format(entries[entries.length - 1].date)} to ${monthFmt.format(latestEntry.date)}, newest first.`;

  const cards = entries.map((e) => {
    const monthAnchor = firstOfMonth.has(`month-${e.id}`) ? `\n      <h2 class="changelog-month" id="month-${e.id}">${monthFmt.format(e.date)}</h2>` : '';
    const badges = [
      e.tag === latest ? '<span class="changelog-badge changelog-badge-latest">Latest</span>' : '',
      e.initial ? '<span class="changelog-badge">First release</span>' : '',
    ].join('');
    const body = e.initial ? `        <p>${INITIAL_TEXT}</p>\n` : groupsHtml(e.groups, MAINTENANCE_TEXT);
    return `${monthAnchor}
      <article class="subpage-card glass-panel changelog-entry" id="${e.id}">
        <header class="changelog-entry-header">
          <h3 class="changelog-version"><a href="#${e.id}">${e.tag}</a>${e.name ? ` <span class="changelog-name">${escapeHtml(e.name)}</span>` : ''}</h3>
          <div class="changelog-meta"><time datetime="${e.date.toISOString()}">${dateFmt.format(e.date)}</time>${badges}</div>
        </header>
${body}        <p class="changelog-links"><a href="${e.url}" target="_blank" rel="noopener noreferrer">Release notes &amp; downloads</a><a href="${e.compareUrl}" target="_blank" rel="noopener noreferrer">${e.initial ? 'Commits' : 'Compare changes'}</a></p>
      </article>`;
  }).join('\n');

  const unreleasedCard = unreleased.length ? `
      <article class="subpage-card glass-panel changelog-entry changelog-unreleased" id="unreleased">
        <header class="changelog-entry-header">
          <h3 class="changelog-version"><a href="#unreleased">Unreleased</a></h3>
          <div class="changelog-meta"><span class="changelog-badge">Coming in the next release</span></div>
        </header>
${groupsHtml(unreleased, '')}        <p class="changelog-links"><a href="${REPO_URL}/compare/${latest}...main" target="_blank" rel="noopener noreferrer">Compare with ${latest}</a></p>
      </article>
` : '';

  return `<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Changelog - achu Release Notes</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${SITE_URL}/changelog">
  <link rel="alternate" type="text/markdown" href="${SITE_URL}/changelog" title="Markdown version of the achu changelog">
  <link rel="alternate" type="application/atom+xml" href="${REPO_URL}/releases.atom" title="achu releases (Atom)">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="achu">
  <meta property="og:url" content="${SITE_URL}/changelog">
  <meta property="og:title" content="achu Changelog - Release Notes">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${SITE_URL}/assets/gallery.png">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/icon-32.png">
  <meta name="theme-color" content="#b2ff59">
  <link rel="stylesheet" href="/css/style.css">
  <link rel="stylesheet" href="/css/subpage.css">
  <link rel="stylesheet" href="/css/changelog.css">
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "url": "${SITE_URL}/changelog",
    "name": "achu Changelog",
    "description": "${escapeHtml(description)}",
    "dateModified": "${latestEntry.date.toISOString()}",
    "about": {
      "@type": "SoftwareApplication",
      "name": "achu",
      "softwareVersion": "${latest}",
      "applicationCategory": "MultimediaApplication",
      "operatingSystem": "Windows, macOS, Linux",
      "downloadUrl": "${REPO_URL}/releases/latest"
    }
  }
  </script>
</head>

<body>
  <div class="ambient-glow-wrapper" aria-hidden="true">
    <div class="ambient-glow glow-1"></div>
    <div class="ambient-glow glow-2"></div>
  </div>

  <header class="navbar">
    <div class="navbar-container">
      <a href="/" class="brand" aria-label="achu Homepage">
        <img class="brand-logo" src="/assets/logo.svg" alt="achu Logo" width="32" height="32" />
        <span class="brand-name">achu</span>
      </a>
      <nav class="nav-menu" role="navigation">
        <a href="/#install" class="nav-link">Install</a>
        <a href="/#features" class="nav-link">Features</a>
        <a href="/changelog" class="nav-link" aria-current="page">Changelog</a>
        <a href="/about" class="nav-link">About</a>
        <a href="/contact" class="nav-link">Contact</a>
        <a href="/privacy" class="nav-link">Privacy</a>
      </nav>
    </div>
  </header>

  <main class="subpage-main">
    <section class="subpage-hero">
      <span class="section-tag">Changelog</span>
      <h1 class="subpage-title">What&rsquo;s new in achu</h1>
      <p class="subpage-lead">
        Every achu release, newest first. Each entry lists the new features, improvements and fixes it shipped, with links to the pull requests and downloads on GitHub.
      </p>
      <div class="subpage-meta">
        <span>Latest: <strong>${latest}</strong> (${dateFmt.format(latestEntry.date)})</span>
        <span>${entries.length} releases</span>
      </div>
      <div class="subpage-actions">
        <a href="${REPO_URL}/releases/latest" class="btn-primary" target="_blank" rel="noopener noreferrer">Download ${latest}</a>
        <a href="${REPO_URL}/releases" class="btn-secondary" target="_blank" rel="noopener noreferrer">All releases on GitHub</a>
      </div>
      <nav class="changelog-months" aria-label="Jump to month">
${months.map((m) => `        <a href="#${m.id}">${m.label}</a>`).join('\n')}
      </nav>
    </section>

    <section class="subpage-content changelog">
${unreleasedCard}${cards}
    </section>
  </main>

  <footer>
    <div class="footer-top">
      <div>
        <a href="/" class="brand" aria-label="achu Homepage">
          <img class="brand-logo" src="/assets/logo.svg" alt="achu Logo" width="24" height="24" />
          <span class="brand-name">achu</span>
        </a>
        <p class="footer-desc">Free open-source screenshot beautifier for Windows, macOS, and Linux.</p>
      </div>
      <div class="footer-links">
        <a href="/changelog" class="footer-link">Changelog</a>
        <a href="/about" class="footer-link">About</a>
        <a href="/contact" class="footer-link">Contact</a>
        <a href="/privacy" class="footer-link">Privacy</a>
        <a href="${REPO_URL}" target="_blank" rel="noopener noreferrer" class="footer-link">GitHub</a>
        <a href="https://buymeacoffee.com/qainsights" target="_blank" rel="noopener noreferrer" class="footer-link">Buy Me a Coffee</a>
      </div>
    </div>
    <div class="footer-bottom">
      <span>&copy; 2026 achu. Released under the MIT License.</span>
      <span class="footer-meaning">achu (அச்சு) means 'print' or 'mold' in Tamil.</span>
    </div>
  </footer>
</body>

</html>
`;
}

function renderMd({ entries, unreleased, latest }) {
  const lines = [
    '# achu Changelog',
    '',
    `Canonical URL: ${SITE_URL}/changelog`,
    '',
    `Every achu release, newest first. Latest release: **${latest}** (${dateFmt.format(entries[0].date)}). Downloads: ${REPO_URL}/releases`,
    '',
  ];
  if (unreleased.length) {
    lines.push('## Unreleased', '', 'Merged into `main` and coming in the next release.', '', groupsMd(unreleased, ''));
  }
  for (const e of entries) {
    lines.push(`## ${e.tag}${e.name ? ` - ${e.name}` : ''} (${dateFmt.format(e.date)})`, '');
    lines.push(e.initial ? `${INITIAL_TEXT}\n` : groupsMd(e.groups, MAINTENANCE_TEXT));
    lines.push(`Release notes and downloads: ${e.url}`, '');
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

async function main() {
  const releases = await fetchReleases();
  if (!releases.length) throw new Error('No published releases found');
  const data = buildEntries(releases);
  fs.writeFileSync(path.join(DOCS_DIR, 'changelog.html'), renderHtml(data));
  fs.writeFileSync(path.join(DOCS_DIR, 'changelog.md'), renderMd(data));
  console.log(`Wrote changelog with ${data.entries.length} releases (latest ${data.latest}).`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
