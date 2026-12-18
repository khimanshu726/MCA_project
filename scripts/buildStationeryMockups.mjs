/**
 * Mockups for the business stationery products, written to
 * public/images/catalog/<id>.jpg:
 *
 *   node scripts/buildStationeryMockups.mjs
 *
 * Unlike scripts/buildCatalogMockups.mjs this needs no downloaded photos: it
 * prints over finished pictures already in the repo (all based on free-licence
 * Pexels photos), covering the school design that was on them. The businesses
 * shown are invented samples.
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

/* ------------------------------------------------------------------ */
/* Northwind Interiors: envelopes, folder and ID card                  */
/* ------------------------------------------------------------------ */

/** The house mark on its green tile, size × size. */
const mark = (x, y, size, { tile = GREEN, roof = "#fff", door = GOLD } = {}) =>
  `<g transform="translate(${x} ${y}) scale(${size / 74})">
    <rect width="74" height="74" rx="14" fill="${tile}"/>
    <path d="M16 46 L37 22 L58 46" fill="none" stroke="${roof}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M25 46 V58 H49 V46" fill="none" stroke="${door}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  </g>`;

const polygon = (points, fill, extra = "") =>
  `<polygon points="${points.map((p) => p.join(",")).join(" ")}" fill="${fill}" ${extra}/>`;

/**
 * Draws a w × h design on a four-sided face of the photo. The photos' faces
 * are close enough to parallelograms that the first three corners do.
 */
const onFace = ([tl, tr, , bl], w, h, body) =>
  `<g transform="matrix(${(tr[0] - tl[0]) / w} ${(tr[1] - tl[1]) / w} ${(bl[0] - tl[0]) / h} ${(bl[1] - tl[1]) / h} ${tl[0]} ${tl[1]})">${body}</g>`;

const envelopes = () => {
  const faces = [
    [[118, 358], [733, 50], [909, 230], [272, 561]],
    [[320, 628], [961, 280], [1164, 478], [500, 871]],
  ];
  const w = 900;
  const h = 340;
  const front = `
    ${mark(40, 36, 78)}
    ${text(136, 76, 36, "Northwind Interiors", { fill: GREEN, weight: 700, family: SERIF })}
    ${text(137, 104, 16, "Line Bazar, Purnia, Bihar 854301", { fill: GREY })}
    ${text(500, 176, 19, "To,", { fill: GREY })}
    ${[250, 300, 230].map((length, i) => hline(530, 530 + length, 196 + i * 34, "#8f98a3", 4)).join("")}
    <rect x="40" y="292" width="300" height="5" fill="${GOLD}"/>
    ${text(40, 280, 15, "+91 90000 12345", { fill: GREEN, weight: 700, spacing: 1 })}`;
  return `<defs><linearGradient id="env" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3f1ec"/><stop offset="1" stop-color="#dcd8d0"/></linearGradient></defs>
    ${faces.map((face) => polygon(face, "url(#env)", 'stroke="#e9e6df" stroke-width="2" stroke-linejoin="round"') + onFace(face, w, h, front)).join("")}`;
};

const folder = () => {
  const face = [[352, 121], [936, 146], [861, 1070], [268, 970]];
  const body = `
    ${mark(60, 90, 96, { tile: "#ffffff", roof: GREEN })}
    ${text(60, 258, 36, "Northwind Interiors", { fill: "#fff", weight: 700, family: SERIF })}
    ${text(61, 296, 17, "HOMES · SHOPS · OFFICES", { fill: "#e9c987", weight: 700, spacing: 3 })}
    <rect x="60" y="330" width="90" height="5" fill="${GOLD}"/>
    ${text(60, 720, 20, "Project file", { fill: "#e9c987", weight: 700, spacing: 2 })}
    ${hline(60, 400, 768, "#cfe0d7", 1.5)}
    ${hline(60, 400, 812, "#cfe0d7", 1.5)}`;
  return `<defs><linearGradient id="cover" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a6b51"/><stop offset="1" stop-color="#184a37"/></linearGradient></defs>
    ${polygon(face, "url(#cover)", 'stroke="#1b4f3b" stroke-width="2" stroke-linejoin="round"')}
    ${[0.06, 0.115].map((t) => `<line x1="${352 + 584 * t}" y1="${121 + 25 * t}" x2="${268 + 593 * t}" y2="${970 + 100 * t}" stroke="#0f3526" stroke-opacity=".45" stroke-width="2"/>`).join("")}
    ${onFace(face, 590, 850, body)}
    <line x1="840" y1="140" x2="738" y2="1052" stroke="#000" stroke-opacity=".3" stroke-width="8"/>
    <line x1="838" y1="138" x2="736" y2="1052" stroke="#15171a" stroke-width="6" stroke-linecap="round"/>`;
};

