/**
 * Pictures for the owner's "Register" product, written to
 * public/images/catalog/office-register.jpg and office-register-inside.jpg:
 *
 *   node scripts/buildRegisterMockup.mjs <folder with the base photos>
 *
 * The base photos (free Pexels licence) are not committed. Download them as
 *   cover.jpg   pexels.com/photo/6373304 at ?w=3000
 *   inside.jpg  pexels.com/photo/942872  at ?w=1800
 */
import path from "node:path";
import sharp from "sharp";

const [, , baseDir] = process.argv;
if (!baseDir) {
  console.error("Usage: node scripts/buildRegisterMockup.mjs <base photo folder>");
  process.exit(1);
}
const out = (name) => path.resolve("public/images/catalog", `${name}.jpg`);
const SIZE = 1200;

/** Solves the 3×3 projection that takes the rectangle w × h to four corners (TL, TR, BR, BL). */
const projection = (w, h, corners) => {
  const from = [[0, 0], [w, 0], [w, h], [0, h]];
  const rows = [];
  from.forEach(([x, y], i) => {
    const [u, v] = corners[i];
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let c = 0; c < 8; c += 1) {
    let pivot = c;
    for (let r = c + 1; r < 8; r += 1) if (Math.abs(rows[r][c]) > Math.abs(rows[pivot][c])) pivot = r;
    [rows[c], rows[pivot]] = [rows[pivot], rows[c]];
    for (let r = 0; r < 8; r += 1) {
      if (r === c) continue;
      const k = rows[r][c] / rows[c][c];
      for (let i = c; i < 9; i += 1) rows[r][i] -= k * rows[c][i];
    }
  }
  return [...rows.map((row, i) => row[8] / row[i]), 1];
};

const invert = ([a, b, c, d, e, f, g, h, i]) => [
  e * i - f * h, c * h - b * i, b * f - c * e,
  f * g - d * i, a * i - c * g, c * d - a * f,
  d * h - e * g, b * g - a * h, a * e - b * d,
];

/** Draws a flat w × h picture onto the four corners of a transparent canvas. */
const warp = async (svg, w, h, corners, canvas) => {
  const src = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  const m = invert(projection(w, h, corners));
  const dst = Buffer.alloc(canvas.w * canvas.h * 4);
  const sample = [0.25, 0.75];
  for (let y = 0; y < canvas.h; y += 1) {
    for (let x = 0; x < canvas.w; x += 1) {
      const sum = [0, 0, 0, 0];
      for (const sy of sample) {
        for (const sx of sample) {
          const px = x + sx;
          const py = y + sy;
          const z = m[6] * px + m[7] * py + m[8];
          const u = Math.floor((m[0] * px + m[1] * py + m[2]) / z);
          const v = Math.floor((m[3] * px + m[4] * py + m[5]) / z);
          if (u < 0 || v < 0 || u >= w || v >= h) continue;
          const s = (v * w + u) * 4;
          const alpha = src[s + 3];
          for (let i = 0; i < 3; i += 1) sum[i] += src[s + i] * alpha;
          sum[3] += alpha;
        }
      }
      if (!sum[3]) continue;
      const t = (y * canvas.w + x) * 4;
      for (let i = 0; i < 3; i += 1) dst[t + i] = sum[i] / sum[3];
      dst[t + 3] = sum[3] / 4;
    }
  }
  return sharp(dst, { raw: { width: canvas.w, height: canvas.h, channels: 4 } }).png().toBuffer();
};

const NAVY = "#24406b";
const CLOTH = "#8c2332";
const PAPER = "#f6efdd";

/** A hardbound office register: navy boards, maroon cloth spine and corners, paper label. */
const coverArt = (w, h) => {
  const spine = w * 0.135;
  const corner = w * 0.15;
  const label = { x: w * 0.25, y: h * 0.17, w: w * 0.63, h: h * 0.42 };
  const mid = label.x + label.w / 2;
  const line = (i, name) => {
    const y = label.y + label.h * (0.55 + i * 0.16);
    return `<text x="${label.x + label.w * 0.1}" y="${y}" font-family="Georgia, serif" font-size="${w * 0.034}" fill="${NAVY}">${name}</text>
      <line x1="${label.x + label.w * 0.34}" x2="${label.x + label.w * 0.9}" y1="${y + 4}" y2="${y + 4}" stroke="${NAVY}" stroke-opacity=".6" stroke-width="2"/>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs>
      <filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .9 -.32"/></filter>
      <pattern id="weave" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 1H6M0 4H6" stroke="#000" stroke-opacity=".16"/><path d="M1 0V6M4 0V6" stroke="#fff" stroke-opacity=".09"/></pattern>
      <linearGradient id="hinge" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".22" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-color="#000" stop-opacity=".25"/><stop offset=".62" stop-color="#000" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="${NAVY}"/>
    <rect width="${w}" height="${h}" filter="url(#grain)" opacity=".35"/>
    ${[
      `M0 0H${spine}V${h}H0Z`,
      `M${w - corner} 0H${w}V${corner}Z`,
      `M${w - corner} ${h}H${w}V${h - corner}Z`,
    ]
      .map((d) => `<path d="${d}" fill="${CLOTH}"/><path d="${d}" fill="url(#weave)"/>`)
      .join("")}
    <rect width="${spine}" height="${h}" fill="url(#hinge)"/>
    <line x1="${spine}" x2="${spine}" y1="0" y2="${h}" stroke="#000" stroke-opacity=".35" stroke-width="3"/>
    <rect x="${label.x + 3}" y="${label.y + 5}" width="${label.w}" height="${label.h}" rx="6" fill="#000" fill-opacity=".3"/>
    <rect x="${label.x}" y="${label.y}" width="${label.w}" height="${label.h}" rx="6" fill="${PAPER}"/>
    <rect x="${label.x + 16}" y="${label.y + 16}" width="${label.w - 32}" height="${label.h - 32}" fill="none" stroke="${CLOTH}" stroke-width="4"/>
    <rect x="${label.x + 25}" y="${label.y + 25}" width="${label.w - 50}" height="${label.h - 50}" fill="none" stroke="${CLOTH}" stroke-width="1.5"/>
    <text x="${mid}" y="${label.y + label.h * 0.26}" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="${w * 0.08}" letter-spacing="5" fill="${CLOTH}">REGISTER</text>
    <text x="${mid}" y="${label.y + label.h * 0.37}" text-anchor="middle" font-family="Georgia, serif" font-size="${w * 0.032}" letter-spacing="4" fill="${NAVY}">400 PAGES</text>
    ${["Name", "Subject", "Year"].map((name, i) => line(i, name)).join("")}
  </svg>`;
};

const buildCover = async () => {
  const crop = { left: 822, top: 530, w: 1240, h: 1240 };
  // The white book's front board in the photo, in cover.jpg pixels.
  const corners = [[1052, 641], [1775, 618], [1833, 1657], [1050, 1681]].map(([x, y]) => [x - crop.left, y - crop.top]);
  const w = 1000;
  const h = 1400;
  const art = await warp(coverArt(w, h), w, h, corners, crop);
  const printed = await sharp(path.join(baseDir, "cover.jpg"))
    .extract({ left: crop.left, top: crop.top, width: crop.w, height: crop.h })
    .composite([{ input: art, blend: "multiply" }])
    .toBuffer();
  await sharp(printed).resize(SIZE, SIZE).jpeg({ quality: 84, mozjpeg: true }).toFile(out("office-register"));
};

/** Ruled lines and a margin on the open book, following each page's slight curve. */
const ruling = () => {
  const lines = [];
  const left = { x1: 296, x2: 758, top: 122, bottom: 832 };
  const right = { x1: 768, x2: 1278, top: 122, bottom: 832 };
  const count = 24;
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const y = left.top + (left.bottom - left.top) * t;
    const lift = 20 * (1 - t) - 4 * t;
    const style = i === 0 ? `stroke="#b8404c" stroke-width="1.8" stroke-opacity=".8"` : `stroke="#5f7fb0" stroke-width="1.2" stroke-opacity=".75"`;
    lines.push(`<path d="M${left.x1} ${y}C${left.x1 + 150} ${y - lift} ${left.x2 - 150} ${y - lift} ${left.x2} ${y}" ${style}/>`);
    lines.push(`<path d="M${right.x1} ${y}Q${right.x1 + 120} ${y - lift / 4} ${right.x2} ${y + 3}" ${style}/>`);
  }
  for (const [x, top, bottom] of [[368, 56, 860], [374, 56, 860], [842, 62, 853], [848, 62, 853]]) {
    lines.push(`<path d="M${x} ${top}V${bottom}" stroke="#b8404c" stroke-width="1.4" stroke-opacity=".75"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="993" fill="none">${lines.join("")}</svg>`;
};

const buildInside = async () => {
  const ruled = await sharp(path.join(baseDir, "inside.jpg"))
    .resize(1500, 993, { fit: "fill" })
    .composite([{ input: Buffer.from(ruling()), blend: "multiply" }])
    .toBuffer();
  await sharp(ruled)
    .extract({ left: 400, top: 0, width: 993, height: 993 })
    .modulate({ brightness: 1.08 })
    .resize(SIZE, SIZE)
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(out("office-register-inside"));
};

await buildCover();
await buildInside();
console.log("Wrote office-register.jpg and office-register-inside.jpg");
