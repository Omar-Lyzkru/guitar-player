/** The name of a song and who plays it, from inside the sound file or else from what the file is called. */
export type Tags = { title: string; artist: string };

const NOISE = /\s*[([](?:[^)\]]*\b(?:official|audio|video|lyrics?|visuali[sz]er|remaster(?:ed)?|hd|hq|4k|mv|explicit|free download)\b[^)\]]*|[\w-]{11})[)\]]/gi;
export function fromName(name: string): Tags {
  const s = name.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').replace(NOISE, '').replace(/^\d{1,2}(?:\s*[.-]\s*|\s+-\s+)(?=\D)/, '').replace(/\s+/g, ' ').trim();
  const cut = s.split(/\s+[-–—]\s+/);
  return cut.length > 1 && cut[0] ? { artist: cut[0], title: cut.slice(1).join(' - ') } : { artist: '', title: s };
}

/** Reads the ID3v2 label at the front of an MP3. */
export function id3(b: Uint8Array): Tags {
  const out = { title: '', artist: '' };
  if (b.length < 20 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return out;
  const v = b[3], soft = (i: number) => (b[i] << 21) | (b[i + 1] << 14) | (b[i + 2] << 7) | b[i + 3], long = v === 2 ? 3 : 4, head = v === 2 ? 6 : 10;
  const end = Math.min(b.length, 10 + soft(6));
  let i = 10;
  if (b[5] & 0x40) i += v === 4 ? soft(10) : 4 + ((b[10] << 24) | (b[11] << 16) | (b[12] << 8) | b[13]);
  while (i + head < end && i >= 10 && b[i]) {
    const id = String.fromCharCode(...b.subarray(i, i + long)), size = v === 2 ? (b[i + 3] << 16) | (b[i + 4] << 8) | b[i + 5] : v === 4 ? soft(i + 4) : ((b[i + 4] << 24) | (b[i + 5] << 16) | (b[i + 6] << 8) | b[i + 7]) >>> 0;
    const from = i + head, to = from + size;
    if (!size || to > end) break;
    const key = /^TT2$|^TIT2$/.test(id) ? 'title' : /^TP1$|^TPE1$/.test(id) ? 'artist' : null;
    if (key) out[key] = new TextDecoder(['windows-1252', b[from + 1] === 0xfe ? 'utf-16be' : 'utf-16le', 'utf-16be', 'utf-8'][b[from]] ?? 'utf-8').decode(b.subarray(from + 1, to)).replace(/^\uFEFF/, '').split('\0')[0].trim().slice(0, 200);
    i = to;
  }
  return out;
}
export async function tagsOf(f: File): Promise<Tags> {
  const name = fromName(f.name);
  try { const t = id3(new Uint8Array(await f.slice(0, 262144).arrayBuffer())); return t.title ? { title: t.title, artist: t.artist } : name; } catch { return name; }
}
