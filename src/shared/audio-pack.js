// Loads the sounds of a game.
//
// The app opens its pages from local files, where fetch() is not allowed. The build therefore packs every folder
// src/games/<game>/assets/audio/<pack>/ into one script that holds the files as base64 text. A pack loads only once.

const packs = () => (window.GAME_AUDIO ||= {});

/** The pack as { name: base64 }, or undefined while it has not been loaded yet. */
export const audioPack = (game, pack) => packs()[`${game}/${pack}`];

/** Loads a pack and resolves with { name: base64 }. */
export async function loadAudioPack(game, pack) {
  if (!audioPack(game, pack))
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `games/${game}/audio-${pack}.js`;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  return audioPack(game, pack);
}

/** Turns base64 text into an ArrayBuffer, ready for decodeAudioData(). */
export function decodeBase64(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}