const idCard = () => {
  const x = 346;
  const y = 416;
  const w = 398;
  const h = 631;
  const cx = x + w / 2;
  return `<defs><linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity=".16"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <clipPath id="photo"><circle cx="${cx}" cy="${y + 208}" r="84"/></clipPath></defs>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#dfe0e4"/>
    <path d="M${x} ${y} H${x + w} V${y + 170} Q${cx} ${y + 250} ${x} ${y + 170} Z" fill="${GREEN}"/>
    ${mark(x + 28, y + 26, 52, { tile: "#e8ebe9", roof: GREEN })}
    ${text(x + 94, y + 51, 23, "Northwind Interiors", { fill: "#eef2f0", weight: 700, family: SERIF })}
    ${text(x + 95, y + 73, 12, "PURNIA, BIHAR", { fill: "#e0c07f", weight: 700, spacing: 2 })}
    <circle cx="${cx}" cy="${y + 208}" r="92" fill="#e8e9ec"/>
    <circle cx="${cx}" cy="${y + 208}" r="84" fill="#c3cbd1"/>
    <g clip-path="url(#photo)" fill="#8c99a3"><circle cx="${cx}" cy="${y + 188}" r="32"/><ellipse cx="${cx}" cy="${y + 290}" rx="62" ry="58"/></g>
    ${text(cx, y + 352, 33, "Neha Kumari", { fill: GREEN, weight: 700, family: SERIF, anchor: "middle" })}
    ${text(cx, y + 382, 18, "Design Manager", { fill: "#9a6b1c", weight: 700, anchor: "middle" })}
    ${[["Employee ID", "NI-0042"], ["Department", "Design"], ["Blood group", "O+"], ["Phone", "90000 12345"]]
      .map(([k, v], i) => text(x + 48, y + 430 + i * 31, 16, k, { fill: GREY }) + text(x + w - 48, y + 430 + i * 31, 16, v, { weight: 700, anchor: "end" }))
      .join("")}
    <rect x="${x}" y="${y + h - 64}" width="${w}" height="64" fill="${GREEN}"/>
    ${text(cx, y + h - 25, 17, "EMPLOYEE", { fill: "#eef2f0", weight: 700, anchor: "middle", spacing: 6 })}
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#sheen)"/>`;
};

/* ------------------------------------------------------------------ */
/* Receipt book, challan book, notepad, labels                         */
/* ------------------------------------------------------------------ */

const PLUM = "#6d2348";

