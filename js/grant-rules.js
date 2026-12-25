(function (root) {
  const CAP = 1500;
  // consent: "no" = portable, "yes" = tenant needs owner consent, "choice" = depends on the version chosen.
  const ITEMS = [
    ["vehicle-cover", "Droppings", "Vehicle cover", "1-5 yrs", "no"],
    ["clothesline-cover", "Droppings", "Removable clothesline cover", "1-5 yrs", "no"],
    ["dryer", "Droppings", "Clothes dryer", "5+ yrs", "choice", "Freestanding or portable", "Wall-mounted or vented"],
    ["gazebo", "Droppings", "Marquee, gazebo or shade", "5+ yrs", "choice", "Portable marquee or freestanding gazebo", "Fixed shade cloth, awning or pergola"],
    ["first-flush", "Droppings", "Rainwater first-flush diverter", "5+ yrs", "yes"],
    ["pressure-cleaner", "Droppings", "High-pressure water cleaner", "1-5 yrs", "no"],
    ["solar-cleaning", "Droppings", "Solar panel cleaning", "<1 yr", "yes"],
    ["house-cleaning", "Droppings", "House cleaning products or services", "<1 yr", "no"],
    ["deodoriser", "Odour", "Fragrance dispenser or deodoriser", "<1 yr", "no"],
    ["air-con", "Odour", "Air-conditioner or evaporative cooler", "5+ yrs", "choice", "Portable unit", "Fixed or split-system unit"],
    ["air-purifier", "Odour", "Portable air purifier", "1-5 yrs", "no"],
    ["draught", "Noise", "Draught stoppers or sound-proofing", "5+ yrs", "choice", "Removable stoppers or peel-off seals", "Permanent sound-proofing"],
    ["insulation", "Noise", "Roof or wall insulation", "5+ yrs", "yes"],
    ["curtains", "Noise", "Heavy curtains", "5+ yrs", "choice", "On existing rods or tracks", "New brackets or drilling"],
    ["double-glazing", "Noise", "Double-glazed windows", "5+ yrs", "yes"],
    ["shutters", "Noise", "External shutters", "5+ yrs", "yes"],
    ["netting", "Vegetation damage", "Wildlife-safe fruit covers or netting", "1-5 yrs", "choice", "Removable, on your own plants", "Fixed frames or landlord's trees"],
    ["tree-removal", "Vegetation damage", "Tree removal", "5+ yrs", "yes"],
    ["tree-trimming", "Vegetation damage", "Tree trimming", "1-5 yrs", "yes"],
    ["other", "Other", "Another item that reduces flying-fox impacts", "", "choice", "Portable, no changes to the property", "Fixed, or changes the property"]
  ].map(([id, group, label, life, consent, portable, fixed]) => ({ id, group, label, life, consent, portable, fixed }));
  const find = id => ITEMS.find(i => i.id === id);

  function needsConsent(chosen) {
    const item = find(chosen.id);
    return !!item && (item.consent === "yes" || (item.consent === "choice" && chosen.variant === "fixed"));
  }
  function totals(items) {
    const cents = items.reduce((s, i) => s + Math.round((Number(i.cost) || 0) * 100), 0);
    return { total: cents / 100, requested: Math.min(cents / 100, CAP), ownContribution: Math.max(0, cents - CAP * 100) / 100 };
  }

  // Answers use "yes" / "no"; anything else counts as not answered yet.
  function assess(a) {
    const blockers = [], warnings = [];
    if (a.inShire === "no") blockers.push("The property must be inside Banana Shire.");
    if (a.impacted === "no") blockers.push("The property must be affected by an active flying-fox roost.");
    if (a.previousGrant === "yes") blockers.push("Only one LWFF grant is allowed per property. Previous recipients can't apply again.");
    if (a.overdue === "yes") blockers.push("You must first acquit any overdue Council grant.");
    if (a.purchased === "yes") blockers.push("Council can't pay for anything bought, ordered or started before written approval.");
    if (a.distance === ">100") warnings.push("Homes more than 100 m from a roost are funded only if money is left over.");
    if (a.distance === "unsure") warnings.push("Council will measure the distance for you. Homes within 100 m come first.");
    if (a.evidence === "no") warnings.push("You'll need evidence before you apply, such as recent photos, a diary or cleaning records.");
    const keys = ["inShire", "impacted", "previousGrant", "overdue", "purchased", "role", "distance", "evidence"];
    const answered = keys.every(k => a[k]);
    const outcome = blockers.length ? "not-eligible" : !answered ? "incomplete" : a.distance === ">100" ? "leftover-funds" : "can-apply";
    return { outcome, blockers, warnings };
  }

  function validAbn(text) {
    const d = String(text).replace(/\s/g, "");
    if (!/^\d{11}$/.test(d)) return false;
    const w = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
    return [...d].reduce((s, c, i) => s + (Number(c) - (i === 0 ? 1 : 0)) * w[i], 0) % 89 === 0;
  }
  const money = n => "$" + Number(n).toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const api = { CAP, ITEMS, find, needsConsent, totals, assess, validAbn, money };
  if (typeof module !== "undefined") module.exports = api; else root.GrantRules = api;
})(typeof window !== "undefined" ? window : globalThis);
