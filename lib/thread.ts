// El hilo del bordado del modo Sol. Lógica pura, sin DOM: la usan la marca (components/Thread.tsx) y el generador de
// teselas (scripts/textile/build.mjs), para que el hilo sea el mismo en todas partes.
//
// Un hilo no es una raya: tiene volumen. Cada trazo se dibuja en cuatro capas con la luz arriba a la izquierda:
// la sombra que deja sobre el papel, el borde oscuro, el cuerpo corrido hacia la luz y un brillo fino.

export type Tone = "navy" | "slate";

export const TONES: Record<Tone, { edge: string; core: string; sheen: string }> = {
  // El azul marino del sitio, y un gris pizarra por si hace falta un hilo apagado.
  navy: { edge: "#12233b", core: "#1f3a5f", sheen: "#7d9cc7" },
  slate: { edge: "#3b4a60", core: "#66768e", sheen: "#bcc7d6" },
};
export const SHADOW = "#3d2f14";
export const HOLE = "#2a1f0c";

export type Layer = { key: "shadow" | "edge" | "core" | "sheen"; dx: number; dy: number; width: number; opacity: number };

export const r2 = (v: number) => Math.round(v * 100) / 100;
export const r1 = (v: number) => Math.round(v * 10) / 10;

// Las cuatro capas de un hilo de grosor `w`. El desvío de cada capa es fijo (no gira con la puntada): así la luz viene
// del mismo lado en una puntada horizontal, en una vertical y en una curva.
export function threadLayers(w: number, { shadow = 0.3, sheen = 0.62 }: { shadow?: number; sheen?: number } = {}): Layer[] {
  const layers: Layer[] = [];
  if (shadow > 0) layers.push({ key: "shadow", dx: r2(0.2 + w * 0.12), dy: r2(0.35 + w * 0.22), width: r2(w), opacity: shadow });
  layers.push({ key: "edge", dx: 0, dy: 0, width: r2(w), opacity: 1 });
  layers.push({ key: "core", dx: r2(-w * 0.07), dy: r2(-w * 0.1), width: r2(w * 0.78), opacity: 1 });
  if (sheen > 0) layers.push({ key: "sheen", dx: r2(-w * 0.16), dy: r2(-w * 0.24), width: r2(w * 0.2), opacity: sheen });
  return layers;
}
export const layerColor = (tone: Tone, key: Layer["key"]) => (key === "shadow" ? SHADOW : TONES[tone][key]);

// Generador con semilla: el bordado sale igual en cada visita y en cada build.
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const between = (rand: () => number, lo: number, hi: number) => lo + rand() * (hi - lo);
