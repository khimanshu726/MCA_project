/**
 * The customer's design shown on the product itself: a framed print on a
 * wall, cards on a desk, a mug, a T-shirt. Drawn with SVG so it needs no
 * photos and follows the chosen options (frame, shirt or handle colour).
 * `sides` are the rendered sides ({ id, label, dataUrl }) from the exporter.
 */

const COLOURS = {
  White: "#f7f7f5",
  Black: "#22252a",
  Navy: "#1f2d4d",
  Red: "#b3262d",
  Sand: "#d9c7a6",
  Grey: "#8d9196",
  Denim: "#3d5a80",
  Natural: "#efe6d2",
  Golden: "#c9a040",
  Wood: "#8a5a32",
};
const colour = (name, fallback) => COLOURS[name] || fallback;

const ratioOf = (template) => template.trim.width / template.trim.height;

/** Fits a box of the template's shape inside maxW × maxH, centred at (cx, cy). */
const fitBox = (template, cx, cy, maxW, maxH) => {
  const ratio = ratioOf(template);
  let w = maxW;
  let h = w / ratio;
  if (h > maxH) {
    h = maxH;
    w = h * ratio;
  }
  return { x: cx - w / 2, y: cy - h / 2, w, h };
};

const Shadow = ({ id, blur = 8, dy = 8, opacity = 0.25 }) => (
  <filter id={id} x="-30%" y="-30%" width="160%" height="160%">
    <feDropShadow dx="0" dy={dy} stdDeviation={blur} floodColor="#000" floodOpacity={opacity} />
  </filter>
);

function Scene({ children, background = "#efe9e1", label }) {
  return (
    <svg
      viewBox="0 0 400 400"
      role="img"
      aria-label={label}
      className="h-auto w-full rounded-xl"
      style={{ background }}
    >
      {children}
    </svg>
  );
}

/* ---------------- flat printed things: cards, paper, tags, IDs -------- */

function FlatScene({ template, sides, kind, label }) {
  const front = sides[0];
  const back = sides[1];
  const max = kind === "paper" || kind === "book" || kind === "calendar" ? 250 : 220;
  const box = fitBox(template, back ? 185 : 200, back ? 190 : 200, max, max);
  const radius = kind === "idcard" ? 8 : kind === "book" ? 4 : 2;
  const isRound = kind === "sticker";
  return (
    <Scene background={kind === "idcard" ? "#2a2d33" : "#ece4d8"} label={label}>
      <defs>
        <Shadow id="flat-shadow" />
        <clipPath id="flat-clip-front">
          {isRound ? (
            <circle cx={box.x + box.w / 2} cy={box.y + box.h / 2} r={Math.min(box.w, box.h) / 2} />
          ) : (
            <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={radius} />
          )}
        </clipPath>
      </defs>
      {kind === "idcard" ? (
        <path
          d={`M170 0 L${box.x + box.w / 2 - 6} ${box.y - 14} M230 0 L${box.x + box.w / 2 + 6} ${box.y - 14}`}
          stroke="#d8dde4"
          strokeWidth="10"
        />
      ) : null}
      {back ? (
        <g
          transform={`rotate(8 ${box.x + box.w / 2 + 40} ${box.y + box.h / 2 + 30}) translate(40 30)`}
          filter="url(#flat-shadow)"
        >
          <image href={back.dataUrl} x={box.x} y={box.y} width={box.w} height={box.h} preserveAspectRatio="none" />
        </g>
      ) : null}
      <g
        transform={back ? `rotate(-6 ${box.x + box.w / 2} ${box.y + box.h / 2})` : undefined}
        filter="url(#flat-shadow)"
      >
        {isRound ? (
          <circle cx={box.x + box.w / 2} cy={box.y + box.h / 2} r={Math.min(box.w, box.h) / 2 + 5} fill="#fff" />
        ) : null}
        <image
          href={front.dataUrl}
          x={box.x}
          y={box.y}
          width={box.w}
          height={box.h}
          preserveAspectRatio="none"
          clipPath="url(#flat-clip-front)"
        />
        {kind === "book" ? <rect x={box.x} y={box.y} width="8" height={box.h} fill="#000" opacity=".18" /> : null}
        {kind === "tag" ? (
          <circle cx={box.x + box.w / 2} cy={box.y + 12} r="5" fill="#ece4d8" stroke="#9b7b52" />
        ) : null}
        {kind === "calendar"
          ? Array.from({ length: 9 }, (_, i) => (
              <circle
                key={i}
                cx={box.x + 16 + i * ((box.w - 32) / 8)}
                cy={box.y - 2}
                r="4"
                fill="none"
                stroke="#333"
                strokeWidth="2"
              />
            ))
          : null}
      </g>
      {kind === "tag" ? (
        <path
          d={`M${box.x + box.w / 2} ${box.y + 12} Q${box.x + box.w / 2 + 30} ${box.y - 40} ${box.x + box.w / 2} 0`}
          stroke="#9b7b52"
          strokeWidth="2"
          fill="none"
        />
      ) : null}
    </Scene>
  );
}

