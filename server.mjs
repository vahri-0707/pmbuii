import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2'
};

const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const font = pathname.match(/^\/fonts\/rounded-(regular|medium|semibold|bold)\.otf$/);
    if (font) {
      const weight = font[1][0].toUpperCase() + font[1].slice(1);
      const source = '/Library/Fonts/SF-Pro-Rounded-' + weight + '.otf';
      const { size } = await stat(source);
      res.writeHead(200, { 'Content-Type': 'font/otf', 'Content-Length': size });
      if (req.method === 'HEAD') res.end();
      else createReadStream(source).pipe(res);
      return;
    }
    const relative = pathname.startsWith('/assets/') ? 'public/' + pathname.slice(1) : pathname.slice(1);
    const target = resolve(root, extname(relative) ? relative : 'index.html');
    if (!target.startsWith(resolve(root) + sep)) {
      res.writeHead(403).end();
      return;
    }
    const info = await stat(target);
    if (!info.isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': types[extname(target)] ?? 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') res.end();
    else createReadStream(target).pipe(res);
  } catch {
    res.writeHead(404).end('Halaman tidak ditemukan.');
  }
});

const port = Number(process.env.PMB_PORT || 5173);
server.listen(port, '127.0.0.1', () => console.log('PMB UII berjalan di http://localhost:' + port));
