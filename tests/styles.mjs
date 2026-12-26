// Does the browser understand every line of CSS? A misspelled value is otherwise ignored without a word.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch } from './browser.mjs';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const { tv, check, finish } = await launch('styles');
const wrong = [];
for (const file of fs.readdirSync(src, { recursive: true }).filter((file) => /\.(js|css|html)$/.test(file))) {
  const declarations = [];
  const text = fs.readFileSync(src + file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const blocks = file.endsWith('.js')
    ? [...text.matchAll(/<style>([\s\S]*?)<\/style>|\.textContent = `([^`]*\{[^`]*)`/g)].map((m) => m[1] || m[2])
    : [text];
  for (const block of blocks)
    for (const [, body] of block.matchAll(/\{([^{}]*)\}/g))
      for (const line of body.split(/;(?![^(]*\))/)) {
        const [, property, value] = /^\s*([a-z-]+)\s*:\s*([\s\S]+?)\s*$/.exec(line) || [];
        if (property && !value.includes('$') && property !== '-webkit-touch-callout')
          // only iOS knows that one
          declarations.push([property, value.replace(/\s*!important$/, '')]);
      }
  const bad = await tv.evaluate(
    (list) => list.filter(([property, value]) => !property.startsWith('--') && !CSS.supports(property, value)),
    declarations,
  );
  for (const [property, value] of bad) wrong.push(`${file}: ${property}: ${value}`);
}
check('the browser understands all styles', !wrong.length, wrong);
await finish();