/* ---------------- framed print on a wall ------------------------------ */

function FrameScene({ template, sides, options, label }) {
  const frame = options.frame || "Black";
  const box = fitBox(template, 200, 185, 200, 250);
  const border = frame === "No frame" ? 0 : 12;
  const mat = frame === "No frame" ? 0 : 14;
  return (
    <Scene background="linear-gradient(#f4efe8, #e8e0d4)" label={label}>
      <defs>
        <Shadow id="frame-shadow" blur={10} dy={10} opacity={0.3} />
      </defs>
      <rect x="0" y="0" width="400" height="400" fill="#f1ebe3" />
      <rect x="0" y="330" width="400" height="70" fill="#d9cdbd" />
      <g filter="url(#frame-shadow)">
        <rect
          x={box.x - border - mat}
          y={box.y - border - mat}
          width={box.w + 2 * (border + mat)}
          height={box.h + 2 * (border + mat)}
          fill={colour(frame, "#22252a")}
        />
        <rect x={box.x - mat} y={box.y - mat} width={box.w + 2 * mat} height={box.h + 2 * mat} fill="#fbfaf7" />
        <image href={sides[0].dataUrl} x={box.x} y={box.y} width={box.w} height={box.h} preserveAspectRatio="none" />
      </g>
    </Scene>
  );
}

/* ---------------- banner on a wall ------------------------------------ */

function BannerScene({ template, sides, label }) {
  const box = fitBox(template, 200, 190, 360, 200);
  return (
    <Scene background="#e9e4dc" label={label}>
      <defs>
        <Shadow id="banner-shadow" blur={6} dy={6} />
      </defs>
      <rect x="0" y="300" width="400" height="100" fill="#cfc6b8" />
      <g filter="url(#banner-shadow)">
        <image href={sides[0].dataUrl} x={box.x} y={box.y} width={box.w} height={box.h} preserveAspectRatio="none" />
      </g>
      {[box.x + 6, box.x + box.w - 6].flatMap((x) =>
        [box.y + 6, box.y + box.h - 6].map((y) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill="#bbb" stroke="#666" />
        )),
      )}
    </Scene>
  );
}

/* ---------------- round things: mug, bottle, jar ---------------------- */

