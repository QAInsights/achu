import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const rendererDir = join(process.cwd(), 'src', 'renderer');
const css = readFileSync(join(rendererDir, 'index.css'), 'utf8');
const cssSelectors = new Set(css.split(/\r?\n/).map((line) => line.trim()));
const utilityTokenPattern = /^(w|h)-\d+(\.\d+)?$|^animate-spin$|^text-accent$/;

function getTsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = join(dir, entry.name);
    if (entry.isDirectory()) return getTsxFiles(entryPath);
    return entry.isFile() && entry.name.endsWith('.tsx') ? [entryPath] : [];
  });
}

describe('icon utility classes', () => {
  it('defines CSS selectors for utility classes used in renderer TSX', () => {
    const tokens = new Set<string>();

    for (const file of getTsxFiles(rendererDir)) {
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(/className="([^"]*)"|className=\{`([\s\S]*?)`\}/g)) {
        for (const token of (match[1] ?? match[2]).split(/\s+/)) {
          if (utilityTokenPattern.test(token)) tokens.add(token);
        }
      }
    }

    expect(tokens.size).toBeGreaterThan(0);
    for (const token of tokens) {
      const selector = `.${token.replace(/\./g, '\\.')}`;
      expect([...cssSelectors].some((rule) => rule.startsWith(`${selector} {`))).toBe(true);
    }
  });
});
