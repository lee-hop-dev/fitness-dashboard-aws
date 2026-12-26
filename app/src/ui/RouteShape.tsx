/** The line of a virtual route. Its streets do not exist, so no map is drawn under it. */
export function RouteShape({ points, color, at }: { points: [number, number][]; color: string; at: number | null }) {
  const lats = points.map((p) => p[0]);
  const lngs = points.map((p) => p[1]);
  const [n, s, e, w] = [Math.max(...lats), Math.min(...lats), Math.max(...lngs), Math.min(...lngs)];
  const squash = Math.cos(((n + s) / 2 / 180) * Math.PI);
  const width = Math.max((e - w) * squash, 1e-6);
  const height = Math.max(n - s, 1e-6);
  const k = Math.min(960 / width, 340 / height);
  const xy = (p: [number, number]) => [(500 + ((p[1] - (e + w) / 2) * squash * k)).toFixed(1), (190 - (p[0] - (n + s) / 2) * k).toFixed(1)] as const;
  const now = at === null ? undefined : points[Math.round(at * (points.length - 1))];
  const [sx, sy] = xy(points[0]!);
  return (
    <svg viewBox="0 0 1000 380" className="shape" role="img" aria-label="Shape of the virtual route">
      <polyline points={points.map((p) => xy(p).join()).join(' ')} fill="none" stroke={color} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={sx} cy={sy} r="10" fill="#1f9d57" stroke="#fff" strokeWidth="3" />
      {now && <circle cx={xy(now)[0]} cy={xy(now)[1]} r="13" fill="#fff" stroke="#0a1024" strokeWidth="4" />}
    </svg>
  );
}
