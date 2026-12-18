/**
 * Mockups for the business stationery products, written to
 * public/images/catalog/<id>.jpg:
 *
 *   node scripts/buildStationeryMockups.mjs
 *
 * Unlike scripts/buildCatalogMockups.mjs this needs no downloaded photos: it
 * prints over two pictures already in the repo (the notebook on a wooden table
 * and the hands holding a sheet, both free-licence Pexels photos). The
 * businesses on them are invented samples.
 */
import path from "node:path";
import sharp from "sharp";

const dir = path.resolve("public/images/catalog");
const file = (id) => path.join(dir, `${id}.jpg`);
const SIZE = 1200;

const INK = "#1f2328";
const GREY = "#6f7780";
const GREEN = "#1f5a43";
const GOLD = "#c08a2e";
const BLUE = "#1f3f77";
const RED = "#b3261e";
const SANS = "Segoe UI, Arial, sans-serif";
const SERIF = "Georgia, serif";

const text = (x, y, size, content, { fill = INK, weight = 400, family = SANS, anchor = "start", spacing = 0 } = {}) =>
  `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" font-weight="${weight}" letter-spacing="${spacing}" text-anchor="${anchor}" fill="${fill}">${content}</text>`;
const hline = (x1, x2, y, colour = INK, width = 1.5) =>
  `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${colour}" stroke-width="${width}"/>`;
const vline = (x, y1, y2, colour = INK, width = 1.5) =>
  `<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" stroke="${colour}" stroke-width="${width}"/>`;

/** One page of the bill book, w × h, for an invented hardware shop. */
const billPage = (w, h) => {
  const m = w * 0.06;
  const r = w - m;
  const table = { top: h * 0.335, head: h * 0.045, bottom: h * 0.8 };
  const cols = [m, m + w * 0.09, m + w * 0.5, m + w * 0.61, m + w * 0.73, r];
  const rows = [
    ["1", "Wall Paint, White 20 L", "2", "2,450", "4,900"],
    ["2", "Paint Roller 9 in", "4", "120", "480"],
    ["3", "Door Hinge, Steel", "12", "45", "540"],
  ];
  const rowH = h * 0.046;
  const label = { size: w * 0.026, y: table.top + table.head * 0.67 };
  return `
    ${text(m, h * 0.045, w * 0.024, "GSTIN: 10XXXXX0000X1ZX", { fill: BLUE })}
    ${text(r, h * 0.045, w * 0.024, "Mob: 90000 12345", { fill: BLUE, anchor: "end" })}
    ${text(w / 2, h * 0.102, w * 0.066, "Kosi Valley Hardware", { fill: BLUE, weight: 700, family: SERIF, anchor: "middle" })}
    ${text(w / 2, h * 0.132, w * 0.026, "Paints · Pipes · Tools · Electricals", { fill: BLUE, anchor: "middle", spacing: 1 })}
    ${text(w / 2, h * 0.157, w * 0.023, "Main Road, Purnia, Bihar 854301", { fill: GREY, anchor: "middle" })}
    <rect x="${w / 2 - w * 0.155}" y="${h * 0.175}" width="${w * 0.31}" height="${h * 0.036}" rx="${h * 0.018}" fill="${BLUE}"/>
    ${text(w / 2, h * 0.2, w * 0.031, "TAX INVOICE", { fill: "#fff", weight: 700, anchor: "middle", spacing: 2 })}
    ${text(m, h * 0.25, w * 0.029, "No.", { fill: BLUE })}
    ${text(m + w * 0.07, h * 0.251, w * 0.042, "0451", { fill: RED, weight: 700 })}
    ${text(w * 0.64, h * 0.25, w * 0.029, "Date", { fill: BLUE })}${hline(w * 0.72, r, h * 0.253, GREY, 1)}
    ${text(m, h * 0.298, w * 0.029, "M/s", { fill: BLUE })}${hline(m + w * 0.07, r, h * 0.301, GREY, 1)}
    <rect x="${m}" y="${table.top}" width="${r - m}" height="${table.head}" fill="${BLUE}" fill-opacity=".12"/>
    <rect x="${m}" y="${table.top}" width="${r - m}" height="${table.bottom - table.top}" fill="none" stroke="${BLUE}" stroke-width="2"/>
    ${hline(m, r, table.top + table.head, BLUE)}
    ${cols.slice(1, -1).map((x) => vline(x, table.top, table.bottom, BLUE)).join("")}
    ${["#", "Particulars", "Qty", "Rate", "Amount"]
      .map((name, i) => text((cols[i] + cols[i + 1]) / 2, label.y, label.size, name, { fill: BLUE, weight: 700, anchor: "middle" }))
      .join("")}
    ${rows
      .map((row, i) => {
        const y = table.top + table.head + rowH * (i + 0.72);
        return row
          .map((cell, c) => {
            const numeric = c !== 1;
            const x = numeric ? (c === 4 ? cols[5] - w * 0.02 : (cols[c] + cols[c + 1]) / 2) : cols[1] + w * 0.02;
            return text(x, y, w * 0.026, cell, { anchor: c === 4 ? "end" : numeric ? "middle" : "start" });
          })
          .join("");
      })
      .join("")}
    ${hline(m, r, table.bottom - h * 0.05, BLUE)}
    ${text(cols[2] - w * 0.02, table.bottom - h * 0.017, w * 0.03, "Total ₹", { fill: BLUE, weight: 700, anchor: "end" })}
    ${text(r - w * 0.02, table.bottom - h * 0.017, w * 0.032, "5,920", { weight: 700, anchor: "end" })}
    ${text(m, h * 0.85, w * 0.023, "Goods once sold will not be taken back.", { fill: GREY })}
    ${text(r, h * 0.86, w * 0.026, "For Kosi Valley Hardware", { fill: BLUE, weight: 700, anchor: "end" })}
    ${hline(w * 0.66, r, h * 0.935, GREY, 1)}
    ${text(r, h * 0.96, w * 0.023, "Authorised signatory", { fill: GREY, anchor: "end" })}`;
};

