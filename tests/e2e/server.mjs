// Minimal static file server for e2e fixtures. No dependencies.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname, normalize } from 'node:path';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
const PORT = 5199;

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

createServer(async (req, res) => {
  try {
    const urlPath = normalize(decodeURIComponent((req.url ?? '/').split('?')[0]));
    const file = join(dir, urlPath === '/' ? 'native.html' : urlPath);
    if (!file.startsWith(dir)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(PORT, () => {
  console.log(`fixture server on http://localhost:${PORT}`);
});
