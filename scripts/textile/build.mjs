// Genera public/textile-tiles.css: las teselas SVG del modo Sol (la textura del lino, la costura de la sección activa
// del menú, el punto raso de las barras del horario, el ojal y el botón del interruptor), como variables CSS con URL de datos. El archivo no va en el CSS del sitio:
// components/Sunny.tsx lo pide la primera vez que se enciende el modo.
//
// Lo "hecho a mano" sale de aquí. Cada puntada lleva un largo, una separación y una inclinación distintos, tomados de
// un generador con semilla fija (el resultado es siempre el mismo), y se dibuja con el hilo de lib/thread.ts: sombra,
// borde, cuerpo y brillo. Donde la puntada entra en el papel asoma el agujero de la aguja.
//
// Uso: npm run textile   (Node 22.18 o más: importa lib/thread.ts sin compilar)
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { HOLE, SHADOW, TONES, between, layerColor, mulberry32, threadLayers } from "../../lib/thread.ts";

const n = (v) => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, "$1.");
const n2 = (v) => String(Math.round(v * 100) / 100).replace(/^(-?)0\./, "$1.");

let uid = 0;
// `stretch`: la tesela se puede estirar en un solo eje (el subrayado, que se ajusta al ancho de cada enlace).
const svg = (w, h, body, stretch = false) => {
  uid = 0;
  return `<svg xmlns='http://www.w3.org/2000/svg' width='${n(w)}' height='${n(h)}' viewBox='0 0 ${n(w)} ${n(h)}'${stretch ? " preserveAspectRatio='none'" : ""}><g fill='none' stroke-linecap='round' stroke-linejoin='round'>${body()}</g></svg>`;
};
// SVG sin grupo `fill='none'`: para texturas de fondo (fibras de lino y cruce de hilos).
const rawSvg = (w, h, body) => `<svg xmlns='http://www.w3.org/2000/svg' width='${n(w)}' height='${n(h)}' viewBox='0 0 ${n(w)} ${n(h)}'>${body}</svg>`;
const dataUrl = (markup) =>
  `url("data:image/svg+xml,${markup.replace(/%/g, "%25").replace(/#/g, "%23").replace(/</g, "%3C").replace(/>/g, "%3E")}")`;

// Un trazo con las capas del hilo. El trazo se define una vez y cada capa lo reutiliza con su desvío.
function thread(d, tone, w, opts) {
  const id = `t${uid++}`;
  const layers = threadLayers(w, opts)
    .map((l) => {
      const move = l.dx || l.dy ? ` transform='translate(${n2(l.dx)} ${n2(l.dy)})'` : "";
      const alpha = l.opacity < 1 ? ` stroke-opacity='${n2(l.opacity)}'` : "";
      return `<use href='#${id}'${move} stroke='${layerColor(tone, l.key)}'${alpha} stroke-width='${n2(l.width)}'/>`;
    })
    .join("");
  return `<path id='${id}' d='${d}'/>${layers}`;
}

const segD = (segs) => segs.map(([x1, y1, x2, y2]) => `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`).join("");

// Hilván y pespunte: puntadas con hueco. Llenan `length` exactos y terminan en medio hueco, para repetir sin cortes.
function runSegs(rand, length, mid, { stitch, gap, wobble = 0.35 }) {
  const out = [];
  let pos = gap[0] / 2;
  for (;;) {
    const len = between(rand, stitch[0], stitch[1]);
    if (pos + len + gap[0] / 2 > length) break;
    out.push([pos, mid + between(rand, -wobble, wobble), pos + len, mid + between(rand, -wobble, wobble)]);
    pos += len + between(rand, gap[0], gap[1]);
  }
  const last = out[out.length - 1];
  const spare = length - (last[2] + gap[0] / 2);
  out.forEach((s, i) => {
    const shift = (spare * (i + 1)) / (out.length + 1);
    s[0] += shift;
    s[2] += shift;
  });
  return out;
}

// Subrayado de los enlaces: pocas puntadas, de largos distintos, que se repiten enteras (background-repeat: round).
function underlineTile(seed, { length, tone, w, stitch, gap }) {
  const segs = runSegs(mulberry32(seed), length, 2.4, { stitch, gap, wobble: 0.3 });
  return svg(length, 5, () => thread(segD(segs), tone, w, { shadow: 0.24 }), true);
}

// El ojal del interruptor: una ranura rodeada de puntadas cortas y apretadas, con un remate en abanico en cada punta.
function buttonholeTile(seed) {
  const rand = mulberry32(seed);
  const W = 28;
  const H = 16;
  const mid = H / 2;
  const x0 = 6.4;
  const x1 = W - 6.4;
  const reach = 3.2;
  const segs = [];
  for (let x = x0; x <= x1 + 0.01; x += 1.36) {
    for (const side of [-1, 1]) segs.push([x + between(rand, -0.12, 0.12), mid + side * 0.8, x + between(rand, -0.2, 0.2), mid + side * (reach + between(rand, -0.25, 0.25))]);
  }
  for (const [cx, dir] of [[x0 - 0.5, -1], [x1 + 0.5, 1]]) {
    for (let i = 0; i < 6; i++) {
      const a = (-0.4 + (i / 5) * 0.8) * Math.PI;
      segs.push([cx + dir * Math.cos(a) * 0.5, mid + Math.sin(a) * 0.8, cx + dir * Math.cos(a) * reach, mid + Math.sin(a) * reach]);
    }
  }
  return svg(W, H, () => `<path d='M${x0 - 0.4} ${mid}H${x1 + 0.4}' stroke='${HOLE}' stroke-opacity='.75' stroke-width='1.2'/>` + thread(segD(segs), "navy", 1.05, { shadow: 0.22, sheen: 0.55 }));
}

