// Zero-dependency static server for local use: `npm start` -> http://localhost:5173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const allowed = [/^\/index\.html$/, /^\/styles\.css$/, /^\/src\/[\w.-]+\.js$/, /^\/data\/startups\.json$/, /^\/data\/demo-cv\.txt$/];
const port = Number(process.env.PORT) || 5173;

createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  const safe = normalize(p);
  if (safe.includes('..') || !allowed.some((r) => r.test(safe))) { res.writeHead(404).end('Not found'); return; }
  try {
    const body = await readFile(join(root, safe));
    res.writeHead(200, { 'Content-Type': types[extname(safe)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end('Not found'); }
}).listen(port, () => console.log(`FounderSignal on http://localhost:${port}`));
