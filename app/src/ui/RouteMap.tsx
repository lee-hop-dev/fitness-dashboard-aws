import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef } from 'react';

/** Street map for outdoor sessions. `at` is how far along the session, 0 to 1. */
export default function RouteMap({ points, color, at }: { points: [number, number][]; color: string; at: number | null }) {
  const box = useRef<HTMLDivElement>(null);
  const dot = useRef<L.CircleMarker | null>(null);
  useEffect(() => {
    const map = L.map(box.current!, { scrollWheelZoom: false, attributionControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    L.polyline(points, { color: '#0a1024', weight: 8, opacity: 0.7 }).addTo(map);
    const line = L.polyline(points, { color, weight: 4 }).addTo(map);
    L.circleMarker(points[0]!, { radius: 6, color: '#fff', weight: 2, fillColor: '#1f9d57', fillOpacity: 1 }).addTo(map).bindTooltip('Start');
    L.circleMarker(points.at(-1)!, { radius: 6, color: '#fff', weight: 2, fillColor: '#d6453d', fillOpacity: 1 }).addTo(map).bindTooltip('Finish');
    dot.current = L.circleMarker(points[0]!, { radius: 8, color: '#0a1024', weight: 3, fillColor: '#fff', fillOpacity: 0, opacity: 0 }).addTo(map);
    map.fitBounds(line.getBounds(), { padding: [24, 24] });
    const watch = new ResizeObserver(() => map.invalidateSize());
    watch.observe(box.current!);
    return () => { watch.disconnect(); map.remove(); dot.current = null; };
  }, [points, color]);
  useEffect(() => {
    const p = at === null ? undefined : points[Math.round(at * (points.length - 1))];
    if (p) dot.current?.setLatLng(p);
    dot.current?.setStyle({ opacity: p ? 1 : 0, fillOpacity: p ? 1 : 0 });
  }, [at, points]);
  return <div ref={box} className="map" data-noswipe aria-label="Route map" role="img" />;
}
