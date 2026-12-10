/**
 * Inter's files as the build ships them: each named by its content (`inter-variable-<hash>.woff2`). The integration
 * serves them under a path no update changes (`/fluvy-frontend/fonts/`, `custom_components/fluvy/frontend.py`), cached
 * for a year as immutable, so a device downloads a face again only when its file changed. `vite.config.ts` tells the
 * entry these names, `finish.mjs` writes the files under them and `tools/release/check.mjs --release` finds them there.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Where the faces are kept, by their plain names (`@fluvy/fonts`: `packages/core/src/fonts.ts` asks for them by these). */
export const FONT_FILES = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'fonts',
  'files',
);

/** The licence that travels with them, under its own name. */
export const LICENCE = 'OFL-Inter.txt';

/** A face's name in the build: its plain name and the first eight hex digits of its content's SHA-256. */
export const builtName = (file, data) =>
  file.replace(/\.woff2$/, `-${createHash('sha256').update(data).digest('hex').slice(0, 8)}.woff2`);

/** Every face the build ships (each one `@fluvy/fonts` keeps), its name in the build by its plain name. */
export const builtNames = () =>
  Object.fromEntries(
    readdirSync(FONT_FILES)
      .filter((file) => file.endsWith('.woff2'))
      .map((file) => [file, builtName(file, readFileSync(join(FONT_FILES, file)))]),
  );
