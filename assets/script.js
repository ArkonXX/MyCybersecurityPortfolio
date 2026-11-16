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
