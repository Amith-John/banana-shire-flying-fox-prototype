(function () {
  const NEAR = 3000; // metres: when the start is further away than this, choosing a roost zooms to the roost alone
  const GAP = 200; // metres: guidance always stops this far short of a roost
  const TOWNS = { Banana: [-24.473, 150.128], Baralaba: [-24.181, 149.8128], Biloela: [-24.4006, 150.5131], Moura: [-24.572, 149.975], Taroom: [-25.6389, 149.7958], Theodore: [-24.948, 150.0757], Wowan: [-23.9085, 150.1955] };
  const roosts = RoostData.roosts, updates = RoostStatus.load(roosts.map(r => r.id));
  const $ = id => document.getElementById(id);
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const now = r => RoostStatus.current(r, updates);
  const when = s => RoostStatus.formatDate(s.date, s.monthOnly);
  const peak = r => r.surveys.reduce((a, s) => (s.total > a.total ? s : a), { total: 0 });
  let start = null, picked = null, chosenByHand = false, heading = null, watch = null, map = null, mapReady = false, meMarker = null, noCompass = false;
  const markers = {};

  // ---- legend, list and pointer (these work even if the map cannot load) ----
  function drawLegend() {
    const key = (sym, text) => el("div", { className: "key" }, el("span", {}, sym), el("span", { textContent: text }));
    const dot = c => el("span", { className: "dot " + c, textContent: "7" });
    const box = css => { const s = el("span", {}); s.style.cssText = css; return s; };
    const has = roosts.filter(r => now(r).present).length;
    const sec = (title, ...kids) => el("section", {}, el("h3", { textContent: title }), ...kids);
    const counts = roosts.map(r => [r, peak(r).total]).filter(x => x[1]).sort((a, b) => b[1] - a[1]);
    const bars = counts.map(([r, n]) => { const i = el("i", {}); i.style.width = (n / counts[0][1]) * 100 + "%"; return el("div", { className: "bar" }, el("span", { textContent: r.label.replace(/ \(.*/, r.id === "moura-saleyards" ? " (S'yards)" : "") }), el("u", {}, i), el("b", { textContent: n.toLocaleString("en-AU") })); });
    $("legend").replaceChildren(
      sec("Roosts", key(dot("bats"), `Bats at latest record (${has})`), key(dot(""), `None at latest record (${roosts.length - has})`), key(dot("bats staff"), "Dark ring: staff demo update")),
      sec("Areas", key(box("width:22px;height:14px;border:2px solid #b3261e;background:rgba(179,38,30,.3)"), "Mapped roost outline"), key(box("width:22px;height:14px;background:rgba(201,84,10,.25)"), "Within 100 m (estimate)"), key(box("width:22px;height:14px;border:2px dashed #b3261e;background:rgba(201,84,10,.25)"), "Dashed: exact roost shape not known"), key(box("width:24px;border-top:2.5px dashed #6b7480"), "Shire boundary")),
      sec("Your direction", key(el("span", { className: "me" }), "Starting point (tap it to remove)"), key(box("width:22px;height:22px;border-radius:50%;border:1px solid #1a73e8;background:rgba(26,115,232,.16)"), "You are somewhere in this circle"), key(box("width:24px;border-top:3px dashed #124679"), "Straight line to the roost")),
      sec("Highest count recorded", ...bars, el("p", { className: "small", textContent: "State surveys, 2012 to 2022. Baralaba was not in those surveys." })));
  }
  function drawList() {
    const rows = roosts.map(r => ({ r, m: start ? Geo.toRoost(start, r).metres : null }));
    if (start) rows.sort((a, b) => a.m - b.m);
    $("list-title").textContent = start ? "Roosts, nearest first" : "Roost list";
    $("list").replaceChildren(...rows.map(({ r, m }) => {
      const s = now(r);
      const b = el("button", { type: "button", onclick: () => pick(r, true) },
        el("span", { className: "dot" + (s.present ? " bats" : ""), textContent: r.number }), el("b", { textContent: r.label }), el("span", { className: "d", textContent: m === null ? "" : Geo.formatDistance(m) }),
        el("span", { className: "w", textContent: (s.present ? "Bats recorded" : "None found") + ", " + when(s) + (s.staff ? " (staff demo)" : "") }));
      b.setAttribute("aria-pressed", picked === r);
      return el("li", {}, b);
    }));
  }
  function drawPoint() {
    const box = $("point");
    if (!picked) { box.replaceChildren(el("div", {}), el("p", { textContent: start ? "Choose a roost from the map or list to see its distance and direction." : "Use your location, or choose a town, to see the nearest recorded roost. You can also pick any roost from the list." })); return; }
    const r = picked, s = now(r), info = el("div", {}), acts = el("div", { className: "acts" });
    info.append(el("h3", { textContent: r.label }));
    let dial = el("div", {});
    if (start) {
      const t = Geo.toRoost(start, r), deg = Geo.bearing(start, t.point), close = t.metres <= GAP;
      dial = el("div", { className: "dial" }); dial.setAttribute("role", "img"); dial.setAttribute("aria-label", "Arrow pointing " + Geo.compass(deg));
      dial.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l7 20-7-4.500L5 21z"/></svg>';
      if (heading === null) dial.append(el("i", { textContent: "N" }));
      dial.querySelector("svg").style.transform = `rotate(${deg - (heading || 0)}deg)`;
      dial.hidden = t.metres === 0;
      info.append(el("p", { className: "go", textContent: t.metres === 0 ? "You're inside this mapped roost area" : `${r.approximate ? "About " : ""}${Geo.formatDistance(t.metres)} ${Geo.compass(deg)}${start.label ? " of " + start.label : ""}` }));
      if (close) info.append(el("p", { textContent: "You're close enough. Keep your distance, stay quiet and don't touch any flying-fox." }));
      const stop = Geo.stopShort(start, t.point, GAP);
      if (stop && !r.privateHomes) acts.append(el("a", { className: "btn", target: "_blank", rel: "noopener noreferrer", href: `https://www.google.com/maps/dir/?api=1&destination=${stop.lat.toFixed(5)},${stop.lng.toFixed(5)}`, textContent: "Open directions" }));
      if (start.live && noCompass && heading === null) info.append(el("p", { className: "small", textContent: "No compass found on this device. The arrow assumes north is at the top." }));
      if (r.privateHomes) info.append(el("p", { className: "small", textContent: "This roost is among private homes, so driving directions are turned off." }));
      if (start.live && heading === null && !noCompass && needsCompassTap()) acts.append(el("button", { className: "btn ghost", type: "button", textContent: "Turn on compass", onclick: startCompass }));
    }
    const src = el("p", { className: "small" }, `${s.present ? "Bats recorded" : "None found"}, ${when(s)}. ${s.text} `);
    if (s.source) src.append(el("a", { href: s.source.url, target: "_blank", rel: "noopener noreferrer", textContent: "Source: " + s.source.title }));
    if (s.staff) src.append(el("b", { textContent: " Staff demo update." }));
    info.append(src);
    if (r.surveys.length) info.append(el("p", { className: "small", textContent: `Flying-foxes were found in ${r.surveys.filter(x => x.total > 0).length} of ${r.surveys.length} state surveys to 2022.` }));
    if (!r.outlines.length && !r.approximate) info.append(el("p", { className: "small", textContent: "Only one recorded point is published, so the shading is a 100 m circle around it." }));
    if (r.approximate) info.append(el("p", { className: "small", textContent: "Council's record names the street only. The shading covers the whole street and nearby yards, so it isn't a 100 m grant zone." }));
    box.replaceChildren(dial, info, acts);
  }
  function pick(r, byHand) {
    if (byHand && picked === r) { // choosing the same roost again unselects it
      picked = null; chosenByHand = true; drawList(); drawPoint(); drawOnMap(); return;
    }
    picked = r; if (byHand) chosenByHand = true;
    drawList(); drawPoint(); drawOnMap(); if (byHand || !start) frame(!start || Geo.toRoost(start, r).metres > NEAR);
  }
  function setStart(p, move) {
    start = p;
    const nearest = roosts.map(r => [r, Geo.toRoost(p, r).metres]).sort((a, b) => a[1] - b[1])[0][0];
    if (move) chosenByHand = false;
    if (!chosenByHand) picked = nearest;
    drawList(); drawPoint(); drawOnMap(); if (move) frame();
  }

  // The panel above the map changes height as answers change. This keeps the map still under the finger.
  function keepStill(action) {
    const m = $("map"), before = m.getBoundingClientRect().top; action();
    window.scrollBy({ top: m.getBoundingClientRect().top - before, behavior: "instant" });
  }
  function clearStart() {
    if (!start && watch === null) return;
    stopWatch(); start = null; heading = null; $("town").value = "";
    if (!chosenByHand) picked = null;
    drawList(); drawPoint(); drawOnMap(); $("map-note").hidden = true; say("Starting point removed.");
  }

  // ---- phone location and compass ----
  // The message sits above the map, so it is repeated on the map itself when the map's own button was used.
  let noteTimer = null;
  const say = (t, onMap) => {
    $("loc-msg").textContent = t; if (!onMap) return;
    $("map-note").textContent = t; $("map-note").hidden = false; clearTimeout(noteTimer); noteTimer = setTimeout(() => { $("map-note").hidden = true; }, 8000);
  };
  function stopWatch() { if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; showWatching(); }
  function showWatching() { const on = watch !== null; $("locate").textContent = on ? "Stop using my location" : "Use my location"; $("clear-start").hidden = !start || on; const b = $("map-locate"); if (b) { b.setAttribute("aria-pressed", on); b.classList.toggle("finding", on && !start); } }
  $("locate").addEventListener("click", () => { if (watch !== null) clearStart(); else locate(false); });
  function locate(onMap) {
    if (watch !== null) { // already on: go back to the person's position
      if (start) showMe(); return;
    }
    if (!navigator.geolocation) return say("This browser can't share your location. Choose a town or tap the map.", onMap);
    const still = action => (onMap ? keepStill(action) : action());
    say("Finding your location...", onMap); $("town").value = "";
    let first = true;
    watch = navigator.geolocation.watchPosition(p => {
      const me = { lat: p.coords.latitude, lng: p.coords.longitude, live: true, accuracy: p.coords.accuracy }, inside = Geo.inShire(me, RoostData.boundary);
      still(() => {
        setStart(me, first && inside);
        if (first && !inside) showMe();
        if (first || !onMap) say(`Using your location, accurate to about ${Geo.formatDistance(Math.max(10, me.accuracy))}.` + (inside ? "" : " You're outside Banana Shire. Use the show all roosts button to see the roosts."), onMap && first);
      });
      first = false;
    }, e => {
      if (!first && e.code !== 1) return; // a brief signal loss keeps the last position
      still(() => { stopWatch(); say(e.code === 1 ? "Location is blocked for this page. Allow it in your browser's settings, or tap the map instead." : "Your location couldn't be found. Try again, choose a town or tap the map.", onMap); });
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 });
    showWatching();
    if (!needsCompassTap()) startCompass();
  }
  function showMe() { if (mapReady && start) map.easeTo({ center: [start.lng, start.lat], zoom: Math.max(map.getZoom(), 13), bearing: 0, pitch: 0, duration: calm() ? 0 : 900 }); }
  $("clear-start").addEventListener("click", () => { clearStart(); $("locate").focus(); });
  // Escape steps back: first the chosen roost, then the starting point.
  $("roosts").addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (picked && chosenByHand) pick(picked, true); else clearStart();
  });
  const needsCompassTap = () => typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function";
  let compassOn = false;
  async function startCompass() {
    if (compassOn || typeof DeviceOrientationEvent === "undefined") return;
    if (needsCompassTap()) { try { if (await DeviceOrientationEvent.requestPermission() !== "granted") return say("Compass is off. The arrow assumes north is at the top."); } catch { return; } }
    compassOn = true;
    setTimeout(() => { if (heading === null) { noCompass = true; drawPoint(); } }, 3000);
    const turn = e => {
      let h = null;
      if (typeof e.webkitCompassHeading === "number") h = e.webkitCompassHeading;
      else if (e.absolute && e.alpha !== null) h = 360 - e.alpha + ((screen.orientation && screen.orientation.angle) || 0);
      if (h === null || !start || !start.live) return;
      const firstTurn = heading === null; heading = h;
      if (firstTurn) return drawPoint();
      const svg = document.querySelector(".dial svg");
      if (svg && picked) svg.style.transform = `rotate(${Geo.bearing(start, Geo.toRoost(start, picked).point) - h}deg)`;
    };
    window.addEventListener("ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation", turn);
  }
  Object.keys(TOWNS).forEach(t => $("town").append(new Option(t, t)));
  $("town").addEventListener("change", e => {
    const t = TOWNS[e.target.value]; if (!t) return;
    stopWatch(); heading = null; setStart({ lat: t[0], lng: t[1], label: e.target.value + " town centre" }, true); say("Showing roosts from " + e.target.value + " town centre.");
  });

  // ---- map ----
  const line = coords => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } });
  const set = features => ({ type: "FeatureCollection", features });
  function startButton() {
    const b = el("button", { type: "button", className: "me-hit", title: "Remove starting point", onclick: e => { e.stopPropagation(); keepStill(clearStart); map.getCanvas().focus({ preventScroll: true }); } }, el("span", { className: "me" }));
    b.setAttribute("aria-label", "Your starting point. Press to remove it."); return b;
  }
  function drawOnMap() {
    if (!mapReady) return;
    showWatching();
    let route = [];
    map.getSource("accuracy").setData(set(start && start.live && start.accuracy > 20 ? [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [Geo.circle(start, start.accuracy)] } }] : []));
    if (!start && meMarker) meMarker.remove();
    if (start) {
      meMarker = meMarker || new maplibregl.Marker({ element: startButton() });
      meMarker.setLngLat([start.lng, start.lat]).addTo(map);
      if (picked) { const end = Geo.stopShort(start, Geo.toRoost(start, picked).point, GAP); if (end) route = [line([[start.lng, start.lat], [end.lng, end.lat]])]; }
    }
    map.getSource("route").setData(set(route));
    for (const r of roosts) { const m = markers[r.id], on = r === picked; m.classList.toggle("on", on); m.setAttribute("aria-pressed", on); m.style.zIndex = on ? 2 : ""; }
  }
  // Room around the edges so the buttons never cover a roost.
  const edges = (extra = 0) => ({ top: 45 + extra, bottom: 60 + extra, left: 40, right: 112 });
  const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  function move(bounds, padding) {
    map.fitBounds(bounds, { padding, maxZoom: 16, bearing: 0, pitch: 0, duration: calm() ? 0 : 900 });
  }
  function showAll() {
    const b = new maplibregl.LngLatBounds();
    roosts.forEach(r => b.extend([r.lng, r.lat]));
    if (start && Geo.inShire(start, RoostData.boundary)) b.extend([start.lng, start.lat]);
    move(b, edges());
  }
  function frame(roostOnly) {
    if (!mapReady || !picked) return;
    const b = new maplibregl.LngLatBounds();
    b.extend([picked.lng, picked.lat]); [...picked.zone, ...picked.area].flat(2).forEach(c => b.extend(c)); if (start && !roostOnly) b.extend([start.lng, start.lat]);
    move(b, edges(roostOnly ? 0 : 20));
  }
  function noMap() { mapReady = false; $("map-wait").hidden = true; const m = $("map"); m.className = "failed"; m.textContent = "The map picture couldn't load. Check your internet connection. The list, distance and direction still work."; }
  async function loadMap() {
    try {
      const res = await fetch("https://tiles.openfreemap.org/styles/positron"); if (!res.ok) throw 0;
      const style = await res.json();
      for (const l of style.layers) {
        if (l.id === "background") l.paint = { "background-color": "#fbfcfc" };
        if (l.id === "water") l.paint = { ...l.paint, "fill-color": "#c5ddf0" };
        if (l.id === "waterway") l.paint = { ...l.paint, "line-color": "#a9cde8", "line-width": ["interpolate", ["linear"], ["zoom"], 7, 0.8, 12, 2, 16, 5] };
        if (/^highway_(major|motorway)_(inner|subtle)/.test(l.id)) l.paint = { ...l.paint, "line-color": "#b4bccb" };
        // Our own markers already name these towns, so hide the duplicate base map labels.
        if (/^label_(other|village|town)$/.test(l.id)) l.filter = ["all", l.filter, ["!", ["in", ["coalesce", ["get", "name"], ""], ["literal", ["Moura", "Biloela", "Theodore", "Baralaba", "Wowan"]]]]];
        if (l.id === "highway_minor") l.paint = { ...l.paint, "line-color": "#d3d8e0" };
      }
      const b = new maplibregl.LngLatBounds(); roosts.forEach(r => b.extend([r.lng, r.lat]));
      map = new maplibregl.Map({ container: "map", style, bounds: b, fitBoundsOptions: { padding: edges() }, maxZoom: 18, minZoom: 5, cooperativeGestures: true, attributionControl: { compact: true } });
    } catch { return noMap(); }
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), "top-right");
    // Shows every roost at once, plus the starting point when it is inside the shire.
    const iconButton = (id, title, icon, action) => {
      const b = el("button", { type: "button", id, title, onclick: e => { e.stopPropagation(); action(); } });
      b.setAttribute("aria-label", title); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`; return b;
    };
    const findMe = iconButton("map-locate", "Show my location", '<circle cx="12" cy="12" r="6"/><circle class="mid" cx="12" cy="12" r="2.500"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>', () => locate(true));
    findMe.setAttribute("aria-pressed", "false");
    const all = iconButton("recentre", "Show all roosts", '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><circle class="mid" cx="9" cy="10" r="1.600"/><circle class="mid" cx="15" cy="11" r="1.600"/><circle class="mid" cx="11.500" cy="15" r="1.600"/>', showAll);
    map.addControl({ onAdd: () => el("div", { className: "maplibregl-ctrl maplibregl-ctrl-group" }, findMe, all), onRemove() {} }, "top-right");
    // Buttons for moving the map without dragging.
    const pad = el("div", { id: "pad", hidden: true }, ...[["up", 0, -1, "M6 15l6-6 6 6"], ["left", -1, 0, "M15 6l-6 6 6 6"], ["right", 1, 0, "M9 6l6 6-6 6"], ["down", 0, 1, "M6 9l6 6 6-6"]].map(([name, x, y, path]) => {
      const b = el("button", { type: "button", className: name, title: "Move map " + name, onclick: e => { e.stopPropagation(); map.panBy([x * 120, y * 120], { duration: calm() ? 0 : 300 }); } });
      b.setAttribute("aria-label", b.title); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`; return b;
    }));
    const padToggle = el("button", { type: "button", id: "pad-toggle", title: "Show move buttons", onclick: e => { e.stopPropagation(); pad.hidden = !pad.hidden; padToggle.setAttribute("aria-expanded", !pad.hidden); } });
    padToggle.setAttribute("aria-label", padToggle.title); padToggle.setAttribute("aria-expanded", "false");
    padToggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg>';
    map.addControl({ onAdd: () => el("div", { className: "maplibregl-ctrl maplibregl-ctrl-group" }, padToggle), onRemove() {} }, "top-right");
    map.addControl({ onAdd: () => el("div", { className: "maplibregl-ctrl" }, pad), onRemove() {} }, "bottom-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
    map.on("load", () => {
      const shapes = roosts.flatMap(r => r.outlines.map(o => ({ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [o] } })));
      const zones = roosts.flatMap(r => [...r.zone, ...r.area].map(z => ({ type: "Feature", properties: { exact: r.outlines.length > 0 }, geometry: { type: "Polygon", coordinates: z } })));
      map.addSource("shire", { type: "geojson", data: set(RoostData.boundary.map(line)) });
      map.addSource("shapes", { type: "geojson", data: set(shapes) }); map.addSource("zones", { type: "geojson", data: set(zones) }); map.addSource("accuracy", { type: "geojson", data: set([]) }); map.addSource("route", { type: "geojson", data: set([]) });
      map.addLayer({ id: "shire", type: "line", source: "shire", paint: { "line-color": "#6b7480", "line-width": 1.6, "line-dasharray": [4, 3] } });
      map.addLayer({ id: "zone", type: "fill", source: "zones", paint: { "fill-color": "#c9540a", "fill-opacity": 0.24 } });
      map.addLayer({ id: "zone-line", type: "line", source: "zones", filter: ["get", "exact"], paint: { "line-color": "#c9540a", "line-opacity": 0.5, "line-width": 1.2 } });
      map.addLayer({ id: "zone-guess", type: "line", source: "zones", filter: ["!", ["get", "exact"]], paint: { "line-color": "#b3261e", "line-width": 2, "line-dasharray": [3, 2] } });
      map.addLayer({ id: "shape-fill", type: "fill", source: "shapes", paint: { "fill-color": "#b3261e", "fill-opacity": 0.25 } });
      map.addLayer({ id: "shape-line", type: "line", source: "shapes", paint: { "line-color": "#b3261e", "line-width": 2 } });
      map.addLayer({ id: "accuracy", type: "fill", source: "accuracy", paint: { "fill-color": "#1a73e8", "fill-opacity": 0.14, "fill-outline-color": "#1a73e8" } });
      map.addLayer({ id: "route", type: "line", source: "route", layout: { "line-cap": "round" }, paint: { "line-color": "#124679", "line-width": 3.5, "line-dasharray": [1.5, 2] } });
      for (const r of roosts) {
        const s = now(r);
        const m = el("button", { type: "button", className: "marker" + (s.staff ? " staff" : "") + (r.id === "moura-saleyards" ? " minor" : "") + (r.id === "biloela" ? " side" : ""), onclick: e => { e.stopPropagation(); keepStill(() => pick(r, true)); } }, el("span", { className: "dot" + (s.present ? " bats" : ""), textContent: r.number }), el("em", { textContent: r.label.replace(/ \((Stopford|town).*/, "") }));
        m.setAttribute("aria-label", `Roost ${r.number}, ${r.label}`);
        markers[r.id] = m; new maplibregl.Marker({ element: m, anchor: "top", offset: [0, -14] }).setLngLat([r.lng, r.lat]).addTo(map);
      }
      // Keep the map credit folded away on small screens; tapping its "i" opens it.
      if (innerWidth < 760) document.querySelector("#map .maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
      $("map-wait").hidden = true; map.getCanvas().setAttribute("aria-label", "Map. Use arrow keys to move, plus and minus to zoom.");
      mapReady = true; drawOnMap(); if (picked) frame();
    });
    const zoomed = () => $("map").classList.toggle("near", map.getZoom() > 10.5);
    map.on("zoom", zoomed); zoomed();
    map.on("click", e => { stopWatch(); heading = null; $("town").value = ""; keepStill(() => { setStart({ lat: e.lngLat.lat, lng: e.lngLat.lng, label: "the point you tapped" }, false); say("Showing roosts from the point you tapped. Tap the blue dot to remove it."); }); });
  }
  drawLegend(); drawList(); drawPoint(); loadMap();
})();
