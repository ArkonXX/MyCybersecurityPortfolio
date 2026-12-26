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
  addEventListener("popstate", () => { if (!closeQuest()) go(location.hash); });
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

// Title screen: replay a real pentest as a boss battle. Without JS, or with reduced motion,
// the whole log shows at once and the boss is already down.
const battle = document.querySelector(".battle");
if (battle) {
  const scene = document.querySelector(".scene");
  const boss = scene.querySelector(".boss");
  const player = scene.querySelector(".player");
  const fx = scene.querySelector(".fx");
  const hp = scene.querySelector(".hp b");
  const button = battle.querySelector(".battle-button");
  const moves = [...battle.querySelectorAll(".moves li")];
  let run = 0; // goes up on every start or skip, which stops the previous replay

  // Restart a CSS animation class
  const flash = (el, name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };
  const clear = () => {
    boss.classList.remove("hit");
    player.classList.remove("act");
    fx.classList.remove("fly", "raise");
  };

  // Wrap each letter once, so text can appear without moving the layout
  const letters = moves.map(li => {
    const line = li.querySelector("span");
    const text = line.textContent;
    const shown = document.createElement("span");
    shown.setAttribute("aria-hidden", "true");
    text.split(" ").forEach((word, i) => {
      if (i) shown.append(" ");
      const w = document.createElement("span");
      w.style.whiteSpace = "nowrap";
      [...word].forEach(ch => { const c = document.createElement("i"); c.className = "on"; c.textContent = ch; w.append(c); });
      shown.append(w);
    });
    const spoken = document.createElement("span");
    spoken.className = "sr-only";
    spoken.textContent = text;
    line.replaceChildren(spoken, shown);
    return [...shown.querySelectorAll("i")];
  });

  // Jump to the last line
  const skip = () => {
    run++;
    clear();
    moves.forEach((m, i) => m.classList.toggle("now", i === moves.length - 1));
    letters.flat().forEach(c => c.classList.add("on"));
    fx.src = "assets/art/fx-report.png";
    fx.classList.add("raise");
    scene.classList.add("won");
    hp.style.width = "0";
    button.textContent = "Replay";
  };

  const play = async () => {
    const mine = ++run;
    // Waits, then says whether this replay is still the current one
    const wait = ms => new Promise(done => setTimeout(() => done(mine === run), ms));
    clear();
    scene.classList.remove("won");
    battle.classList.add("playing");
    hp.style.width = "100%";
    hp.classList.remove("low");
    button.textContent = "Skip";
    moves.forEach(m => m.classList.remove("now"));
    letters.flat().forEach(c => c.classList.remove("on"));
    if (!await wait(700)) return;

    for (const [i, move] of moves.entries()) {
      moves.forEach(m => m.classList.toggle("now", m === move));
      const last = i === moves.length - 1;
      fx.src = "assets/art/fx-" + move.dataset.fx + ".png";
      if (last) {
        scene.classList.add("won");
        fx.classList.remove("fly");
        fx.classList.add("raise");
      } else {
        flash(player, "act");
        flash(fx, "fly");
        if (!await wait(580)) return;
        fx.classList.remove("fly");
        flash(boss, "hit");
        hp.style.width = move.dataset.hp + "%";
        hp.classList.toggle("low", move.dataset.hp <= 30);
      }
      for (const c of letters[i]) {
        c.classList.add("on");
        if (!await wait(18)) return;
      }
      if (!await wait(1500)) return;
    }
    button.textContent = "Replay"; // stays on the last line, with the report held up
    run++;
  };

  button.hidden = false;
  button.addEventListener("click", () => button.textContent === "Skip" ? skip() : play());
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) button.textContent = "Replay";
  else play();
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