// El botón: de hueso, con cuatro agujeros y el hilo en cruz.
function buttonTile() {
  const c = 7;
  const holesAt = [[-1.45, -1.45], [1.45, -1.45], [1.45, 1.45], [-1.45, 1.45]];
  return svg(14, 14, () => {
    const dots = holesAt.map(([x, y]) => `<circle cx='${c + x}' cy='${c + y}' r='.8' fill='${HOLE}' fill-opacity='.75' stroke='none'/>`).join("");
    return (
      `<circle cx='${c + 0.35}' cy='${c + 0.8}' r='5.9' fill='${SHADOW}' fill-opacity='.35' stroke='none'/>` +
      `<circle cx='${c}' cy='${c}' r='5.9' fill='#d9cdb0' stroke='none'/>` +
      `<circle cx='${c - 0.25}' cy='${c - 0.35}' r='5.3' fill='#f6efdf' stroke='none'/>` +
      `<circle cx='${c}' cy='${c}' r='3.7' fill='none' stroke='#cdbf9d' stroke-width='.7'/>` +
      `<path d='M${c - 3.4} ${c - 3.9}A5.2 5.2 0 0 1 ${c + 2.6} ${c - 4.5}' stroke='#fff' stroke-opacity='.9' stroke-width='.8'/>` +
      dots +
      thread(`M${c - 1.45} ${c - 1.45}L${c + 1.45} ${c + 1.45}M${c + 1.45} ${c - 1.45}L${c - 1.45} ${c + 1.45}`, "navy", 0.95, { shadow: 0.2, sheen: 0.5 })
    );
  });
}

// Punto raso: hilos paralelos y apretados, cada uno con su caída y su brillo. Para las barras del horario.
function satinTile(seed, { width = 110, height = 20, tone, pitch = 2.2 }) {
  const rand = mulberry32(seed);
  const count = Math.round(width / pitch);
  const p = width / count;
  const t = TONES[tone];
  let edge = "";
  let core = "";
  let sheen = "";
  for (let i = 0; i < count; i++) {
    const x = i * p + p / 2;
    const y0 = p / 2 + between(rand, 0, 0.8);
    const y1 = height - p / 2 - between(rand, 0, 0.8);
    const lean = between(rand, -0.25, 0.25);
    edge += `M${n(x)} ${n(y0)}L${n(x + lean)} ${n(y1)}`;
    core += `M${n2(x - p * 0.08)} ${n(y0)}L${n2(x + lean - p * 0.08)} ${n(y1)}`;
    const s0 = height * between(rand, 0.16, 0.34);
    sheen += `M${n2(x - p * 0.14)} ${n(s0)}L${n2(x + lean * 0.4 - p * 0.14)} ${n(s0 + height * between(rand, 0.14, 0.34))}`;
  }
  return svg(width, height, () => `<path d='${edge}' stroke='${t.edge}' stroke-width='${n2(p * 1.02)}'/><path d='${core}' stroke='${t.core}' stroke-width='${n2(p * 0.72)}'/><path d='${sheen}' stroke='${t.sheen}' stroke-opacity='.5' stroke-width='${n2(p * 0.3)}'/>`);
}

// Lino blanqueado: dos ruidos estirados (fibras de la urdimbre y de la trama, muy tenues y desaturadas). El filtro
// se rasteriza una vez por tesela.
function linenTile() {
  const fibre = (id, freq, seed) =>
    `<filter id='${id}' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='2' seed='${seed}' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .48 0 0 0 0 .45 0 0 0 0 .40 .082 0 0 0 -.031'/></filter>`;
  return rawSvg(
    256,
    256,
    `${fibre("a", ".008 .42", 4)}${fibre("b", ".42 .008", 9)}<rect width='256' height='256' filter='url(#a)'/><rect width='256' height='256' filter='url(#b)'/>`,
  );
}

// Cruce de hilos muy tenue (tafetán): cada hilo pasa una vez por encima y una por debajo sin generar moiré sobre texto.
function weaveTile() {
  return rawSvg(
    6,
    6,
    `<g fill='#6b6356'><path d='M0 2.5h3v.5H0zM3 5.5h3v.5H3z' fill-opacity='.022'/><path d='M2.5 3h.5v3h-.5zM5.5 0h.5v3h-.5z' fill-opacity='.016'/></g>`,
  );
}

const tiles = {
  // Fondo de tela (lino blanqueado): fibras tenues y cruce de hilos casi imperceptible.
  "tx-linen": linenTile(),
  "tx-weave": weaveTile(),
  // Sección activa del menú: pespunte azul.
  "tx-underline-on": underlineTile(33, { length: 34, tone: "navy", w: 1.6, stitch: [6.4, 9], gap: [1.9, 2.4] }),
  // Barras del horario en punto raso.
  "tx-satin-navy": satinTile(17, { tone: "navy" }),
  "tx-satin-slate": satinTile(19, { tone: "slate" }),
  // El interruptor.
  "tx-buttonhole": buttonholeTile(43),
  "tx-button": buttonTile(),
};

const lines = Object.entries(tiles).map(([name, markup]) => `  --${name}: ${dataUrl(markup)};`);
const css = `/* Archivo generado por scripts/textile/build.mjs: no editar a mano. */\nhtml[data-sunny] {\n${lines.join("\n")}\n}\n`;
writeFileSync(fileURLToPath(new URL("../../public/textile-tiles.css", import.meta.url)), css);
console.log(Object.fromEntries(Object.entries(tiles).map(([k, v]) => [k, v.length])), "total", css.length);
