import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Clinical Precision Literal Color & Glyph Gate', () => {
  it('elimina 100% dos hex literais, cores Tailwind hardcoded e glifos ➔/× em src/ fora de tokens.ts e index.css', () => {
    const srcRoot = path.resolve(__dirname, '../../src');
    const allowedHexFiles = new Set([
      path.join(srcRoot, 'styles', 'tokens.ts'),
      path.join(srcRoot, 'index.css')
    ]);

    const walk = (dir) => {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const files = [];
      for (const entry of entries) {
        if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          files.push(...walk(full));
        } else if (/\.(ts|tsx|css)$/.test(entry.name)) {
          files.push(full);
        }
      }
      return files;
    };

    const hexRegex = /#[0-9a-fA-F]{3,8}\b/g;
    const twColorRegex =
      /\b(?:bg|text|border|ring|fill|stroke|from|via|to|decoration|divide|accent)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)(?:-[0-9]{2,3})?(?:\/[0-9]{1,3})?\b/g;
    const glyphRegex = /[➔×]/g;

    const hexViolations = [];
    const twViolations = [];
    const glyphViolations = [];

    for (const file of walk(srcRoot)) {
      const content = fs.readFileSync(file, 'utf8');
      const rel = path.relative(srcRoot, file);
      if (!allowedHexFiles.has(file)) {
        const hexMatches = content.match(hexRegex);
        if (hexMatches) hexViolations.push(`${rel}: ${hexMatches.join(', ')}`);
      }
      const twMatches = content.match(twColorRegex);
      if (twMatches) twViolations.push(`${rel}: ${twMatches.join(', ')}`);
      const glyphMatches = content.match(glyphRegex);
      if (glyphMatches) glyphViolations.push(`${rel}: ${glyphMatches.join(', ')}`);
    }

    expect(hexViolations).toEqual([]);
    expect(twViolations).toEqual([]);
    expect(glyphViolations).toEqual([]);
  });
});
