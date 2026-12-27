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

// Called on popstate
function closeQuest() {
  if (leaving) { leaving = false; return; }
  if (quest.open) quest.close();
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
  addEventListener("popstate", closeQuest);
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

// The labs moved to their own page, so send old #labs links there
if (location.hash === "#labs" && document.getElementById("quests")) location.replace("labs.html");

// Tabs in the party. Without JS the panels simply show one after the other.
const tabBars = [...document.querySelectorAll(".tabs")];
let current = "";

function markNav() {
  document.querySelectorAll(".nav-links a").forEach(a =>
    a.classList.toggle("active", a.getAttribute("href") === "#" + current));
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
  addEventListener("popstate", () => go(location.hash));
  document.querySelectorAll(Object.keys(panels).map(h => `a[href="${h}"]`).join()).forEach(a =>
    a.addEventListener("click", e => {
      e.preventDefault();
      if (location.hash !== a.hash) history.pushState(null, "", a.hash);
      go(a.hash);
    }));
}

// Side quest filters. The options come from the data-* on each lab, and the choices are kept in the address.
const filters = document.querySelector(".filters");
if (filters) {
  const labs = [...document.querySelectorAll(".writeup")];
  const count = document.querySelector(".count");
  const none = document.querySelector(".none");
  const search = filters.elements.q;
  const order = ["Very Easy", "Easy", "Medium", "Hard", "Insane"];
  const groups = { difficulty: "Difficulty", os: "System", platform: "Platform" };
  const params = new URLSearchParams(location.search);
  const chosen = {};

  const show = () => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    labs.forEach(lab => {
      const text = lab.textContent.toLowerCase();
      const on = Object.keys(groups).every(k => !chosen[k] || lab.dataset[k] === chosen[k])
        && words.every(w => text.includes(w));
      lab.hidden = !on;
      if (on) shown++;
    });
    filters.querySelectorAll("button").forEach(b =>
      b.setAttribute("aria-pressed", (chosen[b.dataset.group] || "") === b.dataset.value));
    const total = labs.length + (labs.length === 1 ? " side quest" : " side quests");
    count.textContent = shown === labs.length ? total : `${shown} of ${total}`;
    none.hidden = shown > 0;
    const query = new URLSearchParams();
    Object.keys(groups).forEach(k => { if (chosen[k]) query.set(k, chosen[k]); });
    if (search.value.trim()) query.set("q", search.value.trim());
    history.replaceState(history.state, "", location.pathname + (query.size ? "?" + query : ""));
  };

  Object.entries(groups).forEach(([key, label]) => {
    const values = [...new Set(labs.map(l => l.dataset[key]))].sort((a, b) => order.indexOf(a) - order.indexOf(b) || a.localeCompare(b));
    chosen[key] = values.includes(params.get(key)) ? params.get(key) : "";
    const field = document.createElement("fieldset");
    const legend = document.createElement("legend");
    const options = document.createElement("div");
    legend.textContent = label;
    options.className = "options";
    ["", ...values].forEach(value => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = value || "All";
      b.dataset.group = key;
      b.dataset.value = value;
      b.addEventListener("click", () => { chosen[key] = value; show(); });
      options.append(b);
    });
    field.append(legend, options);
    filters.append(field);
  });
  search.value = params.get("q") || "";
  search.addEventListener("input", show);
  filters.addEventListener("submit", e => e.preventDefault());
  document.querySelector(".clear").addEventListener("click", () => {
    Object.keys(chosen).forEach(k => { chosen[k] = ""; });
    search.value = "";
    show();
    search.focus();
  });
  filters.hidden = false;
  show();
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
  const body = player.querySelector("img");
  const fx = scene.querySelector(".fx");
  const hp = scene.querySelector(".hp b");
  const button = scene.querySelector(".again");
  let run = 0; // goes up on every start or skip, which stops the previous fight

  const art = name => "assets/art/" + name + ".png";
  ["hero-swing", "hero-down", "hero-kneel", "hero-coffee", "hero-sip", "fx-fire", "fx-wings"].forEach(n => { new Image().src = art(n); });
  // Restart a CSS animation class
  const flash = (el, name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };
  const clear = () => {
    boss.classList.remove("hit", "nudge");
    player.classList.remove("dash", "burnt", "kneel", "sip", "limitbreak");
    body.src = art("hero");
    fx.classList.remove("slash", "fire", "flip", "big");
    scene.classList.remove("fallen", "reborn", "speak", "quake");
  };
  const setHp = n => { hp.style.width = n + "%"; hp.classList.toggle("low", n <= 35); };
  // The battle menu under the scene
  const hud = document.querySelector(".opening");
  const hpNow = hud.querySelector(".hp-now");
  const gauge = (name, value, ms = 500) => {
    const box = hud.querySelector("." + name);
    box.firstElementChild.style.transitionDuration = ms + "ms";
    box.firstElementChild.style.width = value + "%";
    box.classList.toggle("full", value === 100);
  };
  const setHero = n => {
    hpNow.textContent = n;
    hpNow.classList.toggle("low", n < 300);
    gauge("health", n / 9.99);
  };
  const win = () => {
    run++;
    clear();
    setHp(0);
    setHero(999);
    gauge("limit", 0);
    gauge("time", 100);
    scene.classList.add("won");
    button.textContent = "Fight again";
  };

  const fight = async () => {
    const mine = ++run;
    // Waits, then says whether this fight is still the current one
    const wait = ms => new Promise(done => setTimeout(() => done(mine === run), ms));
    const swing = async left => {
      flash(player, "dash");
      gauge("time", 0, 0);
      if (!await wait(300)) return false;
      body.src = art("hero-swing");
      fx.src = art("fx-slash");
      flash(fx, "slash");
      flash(boss, "hit");
      setHp(left);
      if (!await wait(300)) return false;
      fx.classList.remove("slash");
      body.src = art("hero");
      if (!await wait(420)) return false;
      player.classList.remove("dash");
      gauge("time", 100, 2100);
      return wait(600);
    };
    const fire = async (health, limit) => {
      fx.src = art("fx-fire");
      flash(fx, "fire");
      if (!await wait(580)) return false;
      fx.classList.remove("fire");
      flash(player, "burnt");
      setHero(health);
      gauge("limit", limit);
      if (!await wait(520)) return false;
      player.classList.remove("burnt");
      return health === 0 || wait(500);
    };
    // Down at 0 HP, up again on one knee, a coffee, then back at full health with wings of fire
    const comeback = async () => {
      gauge("time", 0, 0);
      body.src = art("hero-down");
      scene.classList.add("fallen");
      if (!await wait(1900)) return false;
      body.src = art("hero-kneel");
      player.classList.add("kneel");
      scene.classList.add("speak");
      if (!await wait(1100)) return false;
      player.classList.remove("kneel");
      body.src = art("hero-coffee");
      if (!await wait(900)) return false;
      body.src = art("hero-sip");
      player.classList.add("sip");
      if (!await wait(1200)) return false;
      player.classList.remove("sip");
      body.src = art("hero");
      scene.classList.remove("fallen");
      scene.classList.add("reborn", "quake");
      gauge("limit", 100);
      gauge("time", 100, 900);
      for (const n of [111, 333, 555, 777, 999]) {
        setHero(n);
        if (!await wait(120)) return false;
      }
      return wait(1000);
    };
    // Four fast cuts, the last one twice as big
    const limitBreak = async () => {
      scene.classList.remove("speak", "quake");
      gauge("limit", 0, 1200);
      gauge("time", 0, 0);
      player.classList.add("limitbreak");
      if (!await wait(300)) return false;
      fx.src = art("fx-slash");
      for (const [i, left] of [30, 20, 10, 0].entries()) {
        body.src = art("hero-swing");
        fx.classList.toggle("flip", i % 2 === 1);
        fx.classList.toggle("big", left === 0);
        flash(fx, "slash");
        flash(boss, left === 0 ? "hit" : "nudge"); // only the last cut flashes, fast flashing is unsafe
        if (left === 0) flash(scene, "quake");
        setHp(left);
        if (!await wait(230)) return false;
        body.src = art("hero");
        if (!await wait(left === 10 ? 420 : 110)) return false;
      }
      fx.classList.remove("slash");
      return wait(500);
    };

    clear();
    scene.classList.remove("won");
    setHp(100);
    setHero(999);
    gauge("limit", 0, 0);
    gauge("time", 0, 0);
    button.textContent = "Skip fight";
    if (!await wait(50)) return;
    gauge("time", 100, 850);
    if (await wait(850)
      && await swing(82) && await fire(640, 25)
      && await swing(61) && await fire(280, 50)
      && await swing(40) && await fire(0, 75)
      && await comeback() && await limitBreak()) win();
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
