// ===== Helpers
const qs = (s, el = document) => el.querySelector(s);
const qsa = (s, el = document) => [...el.querySelectorAll(s)];

qs("#year").textContent = new Date().getFullYear();

// ===== Reveal on view (IntersectionObserver)
const revealEls = qsa(".reveal");
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) e.target.classList.add("is-visible");
  }
}, { threshold: 0.12 });
revealEls.forEach(el => io.observe(el));

// ===== Count up when visible
const counters = qsa("[data-count]");
const counterIO = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const el = e.target;
    const target = Number(el.dataset.count || "0");
    animateCount(el, target, 900);
    counterIO.unobserve(el);
  }
}, { threshold: 0.6 });
counters.forEach(el => counterIO.observe(el));

function animateCount(el, target, duration = 900) {
  const start = performance.now();
  const from = 0;
  const tick = (t) => {
    const p = Math.min(1, (t - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.floor(from + (target - from) * eased);
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ===== Tilt cards (lightweight)
qsa("[data-tilt]").forEach(card => {
  let bounds = null;

  card.addEventListener("mouseenter", () => {
    bounds = card.getBoundingClientRect();
  });

  card.addEventListener("mousemove", (ev) => {
    if (!bounds) return;
    const x = ev.clientX - bounds.left;
    const y = ev.clientY - bounds.top;

    const rx = ((y / bounds.height) - 0.5) * -10;
    const ry = ((x / bounds.width) - 0.5) * 10;

    card.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) translateY(-2px)`;
  });

  card.addEventListener("mouseleave", () => {
    bounds = null;
    card.style.transform = "";
  });
});

// ===== Scroll-driven parallax (RAF loop)
let scrollY = window.scrollY;
let targetScrollY = scrollY;

window.addEventListener("scroll", () => {
  targetScrollY = window.scrollY;
}, { passive: true });

const orbWrap = qsa(".hero__orb .orb");
const hero = qs(".hero");

function raf() {
  // smooth scrollY towards target (cheap smoothness without libraries)
  scrollY += (targetScrollY - scrollY) * 0.08;

  // Parallax orbs
  const heroTop = hero.getBoundingClientRect().top;
  const factor = Math.max(-1, Math.min(1, heroTop / window.innerHeight));
  orbWrap.forEach((orb, i) => {
    const depth = (i + 1) * 10;
    const y = factor * depth * 14;
    const x = factor * depth * 6;
    orb.style.transform = `translate(${x}px, ${y}px)`;
  });

  // Animate canvas particles
  drawFx();

  requestAnimationFrame(raf);
}
requestAnimationFrame(raf);

// ===== Canvas particles (performance-friendly)
const canvas = qs("#fx");
const ctx = canvas.getContext("2d", { alpha: true });

let dpr = Math.min(2, window.devicePixelRatio || 1);
let W = 0, H = 0;

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = Math.floor(window.innerWidth * dpr);
  H = Math.floor(window.innerHeight * dpr);
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = "100%";
  canvas.style.height = "100%";
}
window.addEventListener("resize", resize);
resize();

const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let density = prefersReduced ? 40 : 120;
let particles = [];

function seedParticles() {
  particles = Array.from({ length: density }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: Math.random() * (2.2 * dpr) + (0.8 * dpr),
    vx: (Math.random() - 0.5) * 0.35 * dpr,
    vy: (Math.random() - 0.5) * 0.35 * dpr,
    a: Math.random() * 0.45 + 0.08
  }));
}
seedParticles();

qs("#boost").addEventListener("click", () => {
  density = Math.min(240, density + 40);
  seedParticles();
});

function drawFx() {
  ctx.clearRect(0, 0, W, H);

  // soft vignette
  ctx.save();
  ctx.globalAlpha = 0.35;
  const grd = ctx.createRadialGradient(W*0.7, H*0.25, 10, W*0.5, H*0.5, Math.max(W,H));
  grd.addColorStop(0, "rgba(0,255,120,0.18)");
  grd.addColorStop(0.5, "rgba(255,0,180,0.08)");
  grd.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(0,0,W,H);
  ctx.restore();

  // particles
  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;

    if (p.x < -50) p.x = W + 50;
    if (p.x > W + 50) p.x = -50;
    if (p.y < -50) p.y = H + 50;
    if (p.y > H + 50) p.y = -50;

    ctx.globalAlpha = p.a;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(233,238,245,0.9)";
    ctx.fill();
  }

  // connections (limited to keep perf)
  if (!prefersReduced && density <= 160) {
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i], b = particles[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < 140 * dpr) {
          ctx.strokeStyle = "rgba(0,255,120,0.35)";
          ctx.lineWidth = 1 * dpr;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
  }
}