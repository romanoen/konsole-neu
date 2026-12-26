// Die Toene stecken in toene.js, weil die App keine Dateien nachladen darf
export const bytes = (b64) => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
