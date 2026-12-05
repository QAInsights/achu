import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const DOCS_DIR = path.resolve(__dirname, '../docs');

interface RouteCondition {
  type: 'header';
  key: string;
  value?: string;
}

interface VercelRoute {
  handle?: 'filesystem';
  src?: string;
  dest?: string;
  status?: number;
  headers?: Record<string, string>;
  has?: RouteCondition[];
  continue?: boolean;
}

interface VercelConfig {
  routes: VercelRoute[];
}

interface SimulatedResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
  filePath: string;
}

function readDocsFile(relativePath: string): string {
  return fs.readFileSync(path.join(DOCS_DIR, relativePath), 'utf8');
}

function stripHtmlToVisibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesConditions(
  has: RouteCondition[] | undefined,
  requestHeaders: Record<string, string>
): boolean {
  if (!has || has.length === 0) return true;
  const normalized = Object.fromEntries(
    Object.entries(requestHeaders).map(([k, v]) => [k.toLowerCase(), v])
  );
  return has.every((cond) => {
    const headerValue = normalized[cond.key.toLowerCase()];
    if (headerValue === undefined) return false;
    if (!cond.value) return true;
    return new RegExp(cond.value).test(headerValue);
  });
}

function resolveFilesystemFile(urlPath: string): string | null {
  const clean = urlPath.replace(/^\/+/, '');
  const candidate = clean === '' ? 'index.html' : clean;
  const full = path.join(DOCS_DIR, candidate);
  if (fs.existsSync(full) && fs.statSync(full).isFile()) {
    return candidate;
  }
  return null;
}

function defaultContentType(filePath: string): string {
  if (filePath.endsWith('.html')) return 'text/html; charset=utf-8';
  if (filePath.endsWith('.md')) return 'text/markdown; charset=utf-8';
  if (filePath.endsWith('.xml')) return 'application/xml; charset=utf-8';
  if (filePath.endsWith('.txt')) return 'text/plain; charset=utf-8';
  return 'application/octet-stream';
}

function simulateVercelRequest(
  routes: VercelRoute[],
  urlPath: string,
  requestHeaders: Record<string, string> = {}
): SimulatedResponse {
  const responseHeaders: Record<string, string> = {};
  let currentPath = urlPath;

  for (const route of routes) {
    if (route.handle === 'filesystem') {
      const fsFile = resolveFilesystemFile(currentPath);
      if (fsFile) {
        const headers = {
          'Content-Type': defaultContentType(fsFile),
          ...responseHeaders,
        };
        return {
          status: 200,
          headers,
          body: readDocsFile(fsFile),
          filePath: fsFile,
        };
      }
      continue;
    }

    if (!route.src) continue;
    const regex = new RegExp(route.src);
    if (!regex.test(currentPath)) continue;
    if (!matchesConditions(route.has, requestHeaders)) continue;

    if (route.headers) {
      Object.assign(responseHeaders, route.headers);
    }

    if (route.dest) {
      currentPath = route.dest;
    }

    if (!route.continue) {
      const targetFile = resolveFilesystemFile(currentPath);
      if (!targetFile) {
        throw new Error(`Route destination not found on disk: ${currentPath}`);
      }
      const headers = {
        'Content-Type': defaultContentType(targetFile),
        ...responseHeaders,
      };
      return {
        status: route.status ?? 200,
        headers,
        body: readDocsFile(targetFile),
        filePath: targetFile,
      };
    }
  }

  return {
    status: 404,
    headers: responseHeaders,
    body: 'NOT_FOUND',
    filePath: '',
  };
}