function WrapScene({ template, sides, options, kind, label }) {
  const isMug = kind === "mug";
  const isBottle = kind === "bottle";
  const body = isMug
    ? { x: 100, y: 120, w: 190, h: 230 }
    : isBottle
      ? { x: 150, y: 110, w: 100, h: 260 }
      : { x: 120, y: 150, w: 160, h: 200 };
  const print = isMug
    ? body
    : isBottle
      ? { x: body.x, y: 180, w: body.w, h: 130 }
      : { x: body.x, y: 200, w: body.w, h: 110 };
  // A wrap is wider than the side you can see: show its middle part.
  const ratio = ratioOf(template);
  const imgH = print.h;
  const imgW = Math.max(print.w, imgH * ratio);
  const mugColour = isMug ? colour(options.handleColor, "#f7f7f5") : "#f7f7f5";
  return (
    <Scene background="#e6e0d6" label={label}>
      <defs>
        <Shadow id="wrap-shadow" blur={10} dy={12} opacity={0.22} />
        <clipPath id="wrap-clip">
          <rect x={print.x} y={print.y} width={print.w} height={print.h} rx={isMug ? 4 : 2} />
        </clipPath>
        <linearGradient id="wrap-shade" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".28" />
          <stop offset=".25" stopColor="#fff" stopOpacity=".18" />
          <stop offset=".55" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".32" />
        </linearGradient>
      </defs>
      <ellipse cx="200" cy={body.y + body.h + 8} rx={body.w * 0.6} ry="10" fill="#000" opacity=".12" />
      <g filter="url(#wrap-shadow)">
        {isMug ? (
          <path
            d={`M${body.x + body.w - 4} 170 C${body.x + body.w + 70} 165 ${body.x + body.w + 70} 300 ${body.x + body.w - 4} 290`}
            stroke={mugColour}
            strokeWidth="18"
            fill="none"
          />
        ) : null}
        {isBottle ? <rect x="172" y="70" width="56" height="45" rx="10" fill="#2b2e33" /> : null}
        {kind === "label" ? (
          <rect x={body.x + 10} y={body.y - 30} width={body.w - 20} height="34" rx="6" fill="#2b2e33" />
        ) : null}
        <rect
          x={body.x}
          y={body.y}
          width={body.w}
          height={body.h}
          rx={isBottle ? 40 : 14}
          fill={kind === "label" ? "#2f4ea1" : isBottle ? "#dfe3e8" : "#f7f7f5"}
        />
        <image
          href={sides[0].dataUrl}
          x={print.x + (print.w - imgW) / 2}
          y={print.y}
          width={imgW}
          height={imgH}
          preserveAspectRatio="none"
          clipPath="url(#wrap-clip)"
        />
        <rect x={body.x} y={body.y} width={body.w} height={body.h} rx={isBottle ? 40 : 14} fill="url(#wrap-shade)" />
      </g>
    </Scene>
  );
}

/* ---------------- clothing and bags ----------------------------------- */

const GARMENTS = {
  tshirt: {
    path: "M120 40 L165 22 Q200 50 235 22 L280 40 L360 95 L330 160 L295 140 L295 380 L105 380 L105 140 L70 160 L40 95 Z",
    print: { cx: 200, cy: 190, w: 130, h: 160 },
    option: "color",
  },
  polo: {
    path: "M120 40 L165 22 L200 60 L235 22 L280 40 L360 95 L330 160 L295 140 L295 380 L105 380 L105 140 L70 160 L40 95 Z",
    print: { cx: 245, cy: 125, w: 42, h: 42 },
    option: "color",
    extra: "M165 22 L200 60 L235 22 M200 60 L200 120",
  },
  apron: {
    path: "M150 40 L250 40 L250 120 L320 160 L310 380 L90 380 L80 160 L150 120 Z",
    print: { cx: 200, cy: 175, w: 110, h: 110 },
    option: "color",
    extra: "M150 40 Q200 -10 250 40",
  },
  tote: {
    path: "M95 140 L305 140 L305 380 L95 380 Z",
    print: { cx: 200, cy: 260, w: 170, h: 180 },
    option: "color",
    extra: "M140 140 Q140 40 200 40 Q260 40 260 140",
  },
  bag: {
    path: "M95 130 L305 130 L325 380 L75 380 Z",
    print: { cx: 200, cy: 250, w: 170, h: 200 },
    fill: "#c49a6c",
    extra: "M150 130 Q150 60 200 60 Q250 60 250 130",
  },
  cap: {
    path: "M80 260 Q80 100 200 92 Q320 100 320 260 Z",
    print: { cx: 200, cy: 185, w: 140, h: 70 },
    option: "color",
    extra: "M55 262 Q200 320 345 262",
  },
};

