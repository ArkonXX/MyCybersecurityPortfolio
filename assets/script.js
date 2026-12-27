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

// Side quest window: open a write-up on top of the page. The browser's back button closes it.
const quest = document.querySelector(".quest");
let leaving = false;

// Called on popstate. True when the event belonged to the window, so the page should not scroll.
function closeQuest() {
  if (leaving) { leaving = false; return true; }
  if (!quest || !quest.open) return false;
  quest.close();
  return true;
}

async function openQuest(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status);
  const page = new DOMParser().parseFromString(await res.text(), "text/html");
  const article = page.querySelector(".article");
  if (!article) throw new Error("No write-up in " + url);
  article.querySelectorAll("img[src]").forEach(i => { i.src = new URL(i.getAttribute("src"), url).href; });
  article.querySelectorAll("a[href]").forEach(a => {
    a.href = new URL(a.getAttribute("href"), url).href;
    a.target = "_blank";
    a.rel = "noopener";
  });
  const body = quest.querySelector(".quest-body");
  quest.querySelector("h2").textContent = article.querySelector("h1").textContent;
  quest.querySelector(".quest-full").href = url;
  body.replaceChildren(article);
  quest.showModal();
  body.scrollTop = 0;
  body.focus({ preventScroll: true });
  history.pushState({ quest: true }, "");
}

if (quest && quest.showModal) {
  let loading = false;
  let opener = null;
  document.querySelectorAll('a[href^="writeups/"]').forEach(a => a.addEventListener("click", async e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // let people open a new tab
    e.preventDefault();
    if (loading) return;
    loading = true;
    opener = a;
    try { await openQuest(a.href); } catch { location.href = a.href; }
    loading = false;
  }));
  quest.querySelector(".quest-close").addEventListener("click", () => quest.close());
  quest.addEventListener("click", e => { // a click outside the window closes it
    const b = quest.getBoundingClientRect();
    if (e.target === quest && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) quest.close();
  });
  quest.addEventListener("close", () => {
    if (opener) opener.focus({ preventScroll: true });
    if (history.state && history.state.quest) { leaving = true; history.back(); }
  });
}

// Tabs in the quest log and the party. Without JS the panels simply show one after the other.
const tabBars = [...document.querySelectorAll(".tabs")];
let current = "";

function markNav() {
  const labsOpen = document.getElementById("tab-labs")?.getAttribute("aria-selected") === "true";
  const id = current === "quests" && labsOpen ? "labs" : current;
  document.querySelectorAll(".nav-links a").forEach(a =>
    a.classList.toggle("active", a.getAttribute("href") === "#" + id));
}

function openTab(id) {
  const bar = document.querySelector(`.tabs [aria-controls="${id}"]`).parentElement;
  [...bar.children].forEach(t => {
    const on = t.getAttribute("aria-controls") === id;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
  });
  markNav();
}

if (tabBars.length) {
  const panels = {}; // which panel each #link opens
  tabBars.forEach(bar => {
    const section = bar.closest("section");
    const tabs = [...bar.children];
    bar.hidden = false;
    bar.setAttribute("role", "tablist");
    bar.setAttribute("aria-label", section.querySelector("h2").textContent);
    section.classList.add("tabbed");
    tabs.forEach((t, i) => {
      const panel = document.getElementById(t.getAttribute("aria-controls"));
      t.setAttribute("role", "tab");
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", t.id);
      panels["#" + panel.id] = panel.id;
      t.addEventListener("click", () => openTab(panel.id));
      t.addEventListener("keydown", e => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        const next = tabs[(i + 1) % tabs.length]; // two tabs, so both arrows swap
        openTab(next.getAttribute("aria-controls"));
        next.focus();
      });
    });
    const first = tabs[0].getAttribute("aria-controls");
    panels["#" + section.id] = first;
    openTab(first);
  });
  const go = hash => {
    const id = panels[hash];
    if (!id) return;
    openTab(id);
    document.getElementById(id).closest("section").scrollIntoView();
  };
  go(location.hash);
  addEventListener("popstate", () => { if (!closeQuest()) go(location.hash); });
  document.querySelectorAll(Object.keys(panels).map(h => `a[href="${h}"]`).join()).forEach(a =>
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

// Title screen: hero against dragon. Plays once. Without JS, or with reduced motion, the dragon is already down.
const scene = document.querySelector(".scene");
if (scene) {
  const boss = scene.querySelector(".boss");
  const player = scene.querySelector(".player");
  const fx = scene.querySelector(".fx");
  const hp = scene.querySelector(".hp b");
  const button = scene.querySelector(".again");
  let run = 0; // goes up on every start or skip, which stops the previous fight

  const art = name => "assets/art/" + name + ".png";
  ["hero-swing", "fx-fire"].forEach(n => { new Image().src = art(n); });
  // Restart a CSS animation class
  const flash = (el, name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };
  const clear = () => {
    boss.classList.remove("hit");
    player.classList.remove("dash", "burnt");
    player.src = art("hero");
    fx.classList.remove("slash", "fire");
  };
  const setHp = n => { hp.style.width = n + "%"; hp.classList.toggle("low", n <= 35); };
  const win = () => {
    run++;
    clear();
    setHp(0);
    scene.classList.add("won");
    button.textContent = "Fight again";
  };

  const fight = async () => {
    const mine = ++run;
    // Waits, then says whether this fight is still the current one
    const wait = ms => new Promise(done => setTimeout(() => done(mine === run), ms));
    const swing = async left => {
      flash(player, "dash");
      if (!await wait(300)) return false;
      player.src = art("hero-swing");
      fx.src = art("fx-slash");
      flash(fx, "slash");
      flash(boss, "hit");
      setHp(left);
      if (!await wait(300)) return false;
      fx.classList.remove("slash");
      player.src = art("hero");
      if (!await wait(420)) return false;
      player.classList.remove("dash");
      return wait(600);
    };
    const fire = async () => {
      fx.src = art("fx-fire");
      flash(fx, "fire");
      if (!await wait(580)) return false;
      fx.classList.remove("fire");
      flash(player, "burnt");
      if (!await wait(520)) return false;
      player.classList.remove("burnt");
      return wait(500);
    };

    clear();
    scene.classList.remove("won");
    setHp(100);
    button.textContent = "Skip fight";
    if (await wait(900) && await swing(70) && await fire() && await swing(32) && await fire() && await swing(0)) win();
  };

  button.hidden = false;
  button.addEventListener("click", () => scene.classList.contains("won") ? fight() : win());
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) win();
  else fight();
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

// Copy buttons: only shown where the browser can copy
if (navigator.clipboard) document.querySelectorAll(".copy").forEach(button => {
  button.hidden = false;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = "Copied";
    } catch {
      button.textContent = "No luck";
    }
    setTimeout(() => { button.textContent = "Copy"; }, 2000);
  });
});

// Shrink Steam's fixed-size cards to fit their boxes
if ("ResizeObserver" in window) {
  const ro = new ResizeObserver(entries => entries.forEach(e =>
    e.target.style.setProperty("--fit", Math.min(1, e.contentRect.width / 646))));
  document.querySelectorAll(".steam").forEach(box => ro.observe(box));
}