describe('achu.app agent readiness', () => {
  const vercelConfig = JSON.parse(readDocsFile('vercel.json')) as VercelConfig;

  describe('1. Agent-friendly 404s', () => {
    it('returns 404 with Markdown body, Content-Type: text/markdown, Vary: Accept, and doc links', () => {
      const res = simulateVercelRequest(
        vercelConfig.routes,
        '/__ora-404-probe-t2topr5x',
        { Accept: 'text/markdown' }
      );

      expect(res.status).toBe(404);
      expect(res.headers['Content-Type']).toContain('text/markdown');
      expect(res.headers['Vary']).toContain('Accept');
      expect(res.body.trim().length).toBeGreaterThanOrEqual(20);
      expect(res.body).toContain('https://www.achu.app/llms.txt');
      expect(res.body).toContain('https://www.achu.app/sitemap.xml');
    });

    it('returns 404 with HTML page and Vary: Accept for browser requests', () => {
      const res = simulateVercelRequest(
        vercelConfig.routes,
        '/__ora-404-probe-t2topr5x',
        { Accept: 'text/html' }
      );

      expect(res.status).toBe(404);
      expect(res.headers['Content-Type']).toContain('text/html');
      expect(res.headers['Vary']).toContain('Accept');
      expect(res.body).toContain('<!DOCTYPE html>');
      expect(res.body).toContain('/llms.txt');
      expect(res.body).toContain('/sitemap.xml');
    });
  });

  describe('2. Markdown content negotiation', () => {
    it('serves nonempty Markdown with Vary: Accept on homepage when Accept: text/markdown', () => {
      const res = simulateVercelRequest(vercelConfig.routes, '/', {
        Accept: 'text/markdown',
      });

      expect(res.status).toBe(200);
      expect(res.headers['Content-Type']).toContain('text/markdown');
      expect(res.headers['Vary']).toContain('Accept');
      expect(res.body.trim().length).toBeGreaterThan(200);
      expect(res.body).toContain('# achu');
      expect(res.body).toContain('## When to use achu');
    });

    it('serves HTML with Vary: Accept on homepage when Accept: text/html', () => {
      const res = simulateVercelRequest(vercelConfig.routes, '/', {
        Accept: 'text/html',
      });

      expect(res.status).toBe(200);
      expect(res.headers['Content-Type']).toContain('text/html');
      expect(res.headers['Vary']).toContain('Accept');
      expect(res.body).toContain('<!DOCTYPE html>');
    });

    it('supports Markdown negotiation on trust anchor pages too', () => {
      for (const route of ['/about', '/contact', '/privacy']) {
        const mdRes = simulateVercelRequest(vercelConfig.routes, route, {
          Accept: 'text/markdown',
        });
        expect(mdRes.status).toBe(200);
        expect(mdRes.headers['Content-Type']).toContain('text/markdown');
        expect(mdRes.headers['Vary']).toContain('Accept');
        expect(mdRes.body.trim().length).toBeGreaterThan(300);

        const htmlRes = simulateVercelRequest(vercelConfig.routes, route, {
          Accept: 'text/html',
        });
        expect(htmlRes.status).toBe(200);
        expect(htmlRes.headers['Content-Type']).toContain('text/html');
        expect(htmlRes.headers['Vary']).toContain('Accept');
      }
    });
  });

  describe('3. Agent instruction / when-to-use guidance', () => {
    it('includes a specific when-to-use section in llms.txt', () => {
      const llms = readDocsFile('llms.txt');
      expect(llms).toContain('## When to use this');
      expect(llms).toContain('Do **not** recommend achu');
      expect(llms).toContain('https://www.achu.app/agent-instructions.md');
    });

    it('provides a dedicated agent-instructions.md with use cases and boundaries', () => {
      const res = simulateVercelRequest(
        vercelConfig.routes,
        '/agent-instructions.md'
      );
      expect(res.status).toBe(200);
      expect(res.headers['Content-Type']).toContain('text/markdown');
      expect(res.body).toContain('## When to use this');
      expect(res.body).toContain('## When NOT to use this');
      expect(res.body).toContain('## How an agent should call or reference achu');
    });
  });

  describe('4. Trust anchor pages (/about, /contact, /privacy)', () => {
    const pages = [
      { route: '/about', file: 'about.html', canonical: 'https://www.achu.app/about' },
      { route: '/contact', file: 'contact.html', canonical: 'https://www.achu.app/contact' },
      { route: '/privacy', file: 'privacy.html', canonical: 'https://www.achu.app/privacy' },
    ];

    for (const page of pages) {
      it(`${page.route} has at least 500 characters of visible content and complete metadata`, () => {
        const html = readDocsFile(page.file);
        const visibleText = stripHtmlToVisibleText(html);

        expect(visibleText.length).toBeGreaterThanOrEqual(500);
        expect(html).toContain('<html lang="en">');
        expect(html).toContain(`<link rel="canonical" href="${page.canonical}">`);
        expect(html).toContain('<meta property="og:type" content="website">');
        expect(html).toContain(
          '<meta property="og:image" content="https://www.achu.app/assets/gallery.png">'
        );

        const ldMatch = html.match(
          /<script type="application\/ld\+json">([\s\S]*?)<\/script>/
        );
        expect(ldMatch).not.toBeNull();
        expect(() => JSON.parse(ldMatch![1])).not.toThrow();
      });
    }

    it('links trust anchor pages from homepage footer and sitemap.xml', () => {
      const indexHtml = readDocsFile('index.html');
      const sitemap = readDocsFile('sitemap.xml');

      expect(indexHtml).toContain('href="/about"');
      expect(indexHtml).toContain('href="/contact"');
      expect(indexHtml).toContain('href="/privacy"');

      expect(sitemap).toContain('<loc>https://www.achu.app/</loc>');
      expect(sitemap).toContain('<loc>https://www.achu.app/about</loc>');
      expect(sitemap).toContain('<loc>https://www.achu.app/contact</loc>');
      expect(sitemap).toContain('<loc>https://www.achu.app/privacy</loc>');
      expect(sitemap).toContain('<loc>https://www.achu.app/agent-instructions.md</loc>');
    });
  });

  describe('5. Homepage metadata completeness', () => {
    it('has all four required metadata signals aligned with www.achu.app', () => {
      const html = readDocsFile('index.html');
      const robots = readDocsFile('robots.txt');

      expect(html).toContain('<html lang="en">');
      expect(html).toContain('<link rel="canonical" href="https://www.achu.app/">');
      expect(html).toContain('<meta property="og:type" content="website">');
      expect(html).toContain(
        '<meta property="og:image" content="https://www.achu.app/assets/gallery.png">'
      );
      expect(robots).toContain('Sitemap: https://www.achu.app/sitemap.xml');

      const ldMatch = html.match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/
      );
      expect(ldMatch).not.toBeNull();
      expect(() => JSON.parse(ldMatch![1])).not.toThrow();
    });
  });
});
