// Builds the web pages of the app: src/ -> ios/Console/Web/
//
//   node tools/build.mjs             build once
//   node tools/build.mjs --watch     build again after every change
//   node tools/build.mjs --out DIR   write somewhere else
//   node tools/build.mjs --debug     additionally expose all top-level names as window.__debug (used by the tests)
//
// Games are found by their folder: every src/games/<id>/ with a manifest.js is part of the console.
// Import names starting with @console/ are explained in docs/architecture.md.
import { build } from 'esbuild';
import { parse } from '@babel/parser';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const DEBUG = args.includes('--debug');
const OUT = path.resolve(ROOT, args.includes('--out') ? args[args.indexOf('--out') + 1] : 'ios/Console/Web');
const src = (...parts) => path.join(ROOT, 'src', ...parts);
const exists = (file) => fs.existsSync(file);
const read = (file) => fs.readFileSync(file, 'utf8');
const readJson = (file) => JSON.parse(read(file));

// ---------- What there is ----------

const findGames = () =>
  fs
    .readdirSync(src('games'), { withFileTypes: true })
    .filter(
      (entry) => entry.isDirectory() && !entry.name.startsWith('_') && exists(src('games', entry.name, 'manifest.js')),
    )
    .map((entry) => entry.name)
    .concat(DEBUG ? 'template-test' : []); // the tests also play the template
/** Folder of a game. The template takes part in the debug build under the name template-test. */
const gameFolder = (id, ...parts) => src('games', id === 'template-test' ? '_template' : id, ...parts);

/** { de: {...}, en: {...} } from a folder of <language>.json files */
function readLocales(folder) {
  const packs = {};
  if (exists(folder))
    for (const file of fs.readdirSync(folder))
      if (file.endsWith('.json')) packs[path.basename(file, '.json')] = readJson(path.join(folder, file));
  return packs;
}

// ---------- The @console/... modules ----------

/** The list of all games for the shell: manifest, texts for the menu, and which pages the game brings along */
function gamesModule(games) {
  const imports = games.map((id, i) => `import manifest${i} from ${JSON.stringify(gameFolder(id, 'manifest.js'))};`);
  const entries = games.map((id, i) => {
    const has = (page) => exists(gameFolder(id, page, 'index.js'));
    const facts = { id, playable: has('tv'), hasPhonePage: has('phone'), hasGuestPage: has('guest') };
    return `{ ...manifest${i}, ...${JSON.stringify(facts)}, name: t('games.${id}.name'), text: t('games.${id}.text'), tags: t('games.${id}.tags') }`;
  });
  return `${imports.join('\n')}
import { t } from '@console/i18n';
export default [${entries.join(',\n')}].sort((a, b) => a.order - b.order);`;
}

/** The texts a bundle may use: a game sees its own, the shell sees its own and the menu texts of all games */
function i18nModule(owner, games) {
  let packs;
  if (owner !== 'shell') packs = readLocales(gameFolder(owner, 'locales'));
  else {
    packs = readLocales(src('shell', 'locales'));
    for (const id of games)
      for (const [language, texts] of Object.entries(readLocales(gameFolder(id, 'locales'))))
        ((packs[language] ??= {}).games ??= {})[id] = texts.info;
  }
  return `import { createTranslator } from ${JSON.stringify(src('shared', 'i18n.js'))};
export const { t, language, formatNumber, translatePage } = createTranslator(${JSON.stringify(packs)});`;
}

function consolePlugin(owner, games) {
  const generated = {
    '@console/game': () => 'export const stage = __stage, api = __api;',
    '@console/three': () => 'export default window.THREE;',
    '@console/games': () => gamesModule(games),
    '@console/i18n': () => i18nModule(owner, games),
  };
  return {
    name: 'console',
    setup(b) {
      b.onResolve({ filter: /^@console\// }, ({ path: name }) => {
        if (name === '@console/audio') return { path: src('shared', 'audio-pack.js') };
        if (name === '@console/avatar') return { path: src('avatar', 'parts.js') };
        if (generated[name]) return { path: name, namespace: 'console' };
        return { errors: [{ text: `Unknown module ${name}` }] };
      });
      b.onLoad({ filter: /.*/, namespace: 'console' }, ({ path: name }) => ({
        contents: generated[name](),
        resolveDir: ROOT,
      }));
      if (DEBUG)
        b.onLoad({ filter: /src\/(shell|shared|avatar)\/.*\.js$/ }, ({ path: file }) => ({
          contents: exposeNames(read(file)),
        }));
    },
  };
}