const receiptBook = () => {
  const face = [[262, 484], [1011, 469], [1016, 961], [265, 982]];
  const w = 750;
  const h = 494;
  const left = 84;
  const right = w - 34;
  const field = (y, name, value, from) =>
    text(left, y, 19, name, { fill: PLUM }) + hline(left + from, right, y + 5, GREY, 1) + text(left + from + 12, y - 1, 20, value, { family: "Segoe Script, Segoe Print, cursive", fill: BLUE });
  const body = `
    <rect width="${w}" height="${h}" fill="#f1f2f4"/>
    <rect x="${w - 8}" width="8" height="${h}" fill="#ecd98f"/><rect y="${h - 7}" width="${w}" height="7" fill="#e3cd7b"/>
    ${vline(w - 4, 0, h, "#c5ac52", 1)}
    <rect width="50" height="${h}" fill="${PLUM}"/><rect x="50" width="16" height="${h}" fill="#000" fill-opacity=".07"/>
    ${[110, 364].map((y) => `<rect x="22" y="${y}" width="5" height="36" rx="2.5" fill="#d9cdd3"/>`).join("")}
    ${text(left, 62, 37, "Kosi Valley Traders", { fill: PLUM, weight: 700, family: SERIF })}
    ${text(left, 90, 16, "Main Road, Purnia, Bihar 854301  ·  90000 12345", { fill: GREY })}
    <rect x="${right - 132}" y="32" width="132" height="38" rx="19" fill="${PLUM}"/>
    ${text(right - 66, 58, 19, "RECEIPT", { fill: "#fff", weight: 700, anchor: "middle", spacing: 2 })}
    ${hline(left, right, 112, PLUM, 2)}
    ${text(left, 150, 19, "No.", { fill: PLUM })}${text(left + 38, 151, 25, "0218", { fill: RED, weight: 700 })}
    ${text(right - 190, 150, 19, "Date", { fill: PLUM })}${hline(right - 142, right, 155, GREY, 1)}
    ${text(right - 130, 149, 19, "18-12-26", { family: "Segoe Script, Segoe Print, cursive", fill: BLUE })}
    ${field(206, "Received from", "Rakesh Kumar", 136)}
    ${field(258, "the sum of rupees", "Four thousand five hundred only", 168)}
    ${field(310, "towards", "Advance for order", 86)}
    <rect x="${left}" y="358" width="190" height="60" rx="8" fill="#fff" stroke="${PLUM}" stroke-width="2"/>
    ${text(left + 18, 398, 28, "₹ 4,500/-", { weight: 700 })}
    ${text(left, 450, 14, "Cash  ·  Cheque  ·  UPI", { fill: GREY })}
    ${hline(right - 200, right, 420, GREY, 1)}
    ${text(right, 444, 15, "Receiver's signature", { fill: GREY, anchor: "end" })}`;
  return polygon(face, "#f1f2f4", 'stroke="#f1f2f4" stroke-width="3"') + onFace(face, w, h, body);
};

