// Footer year
const yearEl = document.getElementById("year");
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Hero: every "Go back to step 1" is another attempt, and another coffee ring
const again = document.getElementById("again");
const rings = document.getElementById("rings");
const attempt = document.getElementById("attempt");
const MAX_RINGS = 10;
let attempts = 1;

if (again && rings && attempt) {
  again.addEventListener("click", () => {
    attempts += 1;
    attempt.textContent = "Attempt " + attempts;

    const ring = rings.firstElementChild.cloneNode(true);
    ring.setAttribute("class", "ring ring-new");
    ring.style.left = Math.random() * 85 + "%";
    ring.style.top = Math.random() * 42 + "%";
    ring.style.setProperty("--turn", Math.random() * 360 + "deg");
    rings.appendChild(ring);
    // keep the first ring, drop the oldest of the others
    if (rings.children.length > MAX_RINGS) rings.children[1].remove();
  });
}

// Highlight the current section in the menu
const navLinks = document.querySelectorAll(".nav-links a");
if ("IntersectionObserver" in window && navLinks.length) {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      const link = document.querySelector('.nav-links a[href="#' + e.target.id + '"]');
      if (link) link.classList.toggle("active", e.isIntersecting);
    });
  }, { rootMargin: "-30% 0px -69% 0px" });
  document.querySelectorAll("main > section[id]").forEach(s => io.observe(s));
}
