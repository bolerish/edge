import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import subsetFont from 'subset-font';

/** Writes both weights to `destination` and maps each source URL to its subset URL. */
export async function subsetCjkFonts(file: string, text: string, destination: string) {
  const urls = new Map<string, string>();
  for (const weight of ['regular', 'bold']) {
    const source = await readFile(resolve(`fonts/${file}-${weight}.woff2`));
    const subset = await subsetFont(source, printableAscii + text, {
      targetFormat: 'woff2',
      keepFeatures,
      preserveNameIds: licenseNameIds,
    });
    // A new name for new content keeps a cached subset from hiding new characters.
    const hash = createHash('sha256').update(subset).digest('hex').slice(0, 12);
    const url = `/fonts/${file}-${weight}.${hash}.woff2`;
    await writeFile(resolve(destination, `.${url}`), subset);
    urls.set(`/fonts/${file}-${weight}.woff2`, url);
    console.log(`Subset ${file}-${weight}: ${source.length} -> ${subset.length} bytes.`);
  }
  return urls;
}

// Constant, so that ASCII in hashed asset names does not change the subset between builds.
const printableAscii = String.fromCharCode(...Array.from({ length: 95 }, (_, index) => 32 + index));
// Features that browsers apply without CSS. `halt` also trims the space around full-width
// punctuation (text-spacing-trim).
const keepFeatures = ['calt', 'ccmp', 'kern', 'liga', 'locl', 'halt'];
// Trademark, license description and license URL.
const licenseNameIds = [7, 13, 14];
