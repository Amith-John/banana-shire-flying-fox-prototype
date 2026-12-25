(function () {
  const { STEPS, RATE, visible, validate, consentNeeded, label } = GrantSchema, Rules = GrantRules, W = GrantWording;
  const $ = id => document.getElementById(id);
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
  const a = { items: [], photos: [], declared: [] }; // answers live here only; nothing is saved
  let at = 0, dirty = false, tried = false;
  const form = $("form");

  function choice(type, name, value, text, on, change) {
    const i = el("input", { type, name, value, checked: on, onchange: change });
    return el("label", { className: "opt" }, i, el("span", { textContent: text }));
  }
  function drawField(f) {
    const v = a[f.name], id = "f-" + f.name, group = ["radio", "check", "scale", "grid", "items"].includes(f.type);
    const hint = f.hint && el("span", { className: "hint", id: id + "-h", textContent: f.hint });
    const title = f.label + (f.optional ? " (optional)" : "");
    const box = group ? el("fieldset", { className: "field", id }, el("legend", { textContent: title }), hint) : el("div", { className: "field", id }, el("label", { htmlFor: id + "-i", textContent: title }), hint);
    const put = (x, redraw) => { a[f.name] = x; dirty = true; if (redraw) draw(); else recheck(); };
    if (f.type === "radio") box.append(el("div", { className: "opts" }, ...f.options.map(([val, t]) => choice("radio", f.name, val, t, v === val, () => put(val, true)))));
    else if (f.type === "check") box.append(el("div", { className: "opts stack" }, ...f.options.map(([val, t]) => choice("checkbox", f.name, val, t, (v || []).includes(val), e => put(e.target.checked ? [...(a[f.name] || []), val] : a[f.name].filter(x => x !== val), true)))));
    else if (f.type === "scale") box.append(el("div", { className: "opts" }, ...RATE.map(n => choice("radio", f.name, n, n, v === n, () => put(n)))), el("span", { className: "hint", textContent: f.ends.join(", ") }));
    else if (f.type === "grid") {
      const row = ([r, t]) => el("tr", {}, el("th", { scope: "row", textContent: t }), ...RATE.map(n => { const i = el("input", { type: "radio", name: f.name + "-" + r, value: n, checked: a[f.name + "-" + r] === n, onchange: () => { a[f.name + "-" + r] = n; dirty = true; recheck(); } }); i.setAttribute("aria-label", `${t}: ${n}`); return el("td", {}, i); }));
      box.append(el("table", { className: "scale" }, el("thead", {}, el("tr", {}, el("th", { textContent: "" }), ...RATE.map(n => el("th", { scope: "col", textContent: n })))), el("tbody", {}, ...f.rows.map(row))), el("span", { className: "hint", textContent: f.ends.join(", ") }));
    } else if (f.type === "items") drawItems(box);
    else if (f.type === "photos") drawPhotos(box, id);
    else {
      const i = el(f.type === "area" ? "textarea" : "input", { id: id + "-i", name: f.name, value: v || "", maxLength: f.type === "area" ? 1500 : 200, oninput: e => { a[f.name] = e.target.value; dirty = true; recheck(); } });
      if (f.type !== "area") i.type = f.type; if (f.auto) i.autocomplete = f.auto; if (hint) i.setAttribute("aria-describedby", hint.id);
      box.append(i);
    }
    if (f.name === "distance") box.append(el("p", { style: "margin:12px 0 0" }, el("button", { type: "button", className: "btn ghost", textContent: "I'm at the property: measure for me", onclick: measure }), el("span", { id: "measured", className: "hint", role: "status", textContent: a.measured || "" })));
    return box;
  }
  function measure() {
    const say = t => { a.measured = t; $("measured").textContent = t; };
    if (!navigator.geolocation) return say("This browser can't share your location.");
    say("Measuring...");
    navigator.geolocation.getCurrentPosition(p => {
      const me = { lat: p.coords.latitude, lng: p.coords.longitude };
      const [r, m] = RoostData.roosts.map(r => [r, Geo.toRoost(me, r).metres]).sort((x, y) => x[1] - y[1])[0];
      const band = Geo.suggestBand(r, m, p.coords.accuracy);
      a.distance = band; if (!a.roost) a.roost = r.label; dirty = true;
      if (!Geo.inShire(me, RoostData.boundary)) a.measured = `You appear to be outside Banana Shire. The nearest recorded roost, ${r.label}, is about ${Geo.formatDistance(m)} away.`;
      else a.measured = `About ${Geo.formatDistance(m)} from the ${r.label} record.` + (band === "unsure" ? " That's too close to call, so we chose \"Not sure\". Council will measure it." : " This is an estimate.");
      if (at === 0) draw();
    }, () => say("Your location couldn't be found. Choose an answer above, or pick \"Not sure\"."), { enableHighAccuracy: true, timeout: 15000 });
  }
  function drawItems(box) {
    let group = "";
    for (const item of Rules.ITEMS) {
      if (item.group !== group) box.append(el("h3", { textContent: (group = item.group), style: "margin:20px 0 4px" }));
      const c = a.items.find(i => i.id === item.id), tenant = a.role === "tenant";
      const pick = el("input", { type: "checkbox", checked: !!c, onchange: e => { a.items = e.target.checked ? [...a.items, { id: item.id, variant: "", cost: "", name: "" }] : a.items.filter(i => i.id !== item.id); dirty = true; draw(); $("pick-" + item.id).focus(); }, id: "pick-" + item.id });
      const row = el("div", { className: "item" }, el("label", { className: "pick" }, pick, el("span", {}, item.label, item.life ? el("span", { className: "hint", textContent: "Usually lasts " + item.life.replace("<1 yr", "less than a year").replace("5+ yrs", "5 years or more").replace("1-5 yrs", "1 to 5 years") }) : null)));
      if (c) {
        const cost = el("input", { type: "number", min: "0", step: "0.01", inputMode: "decimal", placeholder: "$ cost", value: c.cost, oninput: e => { c.cost = e.target.value; dirty = true; total(); recheck(); } });
        cost.setAttribute("aria-label", item.label + " cost in dollars"); row.append(cost);
        const more = el("div", { className: "more" });
        if (item.id === "other") { const n = el("input", { type: "text", maxLength: 150, value: c.name, placeholder: "What is it, and what impact does it reduce?", oninput: e => { c.name = e.target.value; recheck(); } }); n.setAttribute("aria-label", "Describe the other item"); more.append(n); }
        if (item.consent === "choice") more.append(el("div", { className: "opts", style: "margin-top:8px" }, ...["portable", "fixed"].map(k => choice("radio", "v-" + item.id, k, item[k], c.variant === k, () => { c.variant = k; draw(); }))));
        if (tenant && Rules.needsConsent(c)) more.append(el("p", { style: "margin:8px 0 0" }, el("span", { className: "tag", textContent: "Needs the owner's written consent" })));
        if (item.id.startsWith("tree")) more.append(el("p", { className: "hint", textContent: "Tree work must follow Queensland's Code of Practice and wait until the roost is empty." }));
        if (more.childNodes.length) row.append(more);
      }
      box.append(row);
    }
    box.append(el("div", { className: "total", id: "total", role: "status" })); queueMicrotask(total);
  }
  function total() {
    const t = Rules.totals(a.items), box = $("total"); if (!box) return;
    box.replaceChildren(el("span", { textContent: "Total cost: " + Rules.money(t.total) }), el("span", { textContent: "Grant request: " + Rules.money(t.requested) }), t.ownContribution ? el("span", { textContent: "You'd pay: " + Rules.money(t.ownContribution) }) : "");
  }
  function drawPhotos(box, id) {
    const note = el("p", { className: "err", role: "alert" });
    const input = el("input", { type: "file", id: id + "-i", accept: "image/*", multiple: true, onchange: async e => {
      let failed = 0; const files = [...e.target.files], room = 8 - a.photos.length;
      for (const f of files.slice(0, room)) { try { a.photos.push(await shrink(f)); } catch { failed++; } }
      dirty = true; draw();
      const m = [failed ? `${failed} file(s) couldn't be read. Use JPG or PNG photos.` : "", files.length > room ? "Only 8 photos fit. Attach the rest separately." : ""].filter(Boolean).join(" ");
      const n = document.querySelector("#f-photos .err"); if (n) n.textContent = m;
    } });
    box.append(input, note, el("div", { className: "thumbs" }, ...a.photos.map((p, i) => el("figure", {}, el("img", { src: p.data, alt: "Evidence photo " + (i + 1) }), el("button", { type: "button", textContent: "Remove photo " + (i + 1), onclick: () => { a.photos.splice(i, 1); draw(); } })))));
  }
  // Redrawing the photo shrinks it and drops hidden details such as GPS position.
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      return { data: c.toDataURL("image/jpeg", 0.8), w: c.width, h: c.height };
    } finally { URL.revokeObjectURL(url); }
  }

  function verdict() {
    const r = Rules.assess(a);
    const look = { "not-eligible": ["stop", "You can't apply at the moment"], "leftover-funds": ["warn", "You can apply, but funding isn't likely until nearer homes are funded"], "can-apply": ["good", "You look eligible to apply"] }[r.outcome];
    if (!look) return null;
    return el("div", { className: "note " + look[0], role: "status" }, el("p", {}, el("b", { textContent: look[1] })), el("ul", {}, ...[...r.blockers, ...r.warnings].map(t => el("li", { textContent: t }))), el("p", { textContent: r.outcome === "not-eligible" ? "If you think this is wrong, call Council on (07) 4992 9500." : "Council makes the final decision." }));
  }
  function drawReview() {
    const box = el("div", {}), t = Rules.totals(a.items);
    const rows = [["Name", a.name], ["Property", `${a.address}, ${a.town === "Other" ? a.townOther : a.town}`], ["Contact", `${a.phone}, ${a.email}`], ["Distance from roost", label(STEPS[0].fields[6], a.distance)], ["Items", a.items.map(i => (i.id === "other" ? i.name : Rules.find(i.id).label) + " " + Rules.money(i.cost)).join("; ")], ["Total cost", Rules.money(t.total)], ["Grant request", Rules.money(t.requested)], ["Photos in this form", String(a.photos.length)]];
    box.append(el("dl", { className: "review" }, ...rows.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v })])));
    const attach = [["Your evidence" + (a.photos.length ? " (your photos are already in the PDF)" : "")], ["A quote or price screenshot for every item" + (a.quotes === "no" ? ". You still need to get these" : "")], consentNeeded(a) && ["The owner's signature on the consent page"], a.upfront === "yes" && ["Council's Payment Request Form"], ["Your own signature on the declaration page"]].filter(Boolean);
    box.append(el("h3", { textContent: "What you'll need to add", style: "margin-top:26px" }), el("ul", {}, ...attach.map(([x]) => el("li", { textContent: x }))));
    box.append(el("h3", { textContent: "Funding terms and conditions" }), el("div", { className: "terms", tabIndex: 0, role: "region", ariaLabel: "Funding terms" }, el("p", { textContent: W.intro }), ...W.terms.map(x => el("p", { textContent: x }))));
    const list = W.declarations.map((d, i) => [d, i]).filter(([, i]) => i < 4 || (a.role === "tenant" && !consentNeeded(a)));
    box.append(el("fieldset", { id: "f-declared", style: "margin-top:24px" }, el("legend", { textContent: "Tick each statement you agree with" }), el("div", { className: "opts stack" }, ...list.map(([d, i]) => choice("checkbox", "declared", String(i), d.replace(/^\(Tenants only.*?\)\s*/, ""), a.declared.includes(i), e => { a.declared = e.target.checked ? [...a.declared, i] : a.declared.filter(x => x !== i); recheck(); })))));
    a.mustDeclare = list.map(x => x[1]);
    box.append(el("details", { style: "margin-top:18px" }, el("summary", { textContent: "Privacy notice" }), el("div", {}, el("p", { textContent: W.privacy }))));
    box.append(el("div", { className: "note warn", style: "margin-top:18px" }, el("p", {}, el("b", { textContent: "This is a prototype. " }), "The PDF is marked \"not for lodgement\". Please don't send it to Council.")), el("p", { id: "done", role: "status" }));
    return box;
  }

  function errorsNow() {
    if (at === STEPS.length - 1) return (a.mustDeclare || []).every(i => a.declared.includes(i)) ? {} : { declared: "Tick every statement to continue." };
    return validate(STEPS[at], a);
  }
  function show(errs) {
    form.querySelectorAll(".err[data-v]").forEach(e => e.remove()); form.querySelectorAll(".bad").forEach(e => e.classList.remove("bad"));
    for (const [k, t] of Object.entries(errs)) { const f = $("f-" + k); if (!f) continue; f.classList.add("bad"); const e = el("p", { className: "err", textContent: t }); e.dataset.v = 1; f.append(e); }
  }
  const recheck = () => { if (tried) show(errorsNow()); };
  function draw() {
    const active = document.activeElement, focus = active && form.contains(active) ? { name: active.name, value: active.value, id: active.id } : null;
    const step = STEPS[at], last = at === STEPS.length - 1;
    $("steps").replaceChildren(...STEPS.map((s, i) => { const li = el("li", { className: i < at ? "done" : "" }, el("span", { textContent: s.short })); li.title = s.title; if (i === at) li.setAttribute("aria-current", "step"); return li; }));
    const blocked = at === 0 && Rules.assess(a).outcome === "not-eligible";
    form.replaceChildren(el("h2", { id: "step-title", tabIndex: -1, textContent: `Step ${at + 1} of ${STEPS.length}: ${step.title}` }),
      step.id === "items" && consentNeeded(a) ? el("div", { className: "note warn" }, el("p", { textContent: "You've chosen fixed items, so the property owner must sign the consent page in your form." })) : "",
      ...step.fields.filter(f => visible(f, a)).map(drawField), at === 0 ? verdict() || "" : "", last ? drawReview() : "",
      el("div", { className: "nav-row" }, at ? el("button", { type: "button", className: "btn ghost", textContent: "Back", onclick: () => go(at - 1) }) : el("span", {}), el("button", { className: "btn", textContent: last ? "Download my form (PDF)" : "Continue", disabled: blocked })));
    if (tried) show(errorsNow());
    if (focus) { const same = focus.id ? $(focus.id) : [...form.querySelectorAll("input")].find(i => i.name === focus.name && i.value === focus.value); if (same) same.focus({ preventScroll: true }); }
  }
  function go(n) { at = n; tried = false; draw(); $("step-title").focus({ preventScroll: true }); $("steps").scrollIntoView({ block: "start" }); }
  form.addEventListener("submit", e => {
    e.preventDefault(); tried = true; const errs = errorsNow(); show(errs);
    const first = Object.keys(errs)[0];
    if (first) { const f = $("f-" + first); f.scrollIntoView({ block: "center" }); const i = f.querySelector("input,textarea"); if (i) i.focus({ preventScroll: true }); return; }
    if (at < STEPS.length - 1) return go(at + 1);
    try { const r = GrantPdf.build(a); r.doc.save("LWFF-grant-form-prototype.pdf"); dirty = false; $("done").textContent = "Your form has been downloaded." + (r.lostText ? " Some letters couldn't be printed. Check the PDF and write them in by hand." : ""); }
    catch (err) { console.error(err); $("done").textContent = "The PDF couldn't be made. Your answers are still here, so please try again."; }
  });
  window.addEventListener("beforeunload", e => { if (dirty) e.preventDefault(); });
  draw();
})();