const challanBook = () => {
  const face = [[382, 287], [823, 293], [813, 916], [364, 906]];
  const ORANGE = "#b4501b";
  const w = 445;
  const h = 622;
  const m = 24;
  const r = w - m - 6;
  const cols = [m, m + 38, m + 270, r];
  const top = 246;
  const bottom = 496;
  const rows = [
    ["1", "Cement bags, 50 kg", "40 bags"],
    ["2", "TMT bar, 12 mm", "25 pcs"],
    ["3", "Binding wire", "10 kg"],
  ];
  const body = `
    <rect width="${w}" height="${h}" fill="#f6f6f5"/>
    <rect x="${w - 7}" width="7" height="${h}" fill="#bfd9ea"/><rect y="${h - 7}" width="${w}" height="7" fill="#aecbdf"/>
    <rect width="${w}" height="34" fill="${ORANGE}"/><rect y="34" width="${w}" height="10" fill="#000" fill-opacity=".07"/>
    ${[110, 300].map((x) => `<rect x="${x}" y="15" width="32" height="4" rx="2" fill="#f0d9cc"/>`).join("")}
    ${text(w / 2, 82, 27, "Kosi Valley Hardware", { fill: ORANGE, weight: 700, family: SERIF, anchor: "middle" })}
    ${text(w / 2, 101, 11.5, "Main Road, Purnia, Bihar 854301  ·  90000 12345", { fill: GREY, anchor: "middle" })}
    <rect x="${w / 2 - 92}" y="114" width="184" height="26" fill="${ORANGE}"/>
    ${text(w / 2, 132, 14, "DELIVERY CHALLAN", { fill: "#fff", weight: 700, anchor: "middle", spacing: 1.5 })}
    ${text(m, 168, 13, "No.", { fill: ORANGE })}${text(m + 26, 169, 18, "0087", { fill: RED, weight: 700 })}
    ${text(268, 168, 13, "Date", { fill: ORANGE })}${hline(300, r, 171, GREY, 1)}
    ${text(m, 198, 13, "To", { fill: ORANGE })}${hline(m + 24, r, 201, GREY, 1)}
    ${text(m, 227, 13, "Vehicle no.", { fill: ORANGE })}${hline(m + 76, r, 230, GREY, 1)}
    <rect x="${m}" y="${top}" width="${r - m}" height="28" fill="${ORANGE}" fill-opacity=".13"/>
    <rect x="${m}" y="${top}" width="${r - m}" height="${bottom - top}" fill="none" stroke="${ORANGE}" stroke-width="1.5"/>
    ${hline(m, r, top + 28, ORANGE, 1.2)}
    ${cols.slice(1, 3).map((x) => vline(x, top, bottom, ORANGE, 1.2)).join("")}
    ${["#", "Goods", "Quantity"].map((name, i) => text((cols[i] + cols[i + 1]) / 2, top + 19, 12.5, name, { fill: ORANGE, weight: 700, anchor: "middle" })).join("")}
    ${rows
      .map(([n, goods, qty], i) => {
        const y = top + 52 + i * 28;
        return text((cols[0] + cols[1]) / 2, y, 12.5, n, { anchor: "middle" }) + text(cols[1] + 10, y, 12.5, goods) + text((cols[2] + cols[3]) / 2, y, 12.5, qty, { anchor: "middle" });
      })
      .join("")}
    ${text(m, 524, 11, "Received the above goods in good condition.", { fill: GREY })}
    ${hline(m, m + 130, 578, GREY, 1)}${hline(r - 130, r, 578, GREY, 1)}
    ${text(m, 594, 11, "Receiver's signature", { fill: GREY })}
    ${text(r, 594, 11, "For Kosi Valley Hardware", { fill: GREY, anchor: "end" })}`;
  return polygon(face, "#f6f6f5", 'stroke="#f6f6f5" stroke-width="4"') + onFace(face, w, h, body);
};

/** Hands hold the pad by its lower corners, so nothing is drawn over the thumbs. */
const notepad = () => {
  const maroon = "#781a38";
  const left = 302;
  const right = 873;
  return `
    <defs><linearGradient id="pad" x1="0" x2="1"><stop offset=".88" stop-color="#e2e6e9"/><stop offset=".97" stop-color="#d9dce1"/></linearGradient></defs>
    <path d="M${left} 241 H${right} V866 H840 V954 H336 V866 H${left} Z" fill="url(#pad)"/>
    <rect x="365" y="954" width="445" height="53" fill="${maroon}"/>
    <rect x="${left}" y="241" width="${right - left}" height="30" fill="${maroon}"/>
    <rect x="${left}" y="271" width="${right - left}" height="9" fill="#000" fill-opacity=".08"/>
    ${Array.from({ length: 4 }, (_, i) => hline(left, right, 246 + i * 6, "#5d1029", 1)).join("")}
    <g transform="translate(350 306) scale(.72)"><path d="M50 90 V20" stroke="${maroon}" stroke-width="5"/>${[0, 1, 2, 3]
      .map((i) => `<ellipse cx="40" cy="${30 + i * 14}" rx="7" ry="12" transform="rotate(-35 40 ${30 + i * 14})" fill="${maroon}"/><ellipse cx="60" cy="${30 + i * 14}" rx="7" ry="12" transform="rotate(35 60 ${30 + i * 14})" fill="${maroon}"/>`)
      .join("")}<ellipse cx="50" cy="16" rx="6" ry="11" fill="${maroon}"/></g>
    ${text(432, 348, 35, "Kosi Bakehouse", { fill: maroon, weight: 700, family: SERIF })}
    ${text(433, 372, 13, "BAKED FRESH DAILY", { fill: GREY, spacing: 3 })}
    ${text(820, 420, 15, "Date ______________", { fill: GREY, anchor: "end" })}
    ${Array.from({ length: 12 }, (_, i) => hline(352, 822, 464 + i * 40, "#b4bcc4", 1.5)).join("")}
    ${text(588, 986, 15, "Orders: +91 90000 12345  ·  Purnia, Bihar", { fill: "#f3e6ea", anchor: "middle" })}`;
};

