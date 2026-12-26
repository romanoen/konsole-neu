// Creates a new game from the template:  npm run new-game -- my-game "Mein Spiel"
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [id, name = id] = process.argv.slice(2);
const GAMES = fileURLToPath(new URL('../src/games', import.meta.url));
const stop = (reason) => {
  console.error(reason);
  process.exit(1);
};
if (!/^[a-z][a-z0-9-]*$/.test(id || ''))
  stop('Usage: npm run new-game -- <id> "<name>"   The id consists of small letters, digits and hyphens.');
const folder = path.join(GAMES, id);
if (fs.existsSync(folder)) stop(`src/games/${id} already exists.`);

fs.cpSync(path.join(GAMES, '_template'), folder, { recursive: true });
for (const file of fs.readdirSync(path.join(folder, 'locales'))) {
  const locale = path.join(folder, 'locales', file);
  const texts = JSON.parse(fs.readFileSync(locale, 'utf8'));
  texts.info.name = name;
  fs.writeFileSync(locale, `${JSON.stringify(texts, null, 2)}\n`);
}
console.log(`src/games/${id} is ready. Next:
  npm run build     build the console, the game is on the start screen
  npm run check     are all texts and pictures there?
How a game is put together: docs/creating-a-game.md`);