/** For the tests: makes every top-level name of a module readable as window.__debug.<name> */
function exposeNames(code) {
  const names = [];
  const writable = new Set();
  for (let node of parse(code, { sourceType: 'module' }).program.body) {
    if (node.type.startsWith('Export') && node.declaration) node = node.declaration;
    if (node.id) names.push(node.id.name);
    if (node.kind === 'let') for (const { id } of node.declarations) writable.add(id.name);
    for (const { id } of node.declarations || []) {
      if (id.type === 'Identifier') names.push(id.name);
      for (const property of id.properties || []) if (property.value?.name) names.push(property.value.name);
    }
  }
  const setter = (name) => (writable.has(name) ? `set: (value) => { ${name} = value; }, ` : '');
  const getters = names.map(
    (name) => `${name}: { get: () => ${name}, ${setter(name)}configurable: true, enumerable: true }`,
  );
  // The shared state object of a page: its entries are readable directly as well
  const state = names.includes('state')
    ? 'for (const key of Object.keys(state)) Object.defineProperty(window.__debug, key, { get: () => state[key], set: (value) => { state[key] = value; }, configurable: true });'
    : '';
  return `${code}\nObject.defineProperties((window.__debug ||= {}), { ${getters.join(', ')} });${state}`;
}

// ---------- Bundling ----------

async function bundle(entry, owner, games, options = {}) {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    format: 'iife',
    write: false,
    minifySyntax: true,
    minifyWhitespace: !DEBUG,
    logLevel: 'warning',
    alias: {
      three: path.join(ROOT, 'vendor/three/three.module.js'),
      'three/addons': path.join(ROOT, 'vendor/three/addons'),
      '@vendor/rapier': path.join(ROOT, 'vendor/rapier/rapier.mjs'),
      '@vendor/qrcode': path.join(ROOT, 'vendor/qrcode/qrcode.cjs'),
    },
    plugins: [consolePlugin(owner, games)],
    ...options,
  });
  return result.outputFiles[0].text;
}

const write = (file, content) => {
  fs.mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true });
  fs.writeFileSync(path.join(OUT, file), content);
};
const copyFolder = (from, to) => exists(from) && fs.cpSync(from, path.join(OUT, to), { recursive: true });

/** One HTML file per page, with its styles and its script inside */
async function buildPage(page, games) {
  const script = await bundle(src('shell', page, 'index.js'), 'shell', games);
  const html = read(src('shell', page, 'index.html'))
    .replace('<!-- styles -->', () => `<style>\n${read(src('shell', page, 'styles.css'))}</style>`)
    .replace('<!-- script -->', () => `<script>\n${script}</script>`);
  write(`${page}.html`, html);
}

/**
 * tv.js, phone.js and guest.js of a game. Each one is a function (stage, api) that sets up the game and returns it.
 * All its modules run again on every start, so nothing is left over from the previous round.
 */
async function buildGame(id, games) {
  for (const page of ['tv', 'phone', 'guest']) {
    const entry = gameFolder(id, page, 'index.js');
    if (!exists(entry)) continue;
    const registry = page === 'tv' ? 'TV_GAMES' : 'PHONE_GAMES';
    const code = await bundle(entry, id, games, {
      globalName: '__game',
      banner: { js: `(window.${registry} ||= {})[${JSON.stringify(id)}] = function (__stage, __api) {` },
      footer: { js: 'return __game.default; };' },
    });
    write(`games/${id}/${page}.js`, code);
  }
  const audio = gameFolder(id, 'assets', 'audio');
  if (exists(audio))
    for (const pack of fs.readdirSync(audio, { withFileTypes: true })) {
      if (!pack.isDirectory()) continue;
      const sounds = {};
      for (const file of fs.readdirSync(path.join(audio, pack.name)).sort())
        if (/\.(wav|m4a|mp3)$/.test(file))
          sounds[path.parse(file).name] = fs.readFileSync(path.join(audio, pack.name, file)).toString('base64');
      write(
        `games/${id}/audio-${pack.name}.js`,
        `(window.GAME_AUDIO ||= {})[${JSON.stringify(`${id}/${pack.name}`)}]=${JSON.stringify(sounds)}`,
      );
    }
  copyFolder(gameFolder(id, 'public'), `games/${id}`);
}

async function buildAll() {
  const started = Date.now();
  const games = findGames();
  fs.rmSync(OUT, { recursive: true, force: true });
  await Promise.all([
    ...['phone', 'tv', 'guest'].map((page) => buildPage(page, games)),
    bundle(src('avatar', 'index.js'), 'shell', games, { globalName: 'AVATAR' }).then((code) =>
      write('avatar/avatar.js', code),
    ),
    ...games.map((id) => buildGame(id, games)),
  ]);
  copyFolder(src('avatar', 'public'), 'avatar');
  copyFolder(src('shell', 'public'), '.');
  write('vendor/three.js', fs.readFileSync(path.join(ROOT, 'vendor/three-global/three.js')));
  console.log(`${games.length} games, ${path.relative(ROOT, OUT)}, ${Date.now() - started} ms`);
}

await buildAll();
if (args.includes('--watch')) {
  let timer;
  fs.watch(src(), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => buildAll().catch((error) => console.error(error.message)), 150);
  });
  console.log('Watching src/ ...');
}
