(function (root) {
  const { STEPS, visible, consentNeeded, label } = root.GrantSchema, Rules = root.GrantRules, W = root.GrantWording;
  function build(a) {
    let lostText = false;
    // The PDF's built-in font covers Western European letters only.
    const t = s => String(s ?? "").replace(/[\u2013\u2014]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2026/g, "...").replace(/[^\n\x20-\x7e\xa0-\xff]/g, () => { lostText = true; return "?"; });
    const doc = new root.jspdf.jsPDF({ unit: "mm", format: "a4" }), M = 15, WIDTH = 180;
    let y = 24;
    const room = h => { if (y + h > 278) { doc.addPage(); y = 24; } };
    function para(s, size = 9.5, bold = false, gap = 3) {
      doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(31);
      for (const line of doc.splitTextToSize(t(s), WIDTH)) { room(size * 0.45); doc.text(line, M, y); y += size * 0.45; } y += gap;
    }
    function table(title, body, opts = {}) {
      room(24);
      doc.autoTable({ startY: y, margin: { left: M, right: M, top: 24, bottom: 18 }, head: [[{ content: t(title), colSpan: opts.cols || 2 }]], body: body.map(r => r.map(c => (typeof c === "object" ? c : t(c)))), theme: "grid", styles: { fontSize: 9.5, cellPadding: 2.2, textColor: 31, lineColor: 200, overflow: "linebreak" }, headStyles: { fillColor: [18, 70, 121], textColor: 255, fontSize: 10.5 }, columnStyles: opts.columns || { 0: { cellWidth: 68, fontStyle: "bold", fillColor: [244, 248, 252] } }, rowPageBreak: "avoid" });
      y = doc.lastAutoTable.finalY + 7;
    }
    const field = n => STEPS.flatMap(s => s.fields).find(f => f.name === n);
    function show(n) { const f = field(n), v = a[n]; if (!visible(f, a)) return null; return [f.label, Array.isArray(v) ? v.map(x => label(f, x)).join("; ") : v ? label(f, v) : "Not answered"]; }
    const rows = (...names) => names.map(show).filter(Boolean);
    const sign = (who, extra = []) => { room(38); table(who, [...extra, ["Signature", { content: "", styles: { minCellHeight: 16 } }], ["Date", "        /        / 2027"]]); };

    para("2027 Living with Flying-Foxes (LWFF) Grant Application Form", 15, true, 2);
    para("Prepared with the grant helper prototype. Section numbers match Council's application form.", 9.5, false, 5);
    table("Section 1: Applicant details", [...rows("name", "company", "postal", "phone", "email", "gst", "abn", "role", "overdue")]);
    table("Section 2: Impacted property and roost distance", [...rows("inShire", "address", "town", "townOther", "roost", "impacted", "distance", "previousGrant")]);
    if (consentNeeded(a)) { room(95); para("Property owner consent (tenants with fixed items)", 11, true, 1); para(W.ownerConsent); sign("Property owner", rows("ownerName", "ownerContact")); }
    table("Section 3: Household, exposure and impact", rows("residents", "sensitive", "duration", "occupancy", "evidenceTypes", "crm", "summary"));
    const sum = Rules.totals(a.items), right = s => ({ content: t(s), styles: { halign: "right" } });
    table("Section 4: Products and services requested", [
      ...a.items.map(i => { const d = Rules.find(i.id); return [d.group, (i.id === "other" ? i.name : d.label) + (i.variant ? " - " + d[i.variant].toLowerCase() : "") + (a.role === "tenant" && Rules.needsConsent(i) ? " (owner consent needed)" : ""), right(Rules.money(i.cost))]; }),
      [{ content: "Total estimated project cost", colSpan: 2, styles: { fontStyle: "bold" } }, right(Rules.money(sum.total))], [{ content: "Total grant amount requested (maximum $1,500)", colSpan: 2, styles: { fontStyle: "bold" } }, right(Rules.money(sum.requested))]
    ], { cols: 3, columns: { 0: { cellWidth: 38 }, 2: { cellWidth: 32 } } });
    table("Section 5: Quotes, payment and special circumstances", rows("quotes", "suppliers", "upfront", "special", "specialText"));
    const g = field("rate");
    table("Section 6: Lifestyle impact and support survey (1 to 5)", [["Overall lifestyle impact", a.overall], ...g.rows.map(([r, n]) => [n, a["rate-" + r]]), ["Satisfaction with the support offered", a.satisfied], ...(a.heard ? [["How you heard about the grant", a.heard]] : [])]);
    room(40); para("Section 7: Funding terms and conditions", 11.5, true, 2); para(W.intro, 8.5); W.terms.forEach(x => para(x, 8.5, false, 1.8));
    y += 4; room(40); para("Section 8: Applicant declaration", 11.5, true, 2);
    [...a.declared].sort().forEach(i => para("[X]  " + W.declarations[i], 9, false, 2.5));
    sign("Applicant", [["Full legal name", a.name], ["Position (if applying for a business)", ""]]);
    para("Privacy notice", 10.5, true, 1); para(W.privacy, 8.5);
    a.photos.forEach((p, i) => {
      const k = Math.min(WIDTH / p.w, 98 / p.h), w = p.w * k, h = p.h * k;
      if (i === 0) { doc.addPage(); y = 24; para("Evidence photos", 13, true, 2); }
      room(h + 6); para(`Photo ${i + 1} of ${a.photos.length}`, 9.5, true, 0); doc.addImage(p.data, "JPEG", M, y, w, h); y += h + 8;
    });
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFillColor(255, 233, 168).rect(0, 0, 210, 13, "F"); doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(59, 44, 0).text("PROTOTYPE - NOT FOR LODGEMENT", 105, 8.3, { align: "center" });
      doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(90).text(`Page ${i} of ${n}`, 195, 289, { align: "right" });
    }
    return { doc, lostText };
  }
  root.GrantPdf = { build };
})(window);
