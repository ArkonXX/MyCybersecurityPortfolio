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

// Quest log tabs. Without JS both panels simply show one after the other.
const tabs = [...document.querySelectorAll(".tabs button")];
const questLog = document.getElementById("quests");
let current = "";
let openPanel = "";

function markNav() {
  const id = current === "quests" && openPanel === "labs" ? "labs" : current;
  document.querySelectorAll(".nav-links a").forEach(a =>
    a.classList.toggle("active", a.getAttribute("href") === "#" + id));
}

function openTab(id) {
  openPanel = id;
  tabs.forEach(t => {
    const on = t.getAttribute("aria-controls") === id;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
  });
  markNav();
}

if (tabs.length) {
  const bar = tabs[0].parentElement;
  bar.hidden = false;
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-label", "Quest log");
  questLog.classList.add("tabbed");
  tabs.forEach((t, i) => {
    const panel = document.getElementById(t.getAttribute("aria-controls"));
    t.setAttribute("role", "tab");
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", t.id);
    t.addEventListener("click", () => openTab(panel.id));
    t.addEventListener("keydown", e => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const next = tabs[(i + 1) % tabs.length]; // two tabs, so both arrows swap
      openTab(next.getAttribute("aria-controls"));
      next.focus();
    });
  });
  const go = hash => {
    const id = { "#labs": "labs", "#certs": "certs", "#quests": "certs" }[hash];
    if (!id) return;
    openTab(id);
    questLog.scrollIntoView();
  };
  openTab("certs");
  go(location.hash);
  addEventListener("popstate", () => go(location.hash));
  document.querySelectorAll('a[href="#labs"], a[href="#certs"], a[href="#quests"]').forEach(a =>
    a.addEventListener("click", e => {
      e.preventDefault();
      if (location.hash !== a.hash) history.pushState(null, "", a.hash);
      go(a.hash);
    }));
}

// Highlight the section being read in the nav
if (links && "IntersectionObserver" in window) {
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    current = e.target.id;
    markNav();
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
