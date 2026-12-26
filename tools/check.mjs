// Quick checks without a browser: every text key that is used exists, nothing is left over, all languages are complete,
// and every game folder has what the console expects.
//
//   node tools/check.mjs
import { parse } from '@babel/parser';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const problems = [];
const report = (where, what) => problems.push(`${path.relative(SRC, where)}: ${what}`);

const filesIn = (folder) =>
  !fs.existsSync(folder)
    ? []
    : fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
        const file = path.join(folder, entry.name);
        return entry.isDirectory() ? filesIn(file) : [file];
      });

/** { 'menu.play': 'Spielen' }: plural forms and lists count as one text */
function flatten(tree, prefix = '') {
  const texts = {};
  for (const [key, value] of Object.entries(tree)) {
    const isText = typeof value === 'string' || Array.isArray(value) || 'other' in value;
    if (isText) texts[prefix + key] = value;
    else Object.assign(texts, flatten(value, `${prefix}${key}.`));
  }
  return texts;
}

/** Visits every node of a syntax tree */
function walk(node, visit) {
  if (!node || typeof node.type !== 'string') return;
  visit(node);
  for (const value of Object.values(node))
    if (Array.isArray(value)) value.forEach((item) => walk(item, visit));
    else if (value && typeof value === 'object') walk(value, visit);
}

/** Keys used in the code. t(`scares.${kind}`) uses all keys that match the pattern scares.* */
function usedKeys(files) {
  const used = [];
  const collect = (node, file) => {
    if (node.type === 'StringLiteral') used.push({ file, key: node.value });
    else if (node.type === 'TemplateLiteral') used.push({ file, pattern: node.quasis.map((part) => part.value.raw) });
    else if (node.type === 'ConditionalExpression')
      [node.consequent, node.alternate].forEach((side) => collect(side, file));
  };
  for (const file of files) {
    const code = fs.readFileSync(file, 'utf8');
    if (file.endsWith('.html'))
      for (const [, key] of code.matchAll(/ data-t[a-z-]*="([^"]+)"/g)) used.push({ file, key });
    if (file.endsWith('.js'))
      walk(parse(code, { sourceType: 'module' }).program, (node) => {
        if (node.type === 'CallExpression' && node.callee.name === 't' && node.arguments[0])
          collect(node.arguments[0], file);
      });
  }
  return used;
}

function checkTexts(owner, folders, extra = {}) {
  const folder = path.join(owner, 'locales');
  const packs = Object.fromEntries(
    filesIn(folder).map((file) => [path.basename(file, '.json'), flatten(JSON.parse(fs.readFileSync(file, 'utf8')))]),
  );
  if (!packs.de) return report(owner, 'locales/de.json is missing');
  const known = { ...packs.de, ...extra };
  const seen = new Set();
  for (const { file, key, pattern } of usedKeys(folders.flatMap(filesIn))) {
    const parts = pattern?.map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const matches = key
      ? Object.keys(known).filter((name) => name === key)
      : Object.keys(known).filter((name) => new RegExp(`^${parts.join('[^.]+')}$`).test(name));
    if (!matches.length)
      report(file, `the text "${key ?? pattern.join('*')}" is not in ${path.relative(SRC, folder)}/de.json`);
    matches.forEach((name) => seen.add(name));
  }
  for (const name of Object.keys(packs.de))
    if (!seen.has(name) && !name.startsWith('info.')) report(path.join(folder, 'de.json'), `"${name}" is not used`);
  for (const [language, texts] of Object.entries(packs))
    for (const name of new Set([...Object.keys(packs.de), ...Object.keys(texts)]))
      if (!(name in texts) || !(name in packs.de))
        report(path.join(folder, `${language}.json`), `"${name}" exists in only one language`);
  return packs.de;
}

const gamesFolder = path.join(SRC, 'games');
const menuTexts = {};
for (const id of fs.readdirSync(gamesFolder)) {
  const folder = path.join(gamesFolder, id);
  if (!fs.statSync(folder).isDirectory()) continue;
  const texts =
    checkTexts(
      folder,
      ['tv', 'phone', 'guest', 'shared'].map((page) => path.join(folder, page)),
    ) || {};
  for (const [name, text] of Object.entries(texts))
    if (name.startsWith('info.')) menuTexts[`games.${id}.${name.slice(5)}`] = text;
  for (const name of ['info.name', 'info.text', 'info.tags'])
    if (!texts[name]) report(folder, `the text "${name}" for the start screen is missing`);
  if (!fs.existsSync(path.join(folder, 'manifest.js'))) report(folder, 'manifest.js is missing');
  for (const picture of ['tile.jpg', 'preview.jpg'])
    if (!id.startsWith('_') && !fs.existsSync(path.join(folder, 'public', picture)))
      report(folder, `public/${picture} is missing`);
}
checkTexts(
  path.join(SRC, 'shell'),
  [path.join(SRC, 'shell'), path.join(SRC, 'avatar'), path.join(SRC, 'shared')],
  menuTexts,
);

console.log(problems.length ? problems.join('\n') : 'All good');
process.exit(problems.length ? 1 : 0);
