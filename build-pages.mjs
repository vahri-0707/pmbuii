import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { programs } from './src/programs.js';

const basePath = (process.env.PAGES_BASE_PATH || '').replace(/\/$/, '');
if (basePath && !/^(\/[\w.-]+)+$/.test(basePath)) {
  throw new Error('PAGES_BASE_PATH harus berupa path, misalnya /pmbuii.');
}
const project = new URL('./', import.meta.url);
const dist = new URL('./dist/', project);
const routes = JSON.parse(await readFile(new URL('design/routes.json', project), 'utf8'));
const paths = new Set([
  ...routes.map(([, path]) => path),
  ...Object.keys(programs).map(slug => '/program-studi/' + slug),
  '/portal',
  '/gateway',
  '/gateway/state'
]);

const template = await readFile(new URL('index.html', project), 'utf8');
const html = template.replaceAll('"/src/', '"' + basePath + '/src/');
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
await Promise.all([
  cp(new URL('src/', project), new URL('src/', dist), { recursive: true }),
  cp(new URL('design/', project), new URL('design/', dist), { recursive: true }),
  cp(new URL('public/assets/', project), new URL('assets/', dist), { recursive: true }),
  writeFile(new URL('.nojekyll', dist), '')
]);

// Keep the installed font lookup without publishing macOS font files.
const css = new URL('src/style.css', dist);
const stylesheet = await readFile(css, 'utf8');
await writeFile(css, stylesheet.replace(/, url\("\/fonts\/rounded-[a-z]+\.otf"\) format\("opentype"\)/g, ''));

await Promise.all([...paths].map(async path => {
  const directory = new URL('.' + path.replace(/\/?$/, '/'), dist);
  await mkdir(directory, { recursive: true });
  await writeFile(new URL('index.html', directory), html);
}));
console.log(paths.size + ' halaman statis siap di dist/ untuk ' + (basePath || '/'));