function GarmentScene({ template, sides, options, kind, label }) {
  const garment = GARMENTS[kind] || GARMENTS.tshirt;
  const fill = garment.fill || colour(options[garment.option], "#f7f7f5");
  const box = fitBox(template, garment.print.cx, garment.print.cy, garment.print.w, garment.print.h);
  const dark = ["#22252a", "#1f2d4d", "#b3262d", "#3d5a80", "#8d9196"].includes(fill);
  return (
    <Scene background="#e9e5de" label={label}>
      <defs>
        <Shadow id="garment-shadow" blur={8} dy={8} opacity={0.2} />
      </defs>
      <g filter="url(#garment-shadow)">
        <path d={garment.path} fill={fill} stroke="#00000022" strokeWidth="1.5" />
        {garment.extra ? (
          <path d={garment.extra} stroke={garment.fill ? "#8a6a45" : "#00000033"} strokeWidth="6" fill="none" />
        ) : null}
      </g>
      <image
        href={sides[0].dataUrl}
        x={box.x}
        y={box.y}
        width={box.w}
        height={box.h}
        preserveAspectRatio="none"
        style={{ mixBlendMode: dark ? "screen" : "multiply" }}
      />
    </Scene>
  );
}

/* ---------------- boxes and tape -------------------------------------- */

function BoxScene({ template, sides, kind, label }) {
  const isTape = kind === "tape";
  const lid = { x: 70, y: 110, w: 260, h: 190 };
  const box = isTape ? null : fitBox(template, 200, 200, 230, 170);
  return (
    <Scene background="#e8e1d6" label={label}>
      <defs>
        <Shadow id="box-shadow" blur={10} dy={12} opacity={0.25} />
      </defs>
      <g filter="url(#box-shadow)">
        <rect x={lid.x} y={lid.y} width={lid.w} height={lid.h} rx="6" fill="#c9a47a" />
        <rect x={lid.x} y={lid.y + lid.h} width={lid.w} height="40" fill="#a9845c" />
      </g>
      {isTape ? (
        <image
          href={sides[0].dataUrl}
          x="40"
          y={lid.y + lid.h / 2 - 22}
          width="320"
          height="44"
          preserveAspectRatio="none"
          opacity=".92"
        />
      ) : (
        <image
          href={sides[0].dataUrl}
          x={box.x}
          y={box.y}
          width={box.w}
          height={box.h}
          preserveAspectRatio="none"
          style={{ mixBlendMode: "multiply" }}
        />
      )}
    </Scene>
  );
}

/* ---------------- pen ------------------------------------------------- */

function PenScene({ sides, label }) {
  return (
    <Scene background="#ece6dc" label={label}>
      <g transform="rotate(-20 200 200)">
        <rect x="40" y="185" width="300" height="30" rx="15" fill="#2c3036" />
        <path d="M340 190 L375 200 L340 210 Z" fill="#9aa0a6" />
        <rect x="60" y="180" width="70" height="8" rx="3" fill="#b9bec4" />
        <image
          href={sides[0].dataUrl}
          x="150"
          y="190"
          width="150"
          height="20"
          preserveAspectRatio="none"
          style={{ mixBlendMode: "screen" }}
        />
      </g>
    </Scene>
  );
}

const FLAT = new Set(["card", "paper", "tag", "idcard", "envelope", "sticker", "book", "calendar"]);
const GARMENT = new Set(["tshirt", "polo", "apron", "tote", "bag", "cap"]);

/** Picks the scene for a template's `mockup` kind. */
function ProductMockup({ template, sides, options = {}, productName }) {
  if (!sides?.length) return null;
  const kind = template.mockup || "paper";
  const label = `${productName || template.label} with your design`;
  if (kind === "frame") return <FrameScene template={template} sides={sides} options={options} label={label} />;
  if (kind === "banner") return <BannerScene template={template} sides={sides} label={label} />;
  if (kind === "mug" || kind === "bottle" || kind === "label")
    return <WrapScene template={template} sides={sides} options={options} kind={kind} label={label} />;
  if (GARMENT.has(kind))
    return <GarmentScene template={template} sides={sides} options={options} kind={kind} label={label} />;
  if (kind === "box" || kind === "tape")
    return <BoxScene template={template} sides={sides} kind={kind} label={label} />;
  if (kind === "pen") return <PenScene sides={sides} label={label} />;
  return <FlatScene template={template} sides={sides} kind={FLAT.has(kind) ? kind : "paper"} label={label} />;
}

export default ProductMockup;
