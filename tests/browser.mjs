// Opens the phone page and the TV page in Chrome and lets a test operate them like a person would.
// Needs the debug build (npm run build:debug), which exposes the names inside the pages as window.__debug.
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const URL_BASE = process.env.CONSOLE_URL;
const SCREENSHOTS = new URL('../.debug-build/screenshots/', import.meta.url).pathname;

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs inside the page: remembers which shader inputs are used but never get a value, for example because of a misspelled name */
function watchShaders() {
  const gl = WebGL2RenderingContext.prototype;
  const programs = new Map();
  const { getActiveUniform, getUniformLocation } = gl;
  const seen = (program, name) => {
    if (!programs.has(program)) programs.set(program, new Map());
    if (!programs.get(program).has(name)) programs.get(program).set(name, false);
  };
  const locations = new WeakMap();
  gl.getActiveUniform = function (program, i) {
    const info = getActiveUniform.call(this, program, i);
    if (info) seen(program, info.name);
    return info;
  };
  gl.getUniformLocation = function (program, name) {
    const location = getUniformLocation.call(this, program, name);
    if (location) locations.set(location, [program, name]);
    return location;
  };
  for (const name of Object.getOwnPropertyNames(gl).filter((name) => /^uniform(\d|Matrix)/.test(name))) {
    const original = gl[name];
    gl[name] = function (location, ...values) {
      const [program, uniform] = locations.get(location) || [];
      if (program) programs.get(program)?.set(uniform, true);
      return original.call(this, location, ...values);
    };
  }
  const { useProgram } = gl;
  const used = new Set();
  gl.useProgram = function (program) {
    used.add(program);
    return useProgram.call(this, program);
  };
  window.__unsetUniforms = () => [
    ...new Set(
      [...used].flatMap((program) =>
        [...(programs.get(program) || [])].filter(([, isSet]) => !isSet).map(([name]) => name),
      ),
    ),
  ];
}

/**
 * @param storage what is in localStorage before the console starts
 * @param network connect to the dev server, so that friends can join
 */
export async function launch(name, { storage = {}, network = false } = {}) {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: [
      '--autoplay-policy=no-user-gesture-required',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
    ],
  });
  const errors = [];
  const watch = async (page, label) => {
    page.on('pageerror', (e) => errors.push(`${label}: ${e.message} ${(e.stack || '').split('\n')[1] || ''}`));
    page.on('console', (m) => {
      if (/^Missing text|^THREE.*(Error|error)/.test(m.text())) errors.push(`${label}: ${m.text().slice(0, 1200)}`);
    });
    await page.evaluateOnNewDocument(watchShaders);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  };

  const phone = await browser.newPage();
  await phone.setViewport({ width: 393, height: 852, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await watch(phone, 'phone');
  await phone.evaluateOnNewDocument((entries) => {
    if (sessionStorage.prepared) return;
    sessionStorage.prepared = 1;
    localStorage.clear();
    for (const key in entries) localStorage.setItem(key, entries[key]);
  }, storage);
  await phone.goto(`${URL_BASE}phone.html${network ? '?network' : ''}`);
  await wait(600);

  const tv = await browser.newPage({ type: 'window' });
  await tv.setViewport({ width: 1280, height: 720 });
  await watch(tv, 'tv');
  await tv.goto(`${URL_BASE}tv.html`);
  await wait(4300);

  // The motion sensor: the phone looks in the direction __aim = [left/right, up/down] in degrees
  await phone.evaluate(() => {
    window.__aim = [0, 0];
    setInterval(
      () =>
        dispatchEvent(
          new DeviceOrientationEvent('deviceorientation', {
            alpha: (360 + window.__aim[0]) % 360,
            beta: window.__aim[1],
            gamma: 0,
          }),
        ),
      12,
    );
  });
  const aim = (x, y, ms = 300) =>
    phone.evaluate(
      (x, y, ms) =>
        new Promise((resolve) => {
          const [x0, y0] = window.__aim;
          const start = performance.now();
          const step = () => {
            const k = Math.min(1, (performance.now() - start) / ms);
            window.__aim = [x0 + (x - x0) * k, y0 + (y - y0) * k];
            if (k < 1) setTimeout(step, 10);
            else resolve();
          };
          step();
        }),
      x,
      y,
      ms,
    );

  const touch = phone.touchscreen;
  const swipe = async (x0, y0, x1, y1, ms = 140) => {
    await touch.touchStart(x0, y0);
    for (let i = 1; i <= 10; i++) {
      await touch.touchMove(x0 + ((x1 - x0) * i) / 10, y0 + ((y1 - y0) * i) / 10);
      await wait(ms / 10);
    }
    await touch.touchEnd();
  };
  const tap = async (selector) => {
    const [x, y] = await phone.evaluate((selector) => {
      const box = document.querySelector(selector).getBoundingClientRect();
      return [box.x + box.width / 2, box.y + box.height / 2];
    }, selector);
    await touch.tap(x, y);
  };
  const screenshot = async (label) => {
    fs.mkdirSync(SCREENSHOTS, { recursive: true });
    await Promise.all([
      phone.screenshot({ path: `${SCREENSHOTS}${name}-${label}-phone.png` }),
      tv.screenshot({ path: `${SCREENSHOTS}${name}-${label}-tv.png` }),
    ]);
  };

  const phoneState = () =>
    phone.evaluate(() => {
      const d = window.__debug;
      return {
        place: d.place.x,
        index: d.place.z,
        selected: d.place.z < 0 ? 'self' : d.lineup[d.place.z],
        open: d.open.x,
        roster: d.rosterView.x,
        cursorOn: d.shownNow,
        gameId: d.gameId,
        part: d.part,
        listening: d.listening,
        connecting: d.connectOpen,
        lineup: d.lineup.join(),
      };
    });
  const tvState = () =>
    tv.evaluate(() => {
      const d = window.__debug;
      return {
        visible: +d.cursor.here.toFixed(2),
        hovered: d.hovered?.id,
        pointing: d.pointing,
        peeking: d.peeking,
        gameId: d.gameId,
        running: !!d.activeGame,
      };
    });

  let failed = 0;
  const check = (what, ok, details) => {
    if (!ok) failed++;
    console.log(ok ? '  ok  ' : ' FAIL ', what, ok ? '' : JSON.stringify(details ?? ''));
  };
  const finish = async () => {
    check('no script errors', !errors.length, errors);
    await Promise.race([browser.close(), wait(3000)]);
    process.exit(failed ? 1 : 0);
  };
  return { browser, phone, tv, touch, aim, swipe, tap, screenshot, phoneState, tvState, check, finish };
}
