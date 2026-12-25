(function (root) {
  const Rules = root.GrantRules || require("./grant-rules.js");
  const YN = [["yes", "Yes"], ["no", "No"]];
  const RATE = ["1", "2", "3", "4", "5"];
  // Each field: name, label, type, and optional hint / options / optional / when(answers).
  const STEPS = [
    { id: "check", title: "Check you can apply", short: "Check", fields: [
      { name: "inShire", label: "Is the property in Banana Shire?", type: "radio", options: YN },
      { name: "impacted", label: "Is it affected by an active flying-fox roost?", type: "radio", options: YN },
      { name: "role", label: "Are you the owner or a tenant?", type: "radio", options: [["owner", "Registered owner"], ["tenant", "Tenant"]] },
      { name: "previousGrant", label: "Have you or this property received a Living with Flying-Foxes grant before?", type: "radio", options: YN },
      { name: "overdue", label: "Do you have any overdue or unacquitted Council grants?", type: "radio", options: YN, hint: "Unacquitted means you haven't yet reported how the money was spent." },
      { name: "purchased", label: "Have you already bought, ordered or started any of the items?", type: "radio", options: YN },
      { name: "distance", label: "How far is the home from the roost?", type: "radio", options: [["0-50", "0 to 50 m"], ["50-100", "More than 50 m, up to 100 m"], [">100", "More than 100 m"], ["unsure", "Not sure"]], hint: "Council will measure this itself." },
      { name: "evidence", label: "Do you have evidence of the impact?", type: "radio", options: YN, hint: "For example recent photos, a diary, or cleaning receipts." }] },
    { id: "you", title: "Your details", short: "You", fields: [
      { name: "name", label: "Full legal name", type: "text", auto: "name" },
      { name: "company", label: "Company or business name", type: "text", optional: true, auto: "organization" },
      { name: "postal", label: "Postal address", type: "text", auto: "street-address" },
      { name: "phone", label: "Phone number", type: "tel", auto: "tel" },
      { name: "email", label: "Email address", type: "email", auto: "email" },
      { name: "gst", label: "Are you registered for GST?", type: "radio", options: YN, hint: "Most households aren't. If you are, Council pays the amount without GST." },
      { name: "abn", label: "ABN", type: "text", when: a => a.gst === "yes" }] },
    { id: "property", title: "The affected property", short: "Property", fields: [
      { name: "address", label: "Street address", type: "text" },
      { name: "town", label: "Town", type: "radio", options: ["Biloela", "Moura", "Wowan", "Theodore", "Baralaba", "Other"].map(t => [t, t]) },
      { name: "townOther", label: "Which town or locality?", type: "text", when: a => a.town === "Other" },
      { name: "roost", label: "Name or location of the nearest active roost", type: "text", hint: "For example \"Pocket Creek, Wowan\"." }] },
    { id: "impact", title: "Your household and the impact", short: "Impact", fields: [
      { name: "residents", label: "How many people live there permanently?", type: "radio", options: [["1", "1"], ["2-3", "2 to 3"], ["4+", "4 or more"]] },
      { name: "sensitive", label: "Does anyone in these groups live there?", type: "check", options: [["children", "Infants or young children"], ["elderly", "Elderly residents"], ["medical", "Someone with a relevant medical condition"], ["none", "None of these"]], hint: "Tick all that apply. No medical details are needed." },
      { name: "duration", label: "How long is the roost active each year?", type: "radio", options: [["year", "All year"], ["6-11", "6 to 11 months"], ["<6", "Less than 6 months"]] },
      { name: "occupancy", label: "How full is the roost?", type: "radio", options: [["high", "High"], ["medium", "Medium"], ["low", "Low"], ["unsure", "Not sure"]], hint: "Council will check this." },
      { name: "evidenceTypes", label: "What evidence will you attach?", type: "check", options: [["photos", "Clear photos of droppings, damage or the roost nearby"], ["diary", "Impact diary or log"], ["receipts", "Cleaning or maintenance receipts"], ["crm", "Council enquiry reference"], ["letter", "Supporting letter"]] },
      { name: "crm", label: "Council enquiry reference number", type: "text", when: a => (a.evidenceTypes || []).includes("crm") },
      { name: "photos", label: "Add photos to your form", type: "photos", optional: true, hint: "Up to 8 photos. They're added to your PDF and never uploaded." },
      { name: "summary", label: "Describe the impacts and how the items will help", type: "area" }] },
    { id: "items", title: "Items and quotes", short: "Items", fields: [
      { name: "items", label: "What would you like funded?", type: "items", hint: "Tick each item and enter the quoted cost." },
      { name: "ownerName", label: "Property owner's name", type: "text", when: a => consentNeeded(a) },
      { name: "ownerContact", label: "Property owner's phone or email", type: "text", when: a => consentNeeded(a) },
      { name: "quotes", label: "Do you have a quote or price screenshot for every item?", type: "radio", options: YN },
      { name: "suppliers", label: "Who are the suppliers or contractors on your quotes?", type: "area", hint: "You must use these suppliers unless Council agrees to a change in writing." },
      { name: "upfront", label: "Do you need the money before you buy?", type: "radio", options: YN, hint: "Normally you buy first and Council pays you back. For upfront payment, also attach Council's Payment Request Form." },
      { name: "special", label: "Are there special circumstances you'd like Council to consider?", type: "radio", options: YN, optional: true, hint: "This is voluntary." },
      { name: "specialText", label: "Special circumstances", type: "area", optional: true, when: a => a.special === "yes", hint: "Share only what you're comfortable sharing." }] },
    { id: "survey", title: "Short survey", short: "Survey", fields: [
      { name: "overall", label: "Overall, how much do flying-foxes affect your lifestyle?", type: "scale", ends: ["1 = little impact", "5 = extreme"] },
      { name: "rate", label: "How much does each of these affect your home?", type: "grid", rows: [["noise", "Noise"], ["smell", "Smell"], ["droppings", "Droppings"], ["mess", "Mess from fruit or plants"], ["health", "Health concerns"]], ends: ["1 = none", "5 = extreme"] },
      { name: "satisfied", label: "How satisfied are you with the support this grant offers?", type: "scale", ends: ["1 = nowhere near enough", "5 = exceptional"] },
      { name: "heard", label: "How did you hear about this grant?", type: "radio", optional: true, options: ["Council website", "Council newsletter", "Local print or radio", "Social media", "Word of mouth", "Other"].map(t => [t, t]) }] },
    { id: "review", title: "Check and download", short: "Finish", fields: [] }
  ];
  function consentNeeded(a) { return a.role === "tenant" && (a.items || []).some(Rules.needsConsent); }
  const visible = (f, a) => !f.when || !!f.when(a);

  function validate(step, a) {
    const errors = {};
    for (const f of step.fields) {
      if (!visible(f, a)) continue;
      const v = a[f.name], text = typeof v === "string" ? v.trim() : "";
      if (f.type === "items") {
        if (!v || !v.length) errors.items = "Choose at least one item.";
        else if (v.some(i => Rules.find(i.id).consent === "choice" && !i.variant)) errors.items = "Choose which type you want for each ticked item.";
        else if (v.some(i => i.id === "other" && !(i.name || "").trim())) errors.items = "Describe the other item.";
        else if (v.some(i => !(Number(i.cost) > 0) || Number(i.cost) > 1e6)) errors.items = "Enter a cost above $0 for each ticked item.";
      } else if (f.type === "grid") { if (f.rows.some(([r]) => !a[f.name + "-" + r])) errors[f.name] = "Choose a number on every row."; }
      else if (f.type === "check") { if (!f.optional && !(v && v.length)) errors[f.name] = "Tick at least one."; else if (v && v.includes("none") && v.length > 1) errors[f.name] = "Tick \"None of these\" on its own, or untick it."; }
      else if (f.type !== "photos" && !f.optional && !text) errors[f.name] = f.type === "radio" || f.type === "scale" ? "Choose an answer." : "Please fill this in.";
      else if (f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) errors[f.name] = "Enter an email address like name@example.com.";
      else if (f.type === "tel" && !/^\+?\d{8,12}$/.test(text.replace(/[\s()-]/g, ""))) errors[f.name] = "Enter a phone number with its area code, like 07 4992 9500.";
      else if (f.name === "abn" && !Rules.validAbn(text)) errors[f.name] = "Check the ABN. It should have 11 digits.";
    }
    return errors;
  }
  const label = (f, v) => ((f.options || []).find(o => o[0] === v) || [v, v])[1];
  const api = { STEPS, RATE, visible, validate, consentNeeded, label };
  if (typeof module !== "undefined") module.exports = api; else root.GrantSchema = api;
})(typeof window !== "undefined" ? window : globalThis);
