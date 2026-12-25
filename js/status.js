(function (root) {
  const KEY = "bsc-roost-demo-updates";

  // Keeps only well-formed updates, so damaged saved data cannot break the map.
  function clean(raw, ids) {
    let v; try { v = JSON.parse(raw); } catch { return {}; }
    const out = {};
    if (!v || typeof v !== "object") return out;
    for (const id of ids) {
      const u = v[id];
      if (u && typeof u.present === "boolean" && /^\d{4}-\d{2}-\d{2}$/.test(u.date))
        out[id] = { present: u.present, date: u.date, note: String(u.note || "").slice(0, 200) };
    }
    return out;
  }
  function load(ids) { try { return clean(localStorage.getItem(KEY), ids); } catch { return {}; } }
  function save(updates) { try { localStorage.setItem(KEY, JSON.stringify(updates)); return true; } catch { return false; } }

  function current(roost, updates) {
    const u = updates && updates[roost.id];
    if (u) return { present: u.present, date: u.date, staff: true, text: u.note || (u.present ? "Marked active by staff." : "Marked empty by staff."), source: null };
    return { ...roost.record, staff: false };
  }
  function formatDate(iso, monthOnly) {
    const [y, m, d] = iso.split("-").map(Number);
    const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1];
    return (monthOnly ? "" : d + " ") + month + " " + y;
  }
  const api = { clean, load, save, current, formatDate };
  if (typeof module !== "undefined") module.exports = api; else root.RoostStatus = api;
})(typeof window !== "undefined" ? window : globalThis);
