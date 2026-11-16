// Footer year
const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Mobile menu
const toggle = document.querySelector(".nav-toggle");
const links = document.querySelector(".nav-links");
if (toggle && links) {
  toggle.addEventListener("click", () => {
    const open = links.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open);
  });
  links.querySelectorAll("a").forEach(a =>
    a.addEventListener("click", () => links.classList.remove("open"))
  );
}

// Fade sections in on scroll + highlight the current nav link
const sections = document.querySelectorAll(".section");
const navLinks = document.querySelectorAll(".nav-links a");
if ("IntersectionObserver" in window) {
  sections.forEach(s => s.classList.add("reveal"));
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add("visible");
      navLinks.forEach(a =>
        a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id)
      );
    });
  }, { threshold: 0.2 });
  sections.forEach(s => io.observe(s));
}

// ---------- Terminal: show the CV in the shell ----------
const termBody = document.getElementById("term-body");
const CV = [
  '<span class="h"># Hugo Nunes</span> <span class="m">— Junior Security Analyst</span>',
  '<span class="m">Portugal · open to new opportunities</span>',
  '',
  '<span class="h">## Experience</span>',
  '<span class="k">2026 → now</span>   Junior Security Analyst · ABP Consultancy (InfoSec team)',
  '<span class="k">[year] → 2026</span> Kafka DevOps Engineer · ABP Consultancy',
  '<span class="k">[years]</span>       [Role] · Montepio Gestão de Activos',
  '',
  '<span class="h">## Summary</span>',
  'Developer for the last decade, now moving into security.',
  'Focus: pentesting &amp; red teaming, with time on the blue team too.',
  '',
  '<span class="h">## Stack</span>',
  'Kafka · Confluent / Conduktor · Docker · Linux · Python · UiPath · AWS (in training)',
  '',
  '<span class="h">## Learning</span>',
  'Hack The Box Academy · [certification in progress]',
  '',
  '<span class="m">→ full version: </span><a href="assets/cv.pdf" target="_blank" rel="noopener">cv.pdf</a>'
];
const ABOUT = [
  'nunes',
  '',
  '<span class="k">name</span>      Hugo Nunes',
  '<span class="k">role</span>      Junior Security Analyst',
  '<span class="k">location</span>  Portugal',
  '<span class="k">background</span> developer for the last decade',
  '<span class="k">focus</span>     pentest / red team (and some blue team)',
  '<span class="k">now</span>       learning security one lab at a time (HTB Academy)',
  '',
  '<span class="m">→ more: </span><a href="#about">cd ~/about</a>'
];
const GITHUB = [
  'origin  <a href="https://github.com/ArkonXX" target="_blank" rel="noopener">https://github.com/ArkonXX</a> (fetch)',
  'origin  <a href="https://github.com/ArkonXX" target="_blank" rel="noopener">https://github.com/ArkonXX</a> (push)'
];
const COMMANDS = {
  about:  { cmd: "whoami",        out: ABOUT },
  cv:     { cmd: "echo $CV",      out: CV },
  github: { cmd: "git remote -v", out: GITHUB }
};
let busy = false;
const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));

function promptLine() {
  const p = document.createElement("p");
  p.className = "eyebrow terminal term-line";
  p.innerHTML = '<span class="t-user">nunes@portfolio</span><span class="t-sep">:</span><span class="t-path">~</span><span class="t-sep">$</span> <span class="t-cmd"></span><span class="t-cursor" aria-hidden="true"></span>';
  termBody.appendChild(p);
  return p;
}

async function runCommand(key) {
  const c = COMMANDS[key];
  if (!c || busy || !termBody) return;
  busy = true;
  // start fresh, like running `clear` first
  termBody.innerHTML = "";
  const line = promptLine();
  const cmdEl = line.querySelector(".t-cmd");
  for (const ch of c.cmd) { cmdEl.textContent += ch; await sleep(55); }
  await sleep(200);
  line.querySelector(".t-cursor").remove();
  for (const html of c.out) {
    const o = document.createElement("div");
    o.className = "term-out";
    o.innerHTML = html || "&nbsp;";
    termBody.appendChild(o);
    termBody.scrollTop = termBody.scrollHeight;
    await sleep(35);
  }
  promptLine();
  termBody.scrollTop = termBody.scrollHeight;
  busy = false;
}

document.querySelectorAll("[data-term]").forEach(el =>
  el.addEventListener("click", e => {
    e.preventDefault();
    runCommand(el.dataset.term);
    document.getElementById("term").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  })
);
