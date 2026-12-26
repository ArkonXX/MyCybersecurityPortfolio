// Footer year
const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Mobile menu
const toggle = document.querySelector(".nav-toggle");
const links = document.querySelector(".nav-links");
if (toggle && links) {
  const setOpen = open => {
    links.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", open);
  };
  toggle.addEventListener("click", () => setOpen(!links.classList.contains("open")));
  links.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", e => { if (e.key === "Escape") setOpen(false); });
}

// Highlight the section being read in the nav
if (links && "IntersectionObserver" in window) {
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    links.querySelectorAll("a").forEach(a =>
      a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
  }), { rootMargin: "-40% 0px -55% 0px" });
  document.querySelectorAll("main > section").forEach(s => io.observe(s));
}

// Dialogue box: type the text out. Click it to skip. The text is in the HTML, so it works without JS.
const line = document.querySelector("[data-type]");
if (line && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const text = line.textContent.trim();
  const spoken = document.createElement("span");
  spoken.setAttribute("aria-hidden", "true");
  text.split(" ").forEach((word, i) => {
    if (i) spoken.append(" ");
    const w = document.createElement("span");
    w.style.whiteSpace = "nowrap";
    [...word].forEach(ch => { const c = document.createElement("i"); c.textContent = ch; w.append(c); });
    spoken.append(w);
  });
  line.setAttribute("role", "text");
  line.setAttribute("aria-label", text);
  line.replaceChildren(spoken);
  const chars = [...spoken.querySelectorAll("i")];
  let n = 0;
  const timer = setInterval(() => {
    if (n >= chars.length) return clearInterval(timer);
    chars[n++].classList.add("on");
  }, 24);
  line.closest(".window").addEventListener("click", () => {
    clearInterval(timer);
    chars.forEach(c => c.classList.add("on"));
  });
}

// Command menu: arrow keys move the cursor, like it should
document.querySelectorAll(".command").forEach(menu => {
  const items = [...menu.querySelectorAll("a")];
  menu.addEventListener("keydown", e => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    items[(items.indexOf(document.activeElement) + step + items.length) % items.length].focus();
  });
});
