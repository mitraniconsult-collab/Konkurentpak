// The open kraft box drawn in the hero, in isometric projection (from the prototype's boxSvg).
const K = { top: "#d9b47f", left: "#c4955f", right: "#a9794a", inner: "#6e4b2b", innerL: "#8a6038", edge: "#efd6ab" };
const iso = (x: number, y: number, z: number) => [(x - y) * 0.866, (x + y) * 0.5 - z];

export function BoxArt({ w = 120, d = 90, h = 80 }: { w?: number; d?: number; h?: number }) {
  const f = Math.min(w, d) * .6, faces: [number[][], string][] = [
    [[[0, 0, h], [w, 0, h], [w - f * .1, -f * .5, h + f * .85], [f * .1, -f * .5, h + f * .85]], K.right],
    [[[0, 0, h], [0, d, h], [-f * .5, d - f * .1, h + f * .85], [-f * .5, f * .1, h + f * .85]], K.left],
    [[[0, 0, h], [w, 0, h], [w, d, h], [0, d, h]], K.inner],
    [[[0, 0, h], [w, 0, h], [w, d * .55, h * .7], [0, d * .55, h * .7]], K.innerL],
    [[[0, d, 0], [w, d, 0], [w, d, h], [0, d, h]], K.left],
    [[[w, 0, 0], [w, d, 0], [w, d, h], [w, 0, h]], K.right],
    [[[0, d, h], [w, d, h], [w + f * .1, d + f * .5, h + f * .7], [-f * .1, d + f * .5, h + f * .7]], K.top],
    [[[w, 0, h], [w, d, h], [w + f * .5, d - f * .1, h + f * .7], [w + f * .5, f * .1, h + f * .7]], K.top],
  ];
  const projected = faces.map(([pts, fill]) => [pts.map(([x, y, z]) => iso(x, y, z)), fill] as const);
  const all = projected.flatMap(([pts]) => pts), pad = 4;
  const [x0, y0, x1, y1] = [Math.min(...all.map(p => p[0])), Math.min(...all.map(p => p[1])), Math.max(...all.map(p => p[0])), Math.max(...all.map(p => p[1]))];
  return <svg viewBox={`${(x0 - pad).toFixed(0)} ${(y0 - pad).toFixed(0)} ${(x1 - x0 + pad * 2).toFixed(0)} ${(y1 - y0 + pad * 2).toFixed(0)}`} aria-hidden="true">
    {projected.map(([pts, fill], i) => <polygon key={i} points={pts.map(p => p.map(n => n.toFixed(1)).join(",")).join(" ")} fill={fill} stroke={K.edge} strokeWidth=".7" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
  </svg>;
}
