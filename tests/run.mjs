// Runs the tests:  npm test            all of them
//                  npm test -- tennis  only those with "tennis" in their name
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(HERE, '..', '.debug-build');
const AT_ONCE = Number(process.env.JOBS) || 3; // every test runs a 3D game, more at once would falsify the timing
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
};

const server = http.createServer((request, response) => {
  const file = path.join(WEB, decodeURIComponent(new URL(request.url, 'http://x').pathname));
  if (!file.startsWith(WEB) || !fs.existsSync(file) || !fs.statSync(file).isFile())
    return response.writeHead(404).end();
  const size = fs.statSync(file).size;
  const range = /bytes=(\d+)-(\d*)/.exec(request.headers.range || '');
  const start = range ? Number(range[1]) : 0;
  const end = range && range[2] ? Number(range[2]) : size - 1;
  const headers = {
    'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
    'Content-Length': end - start + 1,
    'Accept-Ranges': 'bytes',
  };
  if (range) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  response.writeHead(range ? 206 : 200, headers);
  fs.createReadStream(file, { start, end })
    .pipe(response)
    .on('error', () => {});
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

const wanted = process.argv.slice(2);
const waiting = fs
  .readdirSync(HERE)
  .filter((file) => file.endsWith('.mjs') && !['run.mjs', 'browser.mjs'].includes(file))
  .map((file) => path.basename(file, '.mjs'))
  .filter((name) => !wanted.length || wanted.some((part) => name.includes(part)));
const failed = [];

const run = (name) =>
  new Promise((resolve) => {
    const env = { ...process.env, CONSOLE_URL: `http://127.0.0.1:${server.address().port}/` };
    const child = spawn(process.execPath, [path.join(HERE, `${name}.mjs`)], { env });
    let output = '';
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));
    child.on('close', (code) => {
      console.log(`${code ? 'FAILED' : 'passed'}  ${name}\n${output}`);
      if (code) failed.push(name);
      resolve();
    });
  });
const worker = async () => {
  while (waiting.length) await run(waiting.shift());
};
await Promise.all(Array.from({ length: AT_ONCE }, worker));
server.close();
console.log(failed.length ? `Failed: ${failed.join(', ')}` : 'All tests passed');
process.exit(failed.length ? 1 : 0);
