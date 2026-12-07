// A team or club colour behind white text (the team page hero). Teams pick any
// colour, including light ones such as yellow or white, so the colour is mixed
// toward Night Ink until white text on it reaches 4.5:1. Dark colours are used
// as they are.

const NIGHT_INK = [20, 33, 61];

function parseHex(value) {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value || '').trim());
  if (!match) return null;
  const hex = match[1].length === 3 ? match[1].split('').map((c) => c + c).join('') : match[1];
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

function luminance([r, g, b]) {
  const channel = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastWithWhite(rgb) {
  return 1.05 / (luminance(rgb) + 0.05);
}

const toHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** Returns a hex colour that keeps white text at 4.5:1 or more. */
export function heroColour(value, fallback = '#14213d') {
  const rgb = parseHex(value);
  if (!rgb) return fallback;
  for (let step = 0; step <= 20; step += 1) {
    const amount = step / 20;
    const mixed = rgb.map((v, i) => v + (NIGHT_INK[i] - v) * amount);
    if (contrastWithWhite(mixed) >= 4.5) return toHex(mixed);
  }
  return fallback;
}
