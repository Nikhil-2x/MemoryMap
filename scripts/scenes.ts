/**
 * Draws fictional landscapes as SVG. Everything is generated from code, so the
 * demonstration data has no licensing or privacy questions attached.
 */
export type SceneKind = 'beach' | 'skyline' | 'fort' | 'mountains' | 'arch';

export interface SceneOptions {
  kind: SceneKind;
  /** Different seeds give different compositions. */
  seed: number;
  light: 'dawn' | 'day' | 'dusk' | 'night';
}

const WIDTH = 1600;
const HEIGHT = 1200;

const LIGHT = {
  dawn: {
    sky: ['#8fb0c4', '#f0cfb6', '#f8e3c4'],
    sun: '#fff1cf',
    haze: '#e9cdb9',
    dark: '#33434d',
  },
  day: { sky: ['#5d9cc0', '#a5cddb', '#e2ece4'], sun: '#fffbe8', haze: '#c4d9d8', dark: '#2c4a45' },
  dusk: {
    sky: ['#3f4a72', '#c9767a', '#f3b27a'],
    sun: '#ffe0a3',
    haze: '#cd8480',
    dark: '#2a2740',
  },
  night: {
    sky: ['#101a33', '#233457', '#4d5a7c'],
    sun: '#f2f0dc',
    haze: '#36466b',
    dark: '#0d1424',
  },
};

