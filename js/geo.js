(function (root) {
  const RAD = Math.PI / 180, R = 6371008.8;
  const POINTS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];

  function distance(a, b) {
    const dLat = (b.lat - a.lat) * RAD, dLng = (b.lng - a.lng) * RAD;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  function bearing(a, b) {
    const y = Math.sin((b.lng - a.lng) * RAD) * Math.cos(b.lat * RAD);
    const x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((b.lng - a.lng) * RAD);
    return (Math.atan2(y, x) / RAD + 360) % 360;
  }
  const compass = deg => POINTS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

  function inRing(p, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (yi > p.lat !== yj > p.lat && p.lng < ((xj - xi) * (p.lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  // Nearest place on a ring, using a flat local grid (accurate at these distances).
  function nearestOnRing(p, ring) {
    if (inRing(p, ring)) return { point: { lat: p.lat, lng: p.lng }, metres: 0 };
    const kx = R * RAD * Math.cos(p.lat * RAD), ky = R * RAD;
    let best = null;
    for (let i = 1; i < ring.length; i++) {
      const ax = (ring[i - 1][0] - p.lng) * kx, ay = (ring[i - 1][1] - p.lat) * ky;
      const dx = (ring[i][0] - p.lng) * kx - ax, dy = (ring[i][1] - p.lat) * ky - ay;
      const len = dx * dx + dy * dy;
      const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
      const x = ax + t * dx, y = ay + t * dy, d = Math.hypot(x, y);
      if (!best || d < best.flat) best = { flat: d, point: { lng: p.lng + x / kx, lat: p.lat + y / ky } };
    }
    return { point: best.point, metres: distance(p, best.point) };
  }

  // Distance to the roost's mapped edge, or to its recorded point if it has no outline.
  function toRoost(p, roost) {
    if (roost.outlines && roost.outlines.length)
      return roost.outlines.map(r => nearestOnRing(p, r)).sort((a, b) => a.metres - b.metres)[0];
    const point = { lat: roost.lat, lng: roost.lng };
    return { point, metres: distance(p, point) };
  }

  // A place on the way to `to` that stops `gap` metres short. Null when already that close.
  function stopShort(from, to, gap) {
    const d = distance(from, to);
    if (d <= gap) return null;
    const f = 1 - gap / d;
    return { lat: from.lat + (to.lat - from.lat) * f, lng: from.lng + (to.lng - from.lng) * f };
  }

  function formatDistance(m) {
    if (m < 995) return Math.max(0, Math.round(m / 10) * 10) + " m";
    return (m < 9950 ? (m / 1000).toFixed(1) : Math.round(m / 1000).toLocaleString("en-AU")) + " km";
  }
  const band = m => (m <= 50 ? "0-50" : m <= 100 ? "50-100" : ">100");
  // Ring of points at a set distance, for showing how accurate a location is.
  function circle(p, metres) {
    const kx = R * RAD * Math.cos(p.lat * RAD), ky = R * RAD;
    return Array.from({ length: 65 }, (_, i) => { const a = (i % 64) * Math.PI / 32; return [p.lng + Math.cos(a) * metres / kx, p.lat + Math.sin(a) * metres / ky]; });
  }
  // Suggests a distance band only when the measurement leaves no doubt; otherwise "unsure".
  function suggestBand(roost, metres, accuracy) {
    const slack = roost.approximate ? 1000 : roost.outlines && roost.outlines.length ? 15 : 300;
    const low = band(Math.max(0, metres - accuracy - slack)), high = band(metres + accuracy + (slack === 300 ? 0 : slack));
    return low === high ? low : "unsure";
  }
  const inShire = (p, rings) => rings.some(r => inRing(p, r));

  const api = { distance, bearing, compass, inRing, inShire, toRoost, stopShort, formatDistance, band, suggestBand, circle };
  if (typeof module !== "undefined") module.exports = api; else root.Geo = api;
})(typeof window !== "undefined" ? window : globalThis);