/** A stamp-edged address label on the box lid and a round sticker on its side. */
const labels = () => {
  const brown = "#3b2a1c";
  const w = 412;
  const h = 262;
  const leaf = (c, vein) =>
    `<path d="M20 80 C20 40 50 15 85 15 C85 52 60 80 20 80 Z" fill="${c}"/><path d="M24 76 C40 58 56 42 76 24" stroke="${vein}" stroke-width="3" fill="none"/>`;
  const bites = [];
  for (let x = 0; x <= w; x += w / 24) bites.push([x, 0], [x, h]);
  for (let y = h / 15; y < h; y += h / 15) bites.push([0, y], [w, y]);
  const label = `<g transform="translate(13 82)">
      <mask id="stamp"><rect width="${w}" height="${h}" fill="#fff"/>${bites.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#000"/>`).join("")}</mask>
      <g mask="url(#stamp)">
        <rect width="${w}" height="${h}" fill="#fbf6ee"/>
        <rect x="16" y="16" width="${w - 32}" height="${h - 32}" fill="none" stroke="${GREEN}" stroke-width="2.5"/>
        <g transform="translate(28 26) scale(.46)">${leaf(GREEN, "#fbf6ee")}</g>
        ${text(80, 50, 24, "Leaf &amp; Loom", { fill: GREEN, family: SERIF, weight: 700 })}
        ${text(81, 67, 10.5, "Line Bazar, Purnia 854301", { fill: GREY })}
        ${hline(28, w - 28, 82, GREEN, 1.5)}
        ${text(30, 110, 16, "TO", { fill: GOLD, weight: 700, spacing: 2 })}
        ${text(68, 111, 21, "Priya Sharma", { fill: brown, weight: 700 })}
        ${text(68, 137, 17, "12 Sample Road", { fill: brown })}
        ${text(68, 161, 17, "Patna, Bihar 800020", { fill: brown })}
        ${text(68, 185, 15, "Ph. 90000 12345", { fill: GREY })}
        <rect x="28" y="203" width="${w - 56}" height="30" fill="${GREEN}"/>
        ${text(w / 2, 224, 15, "HANDLE WITH CARE", { fill: "#fbf6ee", weight: 700, anchor: "middle", spacing: 4 })}
      </g>
    </g>`;
  const lid = [[643, 252], [1084, 471], null, [238, 507]];
  const side = [[248, 516], [690, 791], null, [252, 662]];
  const sticker = `<circle cx="221" cy="76" r="58" fill="#000" fill-opacity=".18"/><circle cx="220" cy="73" r="57" fill="#fbf6ee"/><circle cx="220" cy="73" r="51" fill="${GREEN}"/>
    <g transform="translate(197 28) scale(.46)">${leaf("#fbf6ee", GREEN)}</g>
    ${text(220, 88, 13, "THANK YOU", { fill: "#fbf6ee", weight: 700, anchor: "middle", spacing: 1 })}
    ${text(220, 104, 10, "Leaf &amp; Loom", { fill: "#e9c987", family: SERIF, anchor: "middle" })}`;
  return onFace(lid, 438, 426, label) + onFace(side, 442, 150, sticker);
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
await build({ id: "business-envelopes", base: "official-envelopes", body: envelopes() });
await build({ id: "file-folders", base: "exam-document-folders", body: folder() });
await build({ id: "employee-id-cards", base: "student-id-cards", body: idCard() });
await build({ id: "receipt-voucher-books", base: "admit-cards", body: receiptBook() });
await build({ id: "delivery-challan-books", base: "merit-certificates", body: challanBook() });
await build({ id: "branded-notepads", base: "school-prospectus", body: notepad() });
await build({ id: "address-labels", base: "kraft-mailer-boxes", body: labels() });
