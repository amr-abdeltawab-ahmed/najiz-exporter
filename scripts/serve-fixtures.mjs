// Serves the mock pages for the fixtures build on http://localhost:4173.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const root = new URL('../tests/fixtures/', import.meta.url);

createServer(async (request, response) => {
  const name = new URL(request.url, 'http://localhost').pathname.slice(1) || 'index.html';
  try {
    if (!/^[\w-]+\.html$/.test(name)) throw new Error('Not a fixture');
    const body = await readFile(new URL(name, root));
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(body);
  } catch {
    response.writeHead(404).end('Not found');
  }
}).listen(4173, 'localhost', () => console.log('Fixtures: http://localhost:4173'));
