import { cp, mkdir } from 'node:fs/promises';

// Publish the browser build as static assets for both the local server and Pages.
const source = new URL('./node_modules/pdfjs-dist/', import.meta.url);
const target = new URL('./public/assets/pdfjs/', import.meta.url);
await mkdir(target, { recursive: true });
await Promise.all([
  ...['pdf', 'pdf.worker'].map(name =>
    cp(new URL('legacy/build/' + name + '.min.mjs', source), new URL(name + '.js', target))),
  ...['LICENSE', 'cmaps', 'iccs', 'standard_fonts', 'wasm'].map(name =>
    cp(new URL(name, source), new URL(name, target), { recursive: true }))
]);
