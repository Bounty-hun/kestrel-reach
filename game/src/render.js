// KESTREL REACH: The Last Survey — the renderer: paints the chart on a 2D canvas. The logical
// chart is always 1280x720; the canvas scales it to the window (letterboxed).
// Starfield, nebulae, dust lanes and every planet surface all come from the
// seed, so a shot with the same seed always paints the same frame. All art is
// procedural — no image or network asset anywhere in the game.

import { FIELD, FONT, FONT_MONO, PALETTE, PLANETS, SCAN, STAR, STATION } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** A tiny string hash, for per-planet surface seeds. */
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Split a line into lines of at most `max` characters, on word boundaries. */
function wrapText(str, max) {
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    if (line.length + w.length + 1 > max && line.length > 0) {
      lines.push(line);
      line = w;
    } else {
      line = line ? `${line} ${w}` : w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const rand = mulberry(seed);

  // The starfield: three layers, the far ones dimmer and smaller.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [150, 90, 50][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: rand() * FIELD.width,
        y: rand() * FIELD.height,
        r: [0.7, 1.2, 1.9][layer] * (0.6 + rand() * 0.8),
        a: [0.45, 0.7, 1][layer],
        tw: rand() * Math.PI * 2,
        warm: rand() < 0.18,
      });
    }
  }
  // Star clusters: tight knots of tiny stars, and a faint milky band running
  // diagonally across the chart — the deep-space layers behind the nebulae.
  const clusters = [];
  for (let i = 0; i < 5; i += 1) {
    const cx = rand() * FIELD.width;
    const cy = rand() * FIELD.height;
    const members = [];
    for (let k = 0; k < 26; k += 1) {
      members.push({ x: cx + (rand() - 0.5) * 90, y: cy + (rand() - 0.5) * 70, r: 0.5 + rand() * 0.9 });
    }
    clusters.push(members);
  }
  const bandStars = [];
  for (let i = 0; i < 130; i += 1) {
    const t = rand();
    bandStars.push({
      x: t * FIELD.width + (rand() - 0.5) * 220,
      y: t * FIELD.height * 0.8 + 60 + (rand() - 0.5) * 130,
      r: 0.4 + rand() * 0.7,
      a: 0.25 + rand() * 0.45,
    });
  }
  // Five soft nebulae, each a few overlapping glows so the shape is irregular.
  const nebulae = [];
  for (let i = 0; i < 5; i += 1) {
    const lobes = [];
    const bx = rand() * FIELD.width;
    const by = rand() * FIELD.height;
    for (let k = 0; k < 3; k += 1) {
      lobes.push({ x: bx + (rand() - 0.5) * 160, y: by + (rand() - 0.5) * 120, r: 120 + rand() * 140 });
    }
    nebulae.push({
      colour: [PALETTE.nebulaViolet, PALETTE.nebulaTeal, PALETTE.nebulaAmber, PALETTE.nebulaViolet, PALETTE.nebulaTeal][i],
      lobes,
    });
  }
  // Dust lanes: dark, cold clouds that dim the stars behind them.
  const dust = [];
  for (let i = 0; i < 4; i += 1) {
    dust.push({
      x: rand() * FIELD.width,
      y: rand() * FIELD.height,
      rx: 120 + rand() * 160,
      ry: 40 + rand() * 60,
      rot: rand() * Math.PI,
    });
  }

  // Per-planet terrain, generated once from each world's own seed: blobs,
  // cracks, bands and arcs in unit coordinates (-1..1 across the disc).
  const artByName = new Map();
  for (const p of PLANETS) {
    const r = mulberry(hash(p.name) + seed);
    const art = { blobs: [], arcs: [], cracks: [], bands: [], lines: [], dots: [], storm: null };
    const blob = (n, shade) => {
      for (let i = 0; i < n; i += 1) {
        const a = r() * Math.PI * 2;
        const d = r() * 0.55;
        art.blobs.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 0.18 + r() * 0.3, shade });
      }
    };
    if (p.terrain === 'continents') {
      blob(5, 'dark');
      blob(2, 'accent');
      for (let i = 0; i < 3; i += 1) art.arcs.push({ x: (r() - 0.5) * 1.1, y: (r() - 0.5) * 1.1, r: 0.3 + r() * 0.25, a0: r() * 3, a1: r() * 2 + 1.5, kind: 'cloud' });
    } else if (p.terrain === 'lava') {
      for (let i = 0; i < 4; i += 1) {
        const pts = [];
        let x = (r() - 0.5) * 1.2;
        let y = (r() - 0.5) * 1.2;
        for (let k = 0; k < 4; k += 1) {
          pts.push({ x, y });
          x += (r() - 0.5) * 0.7;
          y += (r() - 0.5) * 0.7;
        }
        art.cracks.push(pts);
      }
      for (let i = 0; i < 3; i += 1) art.dots.push({ x: (r() - 0.5) * 1.2, y: (r() - 0.5) * 1.2, r: 0.05 + r() * 0.06 });
    } else if (p.terrain === 'ocean') {
      for (let i = 0; i < 4; i += 1) art.arcs.push({ x: (r() - 0.5) * 0.9, y: (r() - 0.5) * 0.9, r: 0.3 + r() * 0.3, a0: r() * 3, a1: r() * 2 + 1.2, kind: 'swirl' });
    } else if (p.terrain === 'bands') {
      for (let i = 0; i < 5; i += 1) art.bands.push({ y: -0.8 + i * 0.4, h: 0.16 + r() * 0.1, light: i % 2 === 0 });
      art.storm = { x: 0.32, y: 0.18, rx: 0.34, ry: 0.2 };
    } else if (p.terrain === 'ice') {
      for (let i = 0; i < 5; i += 1) {
        art.lines.push({ x1: (r() - 0.5) * 1.4, y1: (r() - 0.5) * 1.4, x2: (r() - 0.5) * 1.4, y2: (r() - 0.5) * 1.4 });
      }
      for (let i = 0; i < 4; i += 1) art.dots.push({ x: (r() - 0.5) * 1.2, y: (r() - 0.5) * 1.2, r: 0.04 + r() * 0.04 });
    } else if (p.terrain === 'dunes') {
      for (let i = 0; i < 5; i += 1) art.arcs.push({ x: (r() - 0.5) * 1.1, y: (r() - 0.5) * 1.1, r: 0.35 + r() * 0.3, a0: Math.PI * (0.1 + r() * 0.3), a1: Math.PI * (0.7 + r() * 0.3), kind: 'dune' });
    } else if (p.terrain === 'canopy') {
      blob(6, 'dark');
      const pts = [];
      let x = -0.7;
      let y = (r() - 0.5) * 0.6;
      for (let k = 0; k < 4; k += 1) {
        pts.push({ x, y });
        x += 0.45;
        y += (r() - 0.5) * 0.5;
      }
      art.cracks.push(pts);
    } else if (p.terrain === 'wisps') {
      for (let i = 0; i < 4; i += 1) art.arcs.push({ x: (r() - 0.5) * 1.0, y: (r() - 0.5) * 1.0, r: 0.3 + r() * 0.3, a0: r() * 3, a1: r() * 2 + 1.4, kind: 'wisp' });
    }
    for (let i = 0; i < 4; i += 1) {
      const a = r() * Math.PI * 2;
      const d = r() * 0.62;
      art.dots.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 0.05 + r() * 0.09, crater: true });
    }
    artByName.set(p.name, art);
  }

  // Engine-trail points, renderer-local and cosmetic: world positions with a
  // timestamp, faded out over a little more than half a second.
  const trail = [];

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function frame() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return { scale, ox, oy };
  }

  function text(str, x, y, size, colour, align = 'left', font = FONT, weight = '') {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colour;
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h, alpha = 0.78) {
    ctx.fillStyle = `rgba(10, 16, 32, ${alpha})`;
    ctx.strokeStyle = PALETTE.hudBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  /** A segmented meter: the fill is cut into ten segments, and the label is drawn dark over the filled part and light over the empty part, so it always reads. */
  function segBar(x, y, w, h, frac, colour, label) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    const f = clamp(frac, 0, 1);
    if (f > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4);
      ctx.clip();
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, w * f, h);
      ctx.fillStyle = 'rgba(7, 11, 24, 0.85)';
      for (let i = 1; i < 10; i += 1) ctx.fillRect(x + (w * i) / 10 - 1, y, 2, h);
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w * f, h);
    ctx.clip();
    text(label, x + 6, y + h / 2 + 0.5, 10, '#0b1020', 'left', FONT, '700');
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + w * f, y, w * (1 - f), h);
    ctx.clip();
    text(label, x + 6, y + h / 2 + 0.5, 10, '#dfe9ff', 'left', FONT, '700');
    ctx.restore();
  }

  function drawStarfield(time) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.space);
    g.addColorStop(1, PALETTE.spaceDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const n of nebulae) {
      for (const lobe of n.lobes) {
        const rg = ctx.createRadialGradient(lobe.x, lobe.y, 0, lobe.x, lobe.y, lobe.r);
        rg.addColorStop(0, n.colour);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(lobe.x, lobe.y, lobe.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const s of bandStars) {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = '#cfe0ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const members of clusters) {
      for (const s of members) {
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = '#e8f0ff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    for (const s of stars) {
      const twinkle = 0.75 + 0.25 * Math.sin(time * 1.4 + s.tw);
      ctx.globalAlpha = s.a * twinkle;
      ctx.fillStyle = s.warm ? '#ffe9c4' : '#dfe9ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const d of dust) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.fillStyle = 'rgba(2, 3, 8, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 0, d.rx, d.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawStar(time) {
    // The flare's reach, a faint warning ring.
    ctx.strokeStyle = 'rgba(255, 120, 60, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.flareRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 1 + 0.05 * Math.sin(time * 2.2);
    const glow = ctx.createRadialGradient(STAR.x, STAR.y, 0, STAR.x, STAR.y, STAR.radius * 3.2);
    glow.addColorStop(0, 'rgba(255, 200, 110, 0.85)');
    glow.addColorStop(0.35, 'rgba(255, 150, 60, 0.28)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius * 3.2, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(STAR.x - 8, STAR.y - 8, 0, STAR.x, STAR.y, STAR.radius * pulse);
    core.addColorStop(0, '#fffbe8');
    core.addColorStop(0.6, PALETTE.starCore);
    core.addColorStop(1, PALETTE.starGlow);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(STAR.x, STAR.y, STAR.radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    text('KESTREL PRIME', STAR.x, STAR.y + STAR.radius + 16, 11, PALETTE.muted, 'center', FONT, '600');
  }

  function drawRing(planet, back) {
    ctx.save();
    ctx.translate(planet.x, planet.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = back ? 'rgba(220, 200, 160, 0.55)' : 'rgba(220, 200, 160, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.radius * 1.7, planet.radius * 0.42, 0, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, planet.radius * 1.85, planet.radius * 0.5, 0, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlanet(planet, time) {
    const art = artByName.get(planet.name);
    const r = planet.radius;
    // Atmospheric scattering: a halo in the world's own air colour.
    const halo = ctx.createRadialGradient(planet.x, planet.y, r * 0.7, planet.x, planet.y, r * 1.5);
    halo.addColorStop(0, planet.atmos + '55');
    halo.addColorStop(1, planet.atmos + '00');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, r * 1.5, 0, Math.PI * 2);
    ctx.fill();
    if (planet.ring) drawRing(planet, true);
    // Directional light: the sun side is lit from Kestrel Prime.
    const lx = STAR.x - planet.x;
    const ly = STAR.y - planet.y;
    const ld = Math.hypot(lx, ly) || 1;
    const ldx = lx / ld;
    const ldy = ly / ld;
    const grad = ctx.createRadialGradient(
      planet.x + ldx * r * 0.35, planet.y + ldy * r * 0.4, r * 0.1,
      planet.x, planet.y, r,
    );
    grad.addColorStop(0, planet.accent);
    grad.addColorStop(0.45, planet.colour);
    grad.addColorStop(1, planet.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, r, 0, Math.PI * 2);
    ctx.fill();
    // Terrain, clipped to the disc.
    ctx.save();
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, r, 0, Math.PI * 2);
    ctx.clip();
    const px = (u) => planet.x + u * r;
    const py = (v) => planet.y + v * r;
    if (art) {
      if (planet.terrain === 'continents') {
        for (const b of art.blobs) {
          ctx.fillStyle = b.shade === 'accent' ? planet.accent : planet.dark;
          ctx.globalAlpha = b.shade === 'accent' ? 0.55 : 0.75;
          ctx.beginPath();
          ctx.arc(px(b.x), py(b.y), b.r * r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 3;
        for (const a of art.arcs) {
          ctx.beginPath();
          ctx.arc(px(a.x), py(a.y), a.r * r, a.a0, a.a1);
          ctx.stroke();
        }
      } else if (planet.terrain === 'lava') {
        for (const pts of art.cracks) {
          ctx.strokeStyle = 'rgba(255, 120, 40, 0.25)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          pts.forEach((pt, i) => { if (i === 0) ctx.moveTo(px(pt.x), py(pt.y)); else ctx.lineTo(px(pt.x), py(pt.y)); });
          ctx.stroke();
          ctx.strokeStyle = planet.accent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          pts.forEach((pt, i) => { if (i === 0) ctx.moveTo(px(pt.x), py(pt.y)); else ctx.lineTo(px(pt.x), py(pt.y)); });
          ctx.stroke();
        }
        ctx.fillStyle = planet.accent;
        for (const d of art.dots) {
          if (d.crater) continue;
          ctx.beginPath();
          ctx.arc(px(d.x), py(d.y), d.r * r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (planet.terrain === 'ocean') {
        ctx.strokeStyle = planet.accent;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 5;
        for (const a of art.arcs) {
          ctx.beginPath();
          ctx.arc(px(a.x), py(a.y), a.r * r, a.a0, a.a1);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(240, 248, 255, 0.85)';
        ctx.beginPath();
        ctx.ellipse(planet.x, planet.y - r * 0.88, r * 0.55, r * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(planet.x, planet.y + r * 0.88, r * 0.5, r * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (planet.terrain === 'bands') {
        for (const b of art.bands) {
          ctx.fillStyle = b.light ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)';
          ctx.fillRect(planet.x - r, planet.y + b.y * r - (b.h * r) / 2, r * 2, b.h * r);
        }
        if (art.storm) {
          ctx.fillStyle = 'rgba(200, 90, 40, 0.55)';
          ctx.beginPath();
          ctx.ellipse(px(art.storm.x), py(art.storm.y), art.storm.rx * r, art.storm.ry * r, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 200, 150, 0.5)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(px(art.storm.x), py(art.storm.y), art.storm.rx * r, art.storm.ry * r, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (planet.terrain === 'ice') {
        ctx.strokeStyle = '#7fb8d8';
        ctx.globalAlpha = 0.6;
        ctx.lineWidth = 1.5;
        for (const ln of art.lines) {
          ctx.beginPath();
          ctx.moveTo(px(ln.x1), py(ln.y1));
          ctx.lineTo(px(ln.x2), py(ln.y2));
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        for (const d of art.dots) {
          if (d.crater) continue;
          ctx.beginPath();
          ctx.arc(px(d.x), py(d.y), d.r * r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (planet.terrain === 'dunes') {
        ctx.strokeStyle = planet.dark;
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 4;
        for (const a of art.arcs) {
          ctx.beginPath();
          ctx.arc(px(a.x), py(a.y), a.r * r, a.a0, a.a1);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (planet.terrain === 'canopy') {
        for (const b of art.blobs) {
          ctx.fillStyle = planet.dark;
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.arc(px(b.x), py(b.y), b.r * r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = planet.accent;
        ctx.lineWidth = 2;
        for (const pts of art.cracks) {
          ctx.beginPath();
          pts.forEach((pt, i) => { if (i === 0) ctx.moveTo(px(pt.x), py(pt.y)); else ctx.lineTo(px(pt.x), py(pt.y)); });
          ctx.stroke();
        }
      } else if (planet.terrain === 'wisps') {
        ctx.strokeStyle = planet.accent;
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 3;
        for (const a of art.arcs) {
          ctx.beginPath();
          ctx.arc(px(a.x), py(a.y), a.r * r, a.a0, a.a1);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      // Craters on the rocky worlds.
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      for (const d of art.dots) {
        if (!d.crater) continue;
        ctx.beginPath();
        ctx.arc(px(d.x), py(d.y), d.r * r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Night side: the half turned away from Kestrel Prime falls dark.
    const night = ctx.createLinearGradient(
      planet.x - ldx * r, planet.y - ldy * r,
      planet.x + ldx * r, planet.y + ldy * r,
    );
    night.addColorStop(0, 'rgba(2, 4, 12, 0)');
    night.addColorStop(0.55, 'rgba(2, 4, 12, 0)');
    night.addColorStop(1, 'rgba(2, 4, 12, 0.6)');
    ctx.fillStyle = night;
    ctx.fillRect(planet.x - r, planet.y - r, r * 2, r * 2);
    ctx.restore();
    // Atmosphere rim on the lit side.
    const rimAngle = Math.atan2(ldy, ldx);
    ctx.strokeStyle = planet.atmos;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, r - 1, rimAngle - 1.1, rimAngle + 1.1);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (planet.ring) drawRing(planet, false);
    // Refuel zone, faintly marked for the gas giant.
    if (planet.refuel) {
      ctx.strokeStyle = 'rgba(242, 212, 146, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, r + 64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Scan ring: a dashed circle while it is a target, a green seal once charted.
    if (planet.scanned) {
      ctx.strokeStyle = PALETTE.green;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, r + 10, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(160, 200, 240, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(planet.x, planet.y, r + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Label: name, what it holds, and a surveyed tick.
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    text(planet.name.toUpperCase(), planet.x, planet.y - r - 22, 12, PALETTE.text, 'center', FONT, '700');
    const reward = planet.ore && planet.data
      ? `ORE ${planet.ore} · DATA ${planet.data}`
      : planet.ore ? `ORE ${planet.ore}` : `DATA ${planet.data}`;
    text(planet.scanned ? '✓ SURVEYED' : reward, planet.x, planet.y - r - 8, 10, planet.scanned ? PALETTE.green : PALETTE.muted, 'center', FONT_MONO);
    ctx.shadowBlur = 0;
  }

  function drawStation(time) {
    // The refuel radius, faintly marked.
    ctx.strokeStyle = 'rgba(111, 211, 232, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.arc(STATION.x, STATION.y, STATION.refuelRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.translate(STATION.x, STATION.y);
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, STATION.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, STATION.radius * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * STATION.radius * 0.55, Math.sin(a) * STATION.radius * 0.55);
      ctx.lineTo(Math.cos(a) * STATION.radius, Math.sin(a) * STATION.radius);
      ctx.stroke();
    }
    // Docking lights blink in turn.
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const on = Math.floor(time * 2 + i) % 2 === 0;
      ctx.fillStyle = on ? PALETTE.gold : 'rgba(242, 201, 76, 0.25)';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * STATION.radius, Math.sin(a) * STATION.radius, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    text('SOLACE STATION', STATION.x, STATION.y - STATION.radius - 22, 12, PALETTE.text, 'center', FONT, '700');
    text('HOME · REFUEL · REPAIR', STATION.x, STATION.y - STATION.radius - 8, 10, PALETTE.muted, 'center', FONT_MONO);
    ctx.shadowBlur = 0;
  }

  function drawAsteroid(rock) {
    const lx = STAR.x - rock.x;
    const ly = STAR.y - rock.y;
    const ld = Math.hypot(lx, ly) || 1;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    const grad = ctx.createRadialGradient(
      -rock.radius * 0.35, -rock.radius * 0.4, rock.radius * 0.1,
      0, 0, rock.radius * 1.15,
    );
    grad.addColorStop(0, '#a89a86');
    grad.addColorStop(0.55, '#8a7a68');
    grad.addColorStop(1, '#453c33');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#6b5d4e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < rock.points.length; i += 1) {
      const a = (i / rock.points.length) * Math.PI * 2;
      const r = rock.radius * rock.points[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Craters, placed from the rock's own outline so they never move.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2 + 0.6;
      const d = rock.radius * 0.35;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, rock.radius * (0.16 + 0.05 * rock.points[i % rock.points.length]), 0, Math.PI * 2);
      ctx.fill();
    }
    // A lit rim on the sun side.
    const rim = Math.atan2(ly / ld, lx / ld) - rock.rot;
    ctx.strokeStyle = 'rgba(255, 230, 190, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, rock.radius * 0.95, rim - 0.9, rim + 0.9);
    ctx.stroke();
    ctx.restore();
  }

  function drawShip(state, time) {
    const ship = state.ship;
    // Engine trail: fading exhaust points where the ship has been.
    if (state.thrustLevel > 0) {
      trail.unshift({ x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16, t: time });
      if (trail.length > 26) trail.length = 26;
    }
    for (const p of trail) {
      const age = time - p.t;
      if (age > 0.6) continue;
      const a = (1 - age / 0.6) * 0.5;
      ctx.fillStyle = `rgba(127, 212, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.5 + (1 - age / 0.6) * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    while (trail.length > 0 && time - trail[trail.length - 1].t > 0.6) trail.pop();
    ctx.save();
    ctx.translate(ship.x, ship.y);
    // Twin engine flames while burning.
    if (state.thrustLevel > 0) {
      for (const side of [-1, 1]) {
        const len = 20 + state.thrustLevel * 16 + Math.sin(time * 40 + side) * 4;
        const grad = ctx.createLinearGradient(0, 0, -Math.cos(ship.angle) * len, -Math.sin(ship.angle) * len);
        grad.addColorStop(0, 'rgba(255, 220, 140, 0.95)');
        grad.addColorStop(0.4, 'rgba(127, 212, 255, 0.75)');
        grad.addColorStop(1, 'rgba(127, 212, 255, 0)');
        ctx.fillStyle = grad;
        const bx = -Math.cos(ship.angle) * 12 - Math.sin(ship.angle) * side * 5;
        const by = -Math.sin(ship.angle) * 12 + Math.cos(ship.angle) * side * 5;
        const ex = bx - Math.cos(ship.angle) * len;
        const ey = by - Math.sin(ship.angle) * len;
        ctx.beginPath();
        ctx.moveTo(bx - Math.sin(ship.angle) * 3, by + Math.cos(ship.angle) * 3);
        ctx.lineTo(ex, ey);
        ctx.lineTo(bx + Math.sin(ship.angle) * 3, by - Math.cos(ship.angle) * 3);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.rotate(ship.angle + Math.PI / 2);
    // Invulnerability blink after a hit.
    if (state.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
    // Solar wings, swept back.
    ctx.fillStyle = '#2c4a6b';
    ctx.strokeStyle = '#7fa8cc';
    ctx.lineWidth = 1;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(side * 8 + (side < 0 ? -13 : 0), -2, 13, 5, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(127, 168, 204, 0.6)';
      ctx.beginPath();
      ctx.moveTo(side * 8 + (side < 0 ? -9 : 9), -2);
      ctx.lineTo(side * 8 + (side < 0 ? -9 : 9), 3);
      ctx.moveTo(side * 8 + (side < 0 ? -5 : 5), -2);
      ctx.lineTo(side * 8 + (side < 0 ? -5 : 5), 3);
      ctx.stroke();
      ctx.strokeStyle = '#7fa8cc';
    }
    // Engine nacelles at the stern.
    ctx.fillStyle = '#c8d2de';
    ctx.strokeStyle = '#8fa0b4';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(side * 6 - 3.5, 8, 7, 7, 2);
      ctx.fill();
      ctx.stroke();
    }
    // The Halcyon: a long survey hull, white with an orange spine.
    ctx.fillStyle = PALETTE.ship;
    ctx.strokeStyle = '#b8c4d4';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.lineTo(6, -8);
    ctx.lineTo(8, 6);
    ctx.lineTo(4, 13);
    ctx.lineTo(-4, 13);
    ctx.lineTo(-8, 6);
    ctx.lineTo(-6, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.shipTrim;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(3.5, 2);
    ctx.lineTo(-3.5, 2);
    ctx.closePath();
    ctx.fill();
    // Canopy: a cyan survey dome over the nose.
    ctx.fillStyle = '#7fd4ff';
    ctx.strokeStyle = '#2c4a6b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, -7, 3.4, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(-1, -9, 1.2, 2, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Nav lights: red port, green starboard, blinking in turn.
    const blink = Math.floor(time * 2) % 2 === 0;
    ctx.fillStyle = blink ? '#ff5a4e' : 'rgba(255, 90, 78, 0.25)';
    ctx.beginPath();
    ctx.arc(-9, 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = blink ? 'rgba(90, 230, 140, 0.25)' : '#5ae68c';
    ctx.beginPath();
    ctx.arc(9, 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawWaypoint(state, time) {
    const wp = state.waypoint;
    if (!wp) return;
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.lineTo(wp.x, wp.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 6 + 2 * Math.sin(time * 5);
    ctx.strokeStyle = PALETTE.waypoint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wp.x - pulse, wp.y);
    ctx.lineTo(wp.x + pulse, wp.y);
    ctx.moveTo(wp.x, wp.y - pulse);
    ctx.lineTo(wp.x, wp.y + pulse);
    ctx.stroke();
  }

  function drawScan(state) {
    const target = state.scanTarget;
    if (!target || state.status !== 'playing') return;
    const frac = target.scan / SCAN.seconds;
    const time = state.time;
    // Sensor beams: animated dashes running from the Halcyon to the world.
    const sx = state.ship.x;
    const sy = state.ship.y;
    ctx.save();
    ctx.setLineDash([10, 14]);
    ctx.lineDashOffset = -time * 60;
    ctx.strokeStyle = 'rgba(159, 232, 255, 0.18)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.beam;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.restore();
    // A sweeping beam circling the world as the scan fills.
    ctx.strokeStyle = 'rgba(159, 232, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius + 26, time * 1.6, time * 1.6 + 1.4);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.scanRing;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(target.x, target.y, target.radius + 18, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    text(`SCANNING ${target.name.toUpperCase()} — ${Math.floor(frac * 100)}%`, target.x, target.y + target.radius + 34, 12, PALETTE.scanRing, 'center', FONT, '700');
    ctx.shadowBlur = 0;
    // Planet info panel: a dossier strip along the bottom centre, so it never
    // covers the discovery log, the toast, or the world being scanned.
    const lines = wrapText(target.discovery, 76);
    const pw = 560;
    const ph = 52 + lines.length * 14;
    const px = (FIELD.width - pw) / 2;
    const py = FIELD.height - 28 - ph;
    panel(px, py, pw, ph, 0.88);
    text(`${target.name.toUpperCase()} — ${target.kind.toUpperCase()} WORLD`, px + 14, py + 16, 11, PALETTE.text, 'left', FONT, '700');
    const reward = target.ore && target.data
      ? `ORE +${target.ore}  ·  DATA +${target.data}`
      : target.ore ? `ORE +${target.ore}` : `DATA +${target.data}`;
    text(reward, px + 14, py + 36, 11, PALETTE.gold, 'left', FONT_MONO, '700');
    text(`SCAN ${Math.floor(frac * 100)}%`, px + pw - 14, py + 36, 11, PALETTE.scanRing, 'right', FONT_MONO, '700');
    lines.forEach((ln, i) => {
      text(ln, px + 14, py + 55 + i * 14, 10, PALETTE.muted, 'left', FONT);
    });
  }

  function drawChip(x, w, label, value, colour, icon) {
    panel(x, 18, w, 38, 0.6);
    ctx.fillStyle = colour;
    if (icon === 'ore') {
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        if (i === 0) ctx.moveTo(x + 14 + Math.cos(a) * 6, 37 + Math.sin(a) * 6);
        else ctx.lineTo(x + 14 + Math.cos(a) * 6, 37 + Math.sin(a) * 6);
      }
      ctx.closePath();
      ctx.fill();
    } else if (icon === 'data') {
      ctx.beginPath();
      ctx.moveTo(x + 14, 30);
      ctx.lineTo(x + 20, 37);
      ctx.lineTo(x + 14, 44);
      ctx.lineTo(x + 8, 37);
      ctx.closePath();
      ctx.fill();
    } else if (icon === 'credits') {
      ctx.beginPath();
      ctx.arc(x + 14, 37, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b1020';
      text('C', x + 14, 37.5, 9, '#0b1020', 'center', FONT, '800');
    } else {
      ctx.strokeStyle = colour;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + 14, 37, 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 10.5, 37);
      ctx.lineTo(x + 13, 40);
      ctx.lineTo(x + 18, 33.5);
      ctx.stroke();
    }
    text(label, x + 26, 29, 9, PALETTE.muted, 'left', FONT_MONO, '700');
    text(String(value), x + 26, 45, 14, PALETTE.text, 'left', FONT_MONO, '700');
  }

  function drawHud(state, screen) {
    const done = state.planets.filter((p) => p.scanned).length;
    const next = state.planets.filter((p) => !p.scanned)
      .map((p) => ({ p, d: Math.hypot(state.ship.x - p.x, state.ship.y - p.y) }))
      .sort((a, b) => a.d - b.d)[0];
    // Top bar: mission and objective, segmented meters, resource chips, clock.
    panel(12, 10, FIELD.width - 24, 56, 0.78);
    text('KESTREL REACH', 26, 26, 15, PALETTE.text, 'left', FONT, '800');
    const objective = done === 8
      ? 'OBJECTIVE — SURVEY COMPLETE'
      : `OBJECTIVE — CHART 8 WORLDS · NEXT: ${next.p.name.toUpperCase()} ${Math.round(next.d)}`;
    text(objective, 26, 50, 10, PALETTE.objective, 'left', FONT_MONO, '700');
    const fuelLow = state.fuel < 25;
    const fuelColour = fuelLow && Math.floor(state.time * 3) % 2 === 0 ? PALETTE.red : PALETTE.fuel;
    segBar(330, 20, 140, 15, state.fuel / 100, fuelColour, `FUEL ${Math.ceil(state.fuel)}`);
    segBar(330, 42, 140, 15, state.hull / 100, PALETTE.hull, `HULL ${Math.ceil(state.hull)}`);
    const credits = state.ore * 10 + state.data * 15;
    drawChip(490, 112, 'ORE', state.ore, PALETTE.gold, 'ore');
    drawChip(612, 112, 'DATA', state.data, PALETTE.cyan, 'data');
    drawChip(734, 150, 'CREDITS', credits, PALETTE.gold, 'credits');
    drawChip(894, 118, 'SURVEY', `${done}/8`, done === 8 ? PALETTE.green : PALETTE.text, 'survey');
    const mins = Math.floor(state.time / 60);
    const secs = Math.floor(state.time % 60).toString().padStart(2, '0');
    text(`T+ ${mins}:${secs}`, FIELD.width - 26, 28, 12, PALETTE.text, 'right', FONT_MONO, '700');
    text('M · MUTE', FIELD.width - 26, 50, 10, PALETTE.muted, 'right', FONT_MONO);

    // Discovery log, right side — colour-coded by kind.
    const logX = FIELD.width - 312;
    const logY = 78;
    const logH = 34 + state.log.length * 18;
    panel(logX, logY, 300, logH, 0.72);
    text('DISCOVERY LOG', logX + 12, logY + 16, 11, PALETTE.gold, 'left', FONT, '700');
    const kindColour = {
      resource: PALETTE.logResource,
      discovery: PALETTE.logDiscovery,
      damage: PALETTE.logDamage,
      warning: PALETTE.logWarning,
      info: PALETTE.logInfo,
    };
    state.log.forEach((line, i) => {
      const colour = i === 0 ? (kindColour[line.kind] || PALETTE.text) : PALETTE.muted;
      ctx.fillStyle = kindColour[line.kind] || PALETTE.muted;
      ctx.beginPath();
      ctx.arc(logX + 12, logY + 36 + i * 18, 2.5, 0, Math.PI * 2);
      ctx.fill();
      text(line.text, logX + 22, logY + 36 + i * 18, 11, colour, 'left', FONT_MONO);
    });

    // Hints along the bottom.
    if (screen === SCREEN_PLAY) {
      text('WASD / arrows — thrust    ·    Click — set course    ·    Space — focus scan    ·    P — pause', FIELD.width / 2, FIELD.height - 16, 11, PALETTE.muted, 'center', FONT_MONO);
    }
    // Refuel and flare callouts, right by the ship.
    if (state.refuelling) {
      text('⛽ REFUELLING…', state.ship.x, state.ship.y - 30, 12, PALETTE.fuel, 'center', FONT, '700');
    }
    if (state.inFlare) {
      text('⚠ SOLAR FLARE — GET CLEAR', state.ship.x, state.ship.y - 30, 12, PALETTE.red, 'center', FONT, '700');
    }
  }

  function drawToast(state) {
    const toast = state.toast;
    if (!toast || state.time >= toast.until) return;
    const remain = toast.until - state.time;
    const alpha = remain < 1 ? remain : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    const w = 560;
    const x = (FIELD.width - w) / 2;
    const y = 78;
    ctx.fillStyle = PALETTE.toastPanel;
    ctx.strokeStyle = PALETTE.toastGold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 52, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.toastGold;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 16);
    ctx.lineTo(x + 28, y + 26);
    ctx.lineTo(x + 22, y + 36);
    ctx.lineTo(x + 16, y + 26);
    ctx.closePath();
    ctx.fill();
    text('✦  ' + toast.title, x + 36, y + 19, 13, PALETTE.toastGold, 'left', FONT, '800');
    text(toast.sub, x + 36, y + 38, 11, PALETTE.text, 'left', FONT);
    ctx.restore();
  }

  function overlay(alpha) {
    ctx.fillStyle = `rgba(4, 7, 16, ${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function centrePanel(w, h) {
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    panel(x, y, w, h, 0.88);
    return { x, y, w, h };
  }

  /** A gold rule with a small diamond at its centre. */
  function goldRule(cx, y, w) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, y);
    ctx.lineTo(cx + w / 2, y);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(cx, y - 4);
    ctx.lineTo(cx + 4, y);
    ctx.lineTo(cx, y + 4);
    ctx.lineTo(cx - 4, y);
    ctx.closePath();
    ctx.fill();
  }

  /** A row of the eight worlds as dots: charted ones gold, the rest dim. */
  function worldDots(state, cx, y) {
    const r = 7;
    const gap = 26;
    const x0 = cx - ((state.planets.length - 1) * gap) / 2;
    state.planets.forEach((p, i) => {
      ctx.fillStyle = p.scanned ? p.accent : 'rgba(160, 180, 210, 0.25)';
      ctx.beginPath();
      ctx.arc(x0 + i * gap, y, p.scanned ? r : r - 1.5, 0, Math.PI * 2);
      ctx.fill();
      if (p.scanned) {
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x0 + i * gap, y, r + 2.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }

  function drawTitle(state, best) {
    overlay(0.42);
    // A wide orbit ring behind the title panel.
    ctx.strokeStyle = 'rgba(242, 201, 76, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(FIELD.width / 2, FIELD.height / 2, 470, 190, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(FIELD.width / 2 + 430, FIELD.height / 2 - 78, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.cyan;
    ctx.beginPath();
    ctx.arc(FIELD.width / 2 - 445, FIELD.height / 2 + 62, 3, 0, Math.PI * 2);
    ctx.fill();
    const p = centrePanel(660, 396);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
    text('KESTREL REACH', FIELD.width / 2, p.y + 58, 50, PALETTE.gold, 'center', FONT, '800');
    if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
    text('THE LAST SURVEY', FIELD.width / 2, p.y + 100, 15, PALETTE.cyan, 'center', FONT_MONO, '600');
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    goldRule(FIELD.width / 2, p.y + 126, 220);
    text('SS HALCYON · SURVEY VESSEL · 8 WORLDS · ONE LAST CHART', FIELD.width / 2, p.y + 148, 11, PALETTE.muted, 'center', FONT_MONO, '700');
    text('Pilot the survey vessel SS Halcyon. Chart all 8 worlds,', FIELD.width / 2, p.y + 184, 14, PALETTE.text, 'center');
    text('mind your fuel, and mind the rocks between them.', FIELD.width / 2, p.y + 206, 14, PALETTE.text, 'center');
    text('WASD / arrows — thrust      Click — set a course', FIELD.width / 2, p.y + 248, 13, PALETTE.muted, 'center', FONT_MONO);
    text('Slow down near a planet to scan it      Space — focus scan', FIELD.width / 2, p.y + 270, 13, PALETTE.muted, 'center', FONT_MONO);
    text('Refuel at Karga or Solace      P — pause      M — mute', FIELD.width / 2, p.y + 292, 13, PALETTE.muted, 'center', FONT_MONO);
    const blink = 0.65 + 0.35 * Math.sin(state.time * 3);
    ctx.globalAlpha = blink;
    text('— PRESS SPACE OR CLICK TO LAUNCH —', FIELD.width / 2, p.y + 336, 14, PALETTE.text, 'center', FONT, '700');
    ctx.globalAlpha = 1;
    if (best > 0) text(`Best survey: ${best} credits`, FIELD.width / 2, p.y + 368, 12, PALETTE.muted, 'center', FONT_MONO);
  }

  function drawPaused() {
    overlay(0.55);
    goldRule(FIELD.width / 2, FIELD.height / 2 - 44, 160);
    text('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10, 40, PALETTE.text, 'center', FONT, '800');
    text('Press P to resume', FIELD.width / 2, FIELD.height / 2 + 32, 14, PALETTE.muted, 'center', FONT_MONO);
  }

  function statsLines(state) {
    const mins = Math.floor(state.time / 60);
    const secs = Math.floor(state.time % 60).toString().padStart(2, '0');
    return [
      `Time ${mins}:${secs}`,
      `Helion ore ${state.ore}   ·   Survey data ${state.data}`,
      `Credits ${state.ore * 10 + state.data * 15}`,
      `Hull ${Math.ceil(state.hull)}%   ·   Fuel ${Math.ceil(state.fuel)}%`,
    ];
  }

  function drawOver(state, best) {
    overlay(0.55);
    const p = centrePanel(560, 350);
    text('MISSION FAILED', FIELD.width / 2, p.y + 52, 38, PALETTE.red, 'center', FONT, '800');
    goldRule(FIELD.width / 2, p.y + 80, 160);
    text(state.loseReason, FIELD.width / 2, p.y + 106, 13, PALETTE.text, 'center');
    worldDots(state, FIELD.width / 2, p.y + 136);
    statsLines(state).forEach((line, i) => {
      text(line, FIELD.width / 2, p.y + 172 + i * 24, 13, PALETTE.muted, 'center', FONT_MONO);
    });
    const done = state.planets.filter((x) => x.scanned).length;
    text(`Worlds charted: ${done} of 8`, FIELD.width / 2, p.y + 278, 13, PALETTE.text, 'center', FONT_MONO);
    text('— PRESS SPACE OR CLICK TO FLY AGAIN —', FIELD.width / 2, p.y + 312, 13, PALETTE.text, 'center', FONT, '700');
    if (best > 0) text(`Best survey: ${best} credits`, FIELD.width / 2, p.y + 336, 11, PALETTE.muted, 'center', FONT_MONO);
  }

  function drawWin(state, best) {
    overlay(0.45);
    const p = centrePanel(620, 380);
    text('SURVEY COMPLETE', FIELD.width / 2, p.y + 54, 38, PALETTE.green, 'center', FONT, '800');
    goldRule(FIELD.width / 2, p.y + 82, 200);
    text('The Kestrel Reach is charted. Every world answers.', FIELD.width / 2, p.y + 108, 14, PALETTE.text, 'center');
    worldDots(state, FIELD.width / 2, p.y + 138);
    statsLines(state).forEach((line, i) => {
      text(line, FIELD.width / 2, p.y + 172 + i * 24, 14, PALETTE.text, 'center', FONT_MONO);
    });
    text('All 8 worlds surveyed ✓', FIELD.width / 2, p.y + 282, 14, PALETTE.gold, 'center', FONT_MONO, '700');
    text('— PRESS SPACE OR CLICK TO FLY AGAIN —', FIELD.width / 2, p.y + 322, 13, PALETTE.text, 'center', FONT, '700');
    if (best > 0) text(`Best survey: ${best} credits`, FIELD.width / 2, p.y + 352, 11, PALETTE.muted, 'center', FONT_MONO);
  }

  /** Paint one frame. `screen` is one of the SCREEN_* constants. */
  function draw(state, screen, best) {
    frame();
    const time = state.time;
    drawStarfield(time);
    drawStar(time);
    for (const planet of state.planets) drawPlanet(planet, time);
    drawStation(time);
    for (const rock of state.asteroids) drawAsteroid(rock);
    drawWaypoint(state, time);
    drawShip(state, time);
    drawScan(state);
    if (screen !== SCREEN_TITLE) drawHud(state, screen);
    if (screen === SCREEN_PLAY) drawToast(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
    else if (screen === SCREEN_WIN) drawWin(state, best);
    // A red edge when the hull is critical.
    if (state.hull < 25 && state.status === 'playing') {
      const pulse = 0.12 + 0.08 * Math.sin(time * 4);
      ctx.strokeStyle = `rgba(255, 80, 60, ${pulse})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  return { draw };
}