/** Small seeded generator, so that a scene is identical on every run. */
function createRandom(seed: number): () => number {
  let state = seed * 2654435761;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mix(a: string, b: string, amount: number): string {
  const channel = (hex: string, index: number) =>
    Number.parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
  return `#${[0, 1, 2]
    .map((index) =>
      Math.round(channel(a, index) * (1 - amount) + channel(b, index) * amount)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

const round = (value: number) => Math.round(value);

export function drawScene({ kind, seed, light }: SceneOptions): string {
  const random = createRandom(seed);
  const between = (min: number, max: number) => min + random() * (max - min);
  const tone = LIGHT[light];
  const sunX = round(between(300, 1300));
  const sunY = round(light === 'day' ? between(160, 320) : between(430, 580));
  const parts: string[] = [];

  const ridge = (base: number, height: number, color: string, roughness: number) => {
    const phase = between(0, 9);
    const points: string[] = [];
    for (let x = 0; x <= WIDTH; x += 20) {
      const wave =
        Math.sin(x / 260 + phase) * 0.5 +
        Math.sin(x / 97 + phase * 2) * 0.25 * roughness +
        Math.abs(Math.sin(x / 171 + phase * 3)) * 0.5 * roughness;
      points.push(`${x},${round(base - (wave + 0.5) * height)}`);
    }
    parts.push(
      `<polygon points="0,${HEIGHT} ${points.join(' ')} ${WIDTH},${HEIGHT}" fill="${color}"/>`,
    );
  };

  const water = (top: number) => {
    parts.push(`<rect y="${top}" width="${WIDTH}" height="${HEIGHT - top}" fill="url(#water)"/>`);
    for (let index = 0; index < 70; index += 1) {
      const depth = random();
      const y = top + 8 + depth * (HEIGHT - top) * 0.75;
      const width = 30 + depth * 230;
      const spread = 40 + depth * 260;
      const x = sunX + between(-spread, spread) - width / 2;
      parts.push(
        `<ellipse cx="${round(x + width / 2)}" cy="${round(y)}" rx="${round(width / 2)}" ry="${(1 + depth * 4).toFixed(1)}" fill="${tone.sun}" opacity="${(0.55 - depth * 0.35).toFixed(2)}"/>`,
      );
    }
  };

  if (kind === 'beach') {
    ridge(680, 70, mix(tone.haze, tone.dark, 0.35), 0.3);
    water(680);
    const sand = mix('#e2c79a', tone.dark, light === 'day' ? 0.05 : 0.45);
    parts.push(
      `<path d="M0 1010Q420 ${round(between(900, 960))} 860 1040T1600 ${round(between(990, 1060))}V1200H0Z" fill="${mix(sand, tone.sun, 0.55)}"/>`,
      `<path d="M0 1030Q420 ${round(between(935, 975))} 860 1064T1600 1080V1200H0Z" fill="${sand}"/>`,
    );
    for (let palm = 0; palm < 2 + Math.floor(random() * 2); palm += 1) {
      const x = round(random() < 0.5 ? between(40, 330) : between(1270, 1560));
      const top = round(between(300, 470));
      const lean = round(between(-90, 90));
      const color = mix(tone.dark, '#1f3a2c', 0.4);
      parts.push(
        `<path d="M${x} 1110Q${x + lean / 3} 760 ${x + lean} ${top}" stroke="${color}" stroke-width="20" fill="none" stroke-linecap="round"/>`,
      );
      for (let leaf = 0; leaf < 9; leaf += 1) {
        const angle = (leaf / 9) * Math.PI * 2;
        const reach = between(150, 210);
        const endX = round(x + lean + Math.cos(angle) * reach);
        const endY = round(top + Math.sin(angle) * reach * 0.5 + 60);
        const midX = round(x + lean + Math.cos(angle) * reach * 0.6);
        parts.push(
          `<path d="M${x + lean} ${top}Q${midX} ${round(top + Math.sin(angle) * 60 - 50)} ${endX} ${endY}Q${midX} ${round(top + Math.sin(angle) * 60 - 12)} ${x + lean} ${top}" fill="${color}"/>`,
        );
      }
    }
  }

  if (kind === 'skyline') {
    for (let layer = 0; layer < 3; layer += 1) {
      const color = mix(tone.haze, tone.dark, 0.3 + layer * 0.28);
      for (let x = -40; x < WIDTH;) {
        const width = round(between(50, 130));
        const height = round(between(110, 330) * (1.25 - layer * 0.25));
        const y = 830 - height;
        parts.push(
          `<rect x="${x}" y="${y}" width="${width}" height="${height + 10}" fill="${color}"/>`,
        );
        if (light !== 'day') {
          for (let wy = y + 16; wy < 800; wy += 26) {
            for (let wx = x + 12; wx < x + width - 12; wx += 22) {
              if (random() < 0.3)
                parts.push(
                  `<rect x="${wx}" y="${wy}" width="8" height="12" fill="#ffd991" opacity="${between(0.4, 0.95).toFixed(2)}"/>`,
                );
            }
          }
        }
        x += width + round(between(-6, 26));
      }
    }
    water(834);
  }

  if (kind === 'fort') {
    ridge(800, 190, mix(tone.haze, tone.dark, 0.25), 0.8);
    const stone = mix('#d08a5b', tone.dark, light === 'day' ? 0.05 : 0.4);
    const shade = mix(stone, tone.dark, 0.35);
    const left = round(between(140, 300));
    const wide = round(between(1050, 1200));
    parts.push(`<rect x="${left}" y="620" width="${wide}" height="420" fill="${stone}"/>`);
    for (let x = left; x < left + wide - 20; x += 46) {
      parts.push(`<path d="M${x} 622v-24q13-20 26 0v24z" fill="${stone}"/>`);
    }
    for (let bay = 0; bay < 9; bay += 1) {
      const x = left + 50 + bay * ((wide - 100) / 9);
      for (const y of [690, 850]) {
        parts.push(`<path d="M${round(x)} ${y + 110}v-60q36-62 72 0v60z" fill="${shade}"/>`);
      }
    }
    for (const x of [left - 40, left + wide / 2 - 65, left + wide - 90]) {
      parts.push(
        `<rect x="${round(x)}" y="500" width="130" height="540" fill="${mix(stone, tone.sun, 0.12)}"/>`,
        `<path d="M${round(x - 12)} 500q77-150 154 0z" fill="${shade}"/>`,
        `<rect x="${round(x + 62)}" y="385" width="6" height="50" fill="${shade}"/>`,
        `<path d="M${round(x + 34)} 700v-70q31-56 62 0v70z" fill="${shade}"/>`,
      );
    }
    ridge(1090, 60, mix('#8d6c48', tone.dark, 0.45), 0.4);
  }

  if (kind === 'mountains') {
    for (let layer = 0; layer < 3; layer += 1) {
      const base = 640 + layer * 120;
      const color = mix(tone.haze, tone.dark, 0.2 + layer * 0.24);
      for (let peak = 0; peak < 4; peak += 1) {
        const x = round(peak * 480 + between(-190, 190));
        const height = round(between(260, 450) - layer * 70);
        const half = round(height * between(0.95, 1.3));
        const y = base - height;
        parts.push(
          `<polygon points="${x - half},${base + 200} ${x},${y} ${x + half},${base + 200}" fill="${color}"/>`,
          `<polygon points="${x},${y} ${x + half},${base + 200} ${x + round(half * 0.15)},${base + 200}" fill="${mix(color, tone.dark, 0.18)}"/>`,
        );
        if (layer < 2) {
          const cap = height * 0.32;
          const slope = half / (height + 200);
          parts.push(
            `<polygon points="${x},${y} ${round(x + cap * slope)},${round(y + cap)} ${round(x + cap * slope * 0.4)},${round(y + cap * 0.72)} ${x},${round(y + cap * 1.1)} ${round(x - cap * slope * 0.5)},${round(y + cap * 0.7)} ${round(x - cap * slope)},${round(y + cap)}" fill="${mix('#ffffff', tone.haze, 0.2)}"/>`,
          );
        }
      }
    }
    const pine = mix(tone.dark, '#1c3a2e', 0.5);
    ridge(1080, 70, pine, 0.5);
    for (let tree = 0; tree < 46; tree += 1) {
      const x = round(between(-20, WIDTH + 20));
      const size = between(70, 190);
      const foot = round(between(1040, 1190));
      for (let tier = 0; tier < 4; tier += 1) {
        const y = foot - size * (0.2 + tier * 0.22);
        const half = size * (0.3 - tier * 0.06);
        parts.push(
          `<polygon points="${round(x - half)},${round(y)} ${x},${round(y - size * 0.36)} ${round(x + half)},${round(y)}" fill="${mix(pine, tone.haze, ((1190 - foot) / 150) * 0.2)}"/>`,
        );
      }
    }
  }

  if (kind === 'arch') {
    ridge(820, 60, mix(tone.haze, tone.dark, 0.3), 0.3);
    const stone = mix('#dcb98c', tone.dark, light === 'day' ? 0.05 : 0.35);
    const shade = mix(stone, tone.dark, 0.3);
    const centre = round(between(700, 900));
    parts.push(
      `<rect x="${centre - 230}" y="330" width="460" height="640" fill="${stone}"/>`,
      `<rect x="${centre - 260}" y="300" width="520" height="44" fill="${shade}"/>`,
      `<rect x="${centre - 190}" y="250" width="380" height="52" fill="${stone}"/>`,
      `<rect x="${centre - 120}" y="215" width="240" height="37" fill="${shade}"/>`,
      `<path d="M${centre - 112} 970V610a112 112 0 0 1 224 0V970z" fill="url(#sky)"/>`,
      `<rect x="${centre - 245}" y="455" width="490" height="20" fill="${shade}"/>`,
      `<path d="M${centre - 200} 970V760a30 30 0 0 1 60 0V970zM${centre + 140} 970V760a30 30 0 0 1 60 0V970z" fill="${shade}"/>`,
      `<path d="M0 960H1600V1200H0Z" fill="${mix('#8c9a6a', tone.dark, 0.35)}"/>`,
      `<path d="M${centre - 90} 960H${centre + 90}L${centre + 520} 1200H${centre - 520}Z" fill="${mix(stone, tone.haze, 0.4)}"/>`,
    );
    for (let tree = 0; tree < 16; tree += 1) {
      const side = tree % 2 === 0 ? -1 : 1;
      const x = centre + side * between(320, 860);
      const size = between(50, 105);
      parts.push(
        `<circle cx="${round(x)}" cy="${round(930 - size * 0.5)}" r="${round(size)}" fill="${mix('#3f5f42', tone.dark, between(0.25, 0.6))}"/>`,
      );
    }
  }

  const stars =
    light === 'night'
      ? Array.from(
          { length: 110 },
          () =>
            `<circle cx="${round(between(0, WIDTH))}" cy="${round(between(0, 560))}" r="${between(0.8, 2.4).toFixed(1)}" fill="#fff" opacity="${between(0.3, 0.9).toFixed(2)}"/>`,
        ).join('')
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="${HEIGHT * 0.7}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${tone.sky[0]}"/><stop offset=".62" stop-color="${tone.sky[1]}"/><stop offset="1" stop-color="${tone.sky[2]}"/></linearGradient><linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(tone.sky[2] ?? tone.haze, tone.dark, 0.2)}"/><stop offset="1" stop-color="${mix(tone.sky[0] ?? tone.dark, tone.dark, 0.5)}"/></linearGradient><radialGradient id="glow"><stop offset="0" stop-color="${tone.sun}" stop-opacity=".85"/><stop offset="1" stop-color="${tone.sun}" stop-opacity="0"/></radialGradient></defs><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>${stars}<circle cx="${sunX}" cy="${sunY}" r="${light === 'night' ? 190 : 420}" fill="url(#glow)"/><circle cx="${sunX}" cy="${sunY}" r="${light === 'night' ? 44 : 62}" fill="${tone.sun}"/>${parts.join('')}</svg>`;
}
