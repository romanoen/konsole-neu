// Language packs. All visible text lives in JSON files, never in the code:
//
//   src/shell/locales/<language>.json          the console itself
//   src/games/<game>/locales/<language>.json   one game
//
// `import { t } from '@console/i18n'` gives a file the texts of the bundle it belongs to.
// t('menu.play') looks a text up, t('score.won', { name: 'Kim' }) also fills in {name}.
// A text can have several forms for a number: { "one": "{count} point", "other": "{count} points" }.
// t('points', { count: 3 }) picks the right one with the plural rules of the language.

const FALLBACK = 'de';

function pickLanguage(available) {
  let stored = null;
  try {
    stored = localStorage.getItem('language');
  } catch {}
  const wanted = [stored, ...(navigator.languages || [navigator.language])].filter(Boolean);
  for (const tag of wanted) {
    if (available.includes(tag)) return tag;
    const base = tag.split('-')[0];
    if (available.includes(base)) return base;
  }
  return FALLBACK;
}

const lookUp = (tree, key) => key.split('.').reduce((node, part) => node?.[part], tree);

/** @param packs { de: {...}, en: {...} } */
export function createTranslator(packs) {
  const language = pickLanguage(Object.keys(packs));
  const plural = new Intl.PluralRules(language);
  const formatNumber = (n) => n.toLocaleString(language);
  const t = (key, values) => {
    let text = lookUp(packs[language], key) ?? lookUp(packs[FALLBACK], key);
    if (text === undefined) {
      console.warn('Missing text:', key);
      return key;
    }
    if (!values) return text;
    if (typeof text === 'object') text = text[plural.select(values.count)] ?? text.other;
    return text.replace(/\{(\w+)\}/g, (match, name) => {
      if (!(name in values)) return match;
      return typeof values[name] === 'number' ? formatNumber(values[name]) : values[name];
    });
  };
  /** Fills static HTML: data-t="key" sets the text, data-t-<attribute>="key" sets an attribute. */
  const translatePage = (root = document) => {
    if (root === document) document.documentElement.lang = language;
    for (const element of root.querySelectorAll('*'))
      for (const { name, value } of [...element.attributes]) {
        if (name === 'data-t') element.textContent = t(value);
        else if (name.startsWith('data-t-')) element.setAttribute(name.slice(7), t(value));
      }
  };
  return { t, language, formatNumber, translatePage };
}
