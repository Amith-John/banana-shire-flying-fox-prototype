// Slow background fade on the home page. Off for people who prefer reduced motion, with a pause button for everyone else.
(function () {
  const HOLD = 9000, slides = [...document.querySelectorAll(".slides img")], button = document.getElementById("pause");
  if (slides.length < 2 || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  let at = 0, timer = null, paused = false;
  const load = i => { const s = slides[i]; if (s.dataset.src) { s.src = s.dataset.src; delete s.dataset.src; } return s.decode(); };
  async function next() {
    const to = (at + 1) % slides.length;
    try { await load(to); } catch { return plan(); } // keep the current photo if the next one can't load
    if (paused || document.hidden) return;
    slides[at].classList.remove("on"); slides[to].classList.add("on"); at = to; plan();
  }
  function plan() { clearTimeout(timer); if (!paused && !document.hidden) timer = setTimeout(next, HOLD); }
  button.hidden = false;
  button.addEventListener("click", () => {
    paused = !paused; button.textContent = paused ? "Play photos" : "Pause photos"; plan();
  });
  document.addEventListener("visibilitychange", plan);
  plan();
})();
