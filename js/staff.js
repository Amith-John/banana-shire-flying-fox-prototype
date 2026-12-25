(function () {
  const roosts = RoostData.roosts, ids = roosts.map(r => r.id), form = document.getElementById("staff"), msg = document.getElementById("msg");
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  function draw() {
    const saved = RoostStatus.load(ids);
    form.replaceChildren(...roosts.map(r => {
      const u = saved[r.id], pub = r.record;
      const state = el("select", { name: r.id + "-state", id: r.id + "-state" }, new Option("No staff update", ""), new Option("Active: bats present", "yes"), new Option("Empty: no bats", "no"));
      state.value = u ? (u.present ? "yes" : "no") : "";
      return el("div", { className: "staff-row" },
        el("div", {}, el("b", { textContent: r.number + ". " + r.label }), el("span", { className: "hint", textContent: "Published: " + (pub.present ? "bats recorded" : "none found") + ", " + RoostStatus.formatDate(pub.date, pub.monthOnly) })),
        el("div", {}, el("label", { htmlFor: state.id, textContent: "Status" }), state),
        el("div", {}, el("label", { htmlFor: r.id + "-date", textContent: "Date checked" }), el("input", { type: "date", id: r.id + "-date", name: r.id + "-date", max: today, value: u ? u.date : today })),
        el("div", {}, el("label", { htmlFor: r.id + "-note", textContent: "Public note (optional)" }), el("input", { type: "text", id: r.id + "-note", name: r.id + "-note", maxLength: 200, value: u ? u.note : "" })));
    }));
  }
  form.addEventListener("submit", e => {
    e.preventDefault();
    const f = new FormData(form), out = {};
    for (const id of ids) { const s = f.get(id + "-state"); if (s) out[id] = { present: s === "yes", date: f.get(id + "-date") || today, note: f.get(id + "-note").trim() }; }
    msg.textContent = RoostStatus.save(out) ? "Saved in this browser. The map now shows these updates." : "This browser blocked saving, so nothing was changed.";
  });
  document.getElementById("clear").addEventListener("click", () => { msg.textContent = RoostStatus.save({}) ? "Demo updates cleared." : "This browser blocked the change."; draw(); });
  draw();
})();