/** The bill book on the table: binding strip, top copy, pink second copy. */
const billBook = () => {
  // The notebook's outline in exercise-notebooks.jpg.
  const book = { x: 315, y: 248, w: 565, h: 796 };
  const strip = 42;
  const pageX = book.x + strip;
  const page = { w: book.w - strip - 12, h: book.h - 14 };
  return `<defs>
      <linearGradient id="strip" x1="0" x2="1"><stop offset="0" stop-color="#16305c"/><stop offset=".5" stop-color="#2b5196"/><stop offset="1" stop-color="#183463"/></linearGradient>
      <linearGradient id="fold" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
      <linearGradient id="light" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset="1" stop-color="#6b4a2a" stop-opacity=".12"/></linearGradient>
    </defs>
    <rect x="${book.x}" y="${book.y}" width="${book.w}" height="${book.h}" fill="#e9b9c2"/>
    ${[4, 8].map((d) => hline(pageX, book.x + book.w, book.y + book.h - d, "#c98f9b", 1)).join("")}
    ${[4, 8].map((d) => vline(book.x + book.w - d, book.y, book.y + book.h, "#c98f9b", 1)).join("")}
    <rect x="${pageX}" y="${book.y}" width="${page.w}" height="${page.h}" fill="#fdfcf8"/>
    <g transform="translate(${pageX + 10} ${book.y})">${billPage(page.w - 10, page.h)}</g>
    <rect x="${pageX}" y="${book.y}" width="26" height="${page.h}" fill="url(#fold)"/>
    <rect x="${book.x}" y="${book.y}" width="${strip}" height="${book.h}" fill="url(#strip)"/>
    ${[0.2, 0.8].map((t) => `<rect x="${book.x + 18}" y="${book.y + book.h * t - 22}" width="5" height="44" rx="2.5" fill="#cfd6df"/>`).join("")}
    <rect x="${book.x}" y="${book.y}" width="${book.w}" height="${book.h}" fill="url(#light)"/>`;
};

/** Grey bars standing in for typed lines. */
const bars = (x, y, widths, gap) =>
  widths
    .map((w, i) => `<rect x="${x}" y="${y + i * gap}" width="${w}" height="6" rx="3" fill="#8f98a3" fill-opacity=".55"/>`)
    .join("");

/**
 * A letterhead for an invented interiors firm, printed on the sheet in
 * school-letterheads.jpg (mirrored, so the two pictures look different).
 */
const letterhead = () => {
  const left = 320;
  const right = 812;
  return `
    <filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="5"/></filter>
    <rect x="298" y="176" width="532" height="772" fill="#f2f3f8" filter="url(#soft)"/>
    <rect x="262" y="946" width="604" height="66" fill="${GREEN}"/>
    <rect x="262" y="940" width="604" height="6" fill="${GOLD}"/>
    <g transform="translate(${left} 196)">
      <rect width="74" height="74" rx="14" fill="${GREEN}"/>
      <path d="M16 46 L37 22 L58 46" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M25 46 V58 H49 V46" fill="none" stroke="${GOLD}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
    ${text(left + 92, 232, 34, "Northwind Interiors", { fill: GREEN, weight: 700, family: SERIF })}
    ${text(left + 93, 258, 14, "HOMES · SHOPS · OFFICES", { fill: GOLD, weight: 700, spacing: 3 })}
    ${hline(left, right, 292, GREEN, 2)}
    ${text(left, 326, 14, "Ref: NI/2026/087", { fill: GREY })}
    ${text(right, 326, 14, "Date: 18 December 2026", { fill: GREY, anchor: "end" })}
    ${bars(left, 366, [110, 210, 170], 20)}
    ${text(left, 462, 16, "Subject: Quotation for shop interior work", { weight: 700 })}
    ${bars(left, 492, [490, 470, 484, 455, 478, 300], 21)}
    ${bars(left, 640, [482, 490, 462, 250], 21)}
    ${text(right, 800, 15, "For Northwind Interiors", { fill: GREEN, weight: 700, anchor: "end" })}
    ${hline(right - 190, right, 862, GREY, 1)}
    ${text(right, 884, 13, "Proprietor", { fill: GREY, anchor: "end" })}
    ${text(564, 976, 15, "Line Bazar, Purnia, Bihar 854301", { fill: "#fff", anchor: "middle" })}
    ${text(564, 998, 13, "+91 90000 12345  ·  GSTIN 10XXXXX0000X1ZX", { fill: "#dce8e1", anchor: "middle" })}`;
};

const overlay = (body) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE * 2}" height="${SIZE * 2}" viewBox="0 0 ${SIZE} ${SIZE}">${body}</svg>`,
    ),
  )
    .resize(SIZE, SIZE)
    .png()
    .toBuffer();

const build = async ({ id, base, mirror = false, body }) => {
  const photo = await sharp(file(base)).flop(mirror).toBuffer();
  await sharp(photo)
    .composite([{ input: await overlay(body) }])
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(file(id));
  console.log("wrote", id);
};

await build({ id: "bill-books", base: "exercise-notebooks", body: billBook() });
await build({ id: "business-letterheads", base: "school-letterheads", mirror: true, body: letterhead() });
