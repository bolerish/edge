import { readFile, writeFile, mkdir, symlink, readlink, unlink, readdir } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { subsetCjkFonts } from './subset-cjk-fonts.ts';
const modulesPath = resolve('../.private/docs-ssr/node_modules');
const modulesTarget = relative(dirname(modulesPath), resolve('node_modules'));
// Relative links survive moving the checkout; replace only the generated symlink.
try {
  if ((await readlink(modulesPath)) !== modulesTarget) await unlink(modulesPath);
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
}
await symlink(modulesTarget, modulesPath, 'dir').catch((error: unknown) => {
  if (!(error instanceof Error && 'code' in error && error.code === 'EEXIST')) throw error;
});
const serverUrl = new URL('../../.private/docs-ssr/entry-server.js', import.meta.url);
const {
  renderDocument,
  publicPaths,
  renderAgentDocuments,
  cjkFonts,
  localeFromPath,
}: typeof import('../src/entry-server.js') = await import(serverUrl.href);
const destination = resolve('dist');
const template = await readFile(resolve(destination, 'index.html'), 'utf8');
if ([...template.matchAll(/<title>[^<]*<\/title>/g)].length !== 1)
  throw new Error('Expected one template title');
if (!template.includes('<!--app-html-->')) throw new Error('Missing prerender placeholder');
const documents = new Map(publicPaths.map((path) => [path, renderDocument(template, path)]));
// Text that a component contains and renders only in the browser, such as the language names.
const sourceFiles = (await readdir('src', { recursive: true })).filter(
  (file) => /\.tsx?$/.test(file) && !file.includes('.test.') && !file.startsWith('paraglide'),
);
const sourceText = (
  await Promise.all(sourceFiles.map((file) => readFile(resolve('src', file), 'utf8')))
).join('');
for (const [locale, font] of Object.entries(cjkFonts)) {
  const localized = [...documents].filter(([path]) => localeFromPath(path) === locale);
  // Dialogs and search results render only in the browser, so their text comes from the catalog.
  const text = [
    ...localized.map(([, html]) => html),
    await readFile(resolve(`messages/${locale}.json`), 'utf8'),
    sourceText,
  ].join('');
  const subsetUrls = await subsetCjkFonts(font.file, text, destination);
  for (const [path, html] of localized) {
    let output = html;
    for (const [url, subsetUrl] of subsetUrls) output = output.replaceAll(url, subsetUrl);
    documents.set(path, output);
  }
}
for (const [path, output] of documents) {
  const directory = resolve(destination, `.${path}`);
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, 'index.html'), output);
}
await writeFile(resolve(destination, '404.html'), renderDocument(template, '/404/'));
console.log(`Prerendered ${publicPaths.length} public pages.`);

await writeFile(resolve(destination, 'routes.json'), JSON.stringify(publicPaths));

const { version }: { version: string } = JSON.parse(
  await readFile(resolve('../packages/react/package.json'), 'utf8'),
);
for (const [path, body] of renderAgentDocuments(version)) {
  const file = resolve(destination, `.${path}`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, body);
}
