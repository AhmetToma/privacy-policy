// Faravo homepage interactions. Vanilla JS, no dependencies, no network requests.
// Everything degrades to a static page without JS, and motion stops under prefers-reduced-motion.
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  /** Calls fn(true/false) as el enters/leaves the viewport. */
  const watch = (el, fn, options = { threshold: 0.2 }) => {
    if (!el) return;
    new IntersectionObserver((es) => es.forEach((e) => fn(e.isIntersecting)), options).observe(el);
  };

  // ---------------------------------------------------------------- Nav
  const nav = $(".nav");
  const onScroll = () => nav && nav.classList.toggle("scrolled", window.scrollY > 12);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // ---------------------------------------------------------------- Split headline into words
  $$(".split").forEach((el) => {
    let i = 0;
    const word = (content) => {
      const w = document.createElement("span");
      w.className = "w";
      const inner = document.createElement("span");
      inner.style.setProperty("--i", i++);
      inner.append(content);
      w.append(inner);
      return w;
    };
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            frag.append(/^\s+$/.test(part) ? document.createTextNode(part) : word(part));
          });
          n.replaceWith(frag);
        } else if (n.nodeType === Node.ELEMENT_NODE && n.tagName !== "BR") {
          walk(n);
        }
      });
    };
    walk(el);
  });

  // ---------------------------------------------------------------- Reveal on scroll
  const revealer = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      revealer.unobserve(e.target);
    }),
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );
  $$(".reveal, .split").forEach((el) => revealer.observe(el));

  // ---------------------------------------------------------------- Hero video, tilt, live chip
  const video = $(".hero-video");
  if (video) {
    if (reduceMotion) {
      video.removeAttribute("autoplay");
      video.pause();
    } else {
      // Pause while off screen to save battery.
      watch(video, (visible) => (visible ? video.play().catch(() => {}) : video.pause()), { threshold: 0.05 });
    }
  }

  const tilt = $("[data-tilt]");
  const hero = $(".hero");
  if (tilt && hero && finePointer && !reduceMotion) {
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.transform = `rotateY(${x * 5}deg) rotateX(${-y * 4}deg)`;
    });
    hero.addEventListener("pointerleave", () => (tilt.style.transform = ""));
  }

  const ms = $("[data-ms]");
  if (ms && !reduceMotion) {
    setInterval(() => (ms.textContent = String(11 + Math.round(Math.random() * 5))), 1100);
  }

  // ---------------------------------------------------------------- Marquee: duplicate for a seamless loop
  const track = $(".marquee-track");
  if (track && !reduceMotion) {
    Array.from(track.children).forEach((li) => {
      const c = li.cloneNode(true);
      c.setAttribute("aria-hidden", "true");
      track.append(c);
    });
  }

  // ---------------------------------------------------------------- Pointer spotlight on cards
  if (finePointer) {
    document.addEventListener("pointermove", (e) => {
      const card = e.target instanceof Element ? e.target.closest(".spot") : null;
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    }, { passive: true });
  }

  // ---------------------------------------------------------------- Magnetic buttons
  if (finePointer && !reduceMotion) {
    $$(".magnetic").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        b.style.setProperty("--bx", `${(e.clientX - r.left - r.width / 2) * 0.16}px`);
        b.style.setProperty("--by", `${(e.clientY - r.top - r.height / 2) * 0.3}px`);
      });
      b.addEventListener("pointerleave", () => {
        b.style.setProperty("--bx", "0px");
        b.style.setProperty("--by", "0px");
      });
    });
  }

  // ---------------------------------------------------------------- Trackpad demo
  const screen = $("[data-screen]");
  const mirrorHost = $("[data-mirror]");
  const pad = $("[data-pad]");
  if (screen && mirrorHost && pad) {
    const mirror = screen.cloneNode(true);
    mirror.removeAttribute("data-screen");
    mirrorHost.append(mirror);
    const screens = [screen, mirror];
    const finger = $(".pad-finger", pad);
    const status = $("#pad-status");
    const iconsOf = (s) => $$(".s-dock i", s);
    // Spoken and shown text comes from the page, so each language supplies its own.
    const say = (key, fallback, app = "") => (pad.dataset[key] || fallback).replace("{app}", app);

    let cx = 62;
    let cy = 58;
    let used = false;
    const SPEED = 1.7;

    const iconUnderCursor = () => {
      const sr = screen.getBoundingClientRect();
      const px = sr.left + (cx / 100) * sr.width;
      const py = sr.top + (cy / 100) * sr.height;
      return iconsOf(screen).findIndex((i) => {
        const r = i.getBoundingClientRect();
        return px >= r.left - 2 && px <= r.right + 2 && py >= r.top - 2 && py <= r.bottom + 2;
      });
    };

    const render = () => {
      screens.forEach((s) => {
        s.style.setProperty("--cx", cx.toFixed(2));
        s.style.setProperty("--cy", cy.toFixed(2));
      });
      const hit = iconUnderCursor();
      screens.forEach((s) => iconsOf(s).forEach((icon, n) => icon.classList.toggle("hover", n === hit)));
    };

    const placeFinger = (x, y) => {
      finger.style.left = `${x}px`;
      finger.style.top = `${y}px`;
    };

    let toastTimer = 0;
    const click = () => {
      screens.forEach((s) => {
        const rip = $(".s-ripple", s);
        rip.classList.remove("go");
        void rip.offsetWidth;
        rip.classList.add("go");
      });
      const hit = iconUnderCursor();
      if (hit < 0) {
        status.textContent = say("msgClicked", "Clicked.");
        return;
      }
      const name = iconsOf(screen)[hit].dataset.app;
      screens.forEach((s) => {
        const icon = iconsOf(s)[hit];
        icon.classList.remove("bounce");
        void icon.offsetWidth;
        icon.classList.add("bounce");
        const t = $("[data-toast]", s);
        t.textContent = say("msgOpening", "Opening {app}…", name);
        t.classList.add("show");
      });
      status.textContent = say("msgOpened", "Opened {app}.", name);
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => screens.forEach((s) => $("[data-toast]", s).classList.remove("show")), 1700);
    };

    const markUsed = () => {
      if (used) return;
      used = true;
      pad.classList.add("used");
    };

    // Drag on the pad: relative movement, like a real trackpad.
    let down = null;
    pad.addEventListener("pointerdown", (e) => {
      markUsed();
      pad.setPointerCapture(e.pointerId);
      const r = pad.getBoundingClientRect();
      down = { x: e.clientX, y: e.clientY, t: performance.now(), dist: 0 };
      placeFinger(e.clientX - r.left, e.clientY - r.top);
      pad.classList.add("touching");
    });
    pad.addEventListener("pointermove", (e) => {
      if (!down) return;
      const r = pad.getBoundingClientRect();
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      down.dist += Math.hypot(dx, dy);
      down.x = e.clientX;
      down.y = e.clientY;
      cx = clamp(cx + (dx / r.width) * 100 * SPEED * 0.62, 0, 98);
      cy = clamp(cy + (dy / r.height) * 100 * SPEED * 0.5, 0, 96);
      placeFinger(e.clientX - r.left, e.clientY - r.top);
      render();
    });
    const end = () => {
      if (!down) return;
      if (down.dist < 8 && performance.now() - down.t < 350) click();
      down = null;
      pad.classList.remove("touching");
    };
    pad.addEventListener("pointerup", end);
    pad.addEventListener("pointercancel", end);

    pad.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 8 : 3;
      const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (moves[e.key]) {
        markUsed();
        cx = clamp(cx + moves[e.key][0], 0, 98);
        cy = clamp(cy + moves[e.key][1], 0, 96);
        render();
        e.preventDefault();
      } else if (e.key === "Enter" || e.key === " ") {
        markUsed();
        click();
        e.preventDefault();
      }
    });

    render();

    // Until someone touches it, the demo drives itself while it's on screen.
    if (!reduceMotion) {
      let visible = false;
      let running = false;
      const glide = (tx, ty, dur) => new Promise((resolve) => {
        const sx = cx;
        const sy = cy;
        const t0 = performance.now();
        const pr = () => pad.getBoundingClientRect();
        const frame = (now) => {
          if (used) return resolve();
          const k = ease(Math.min(1, (now - t0) / dur));
          cx = sx + (tx - sx) * k;
          cy = sy + (ty - sy) * k;
          const r = pr();
          placeFinger((cx / 100) * r.width, (cy / 100) * r.height);
          render();
          if (k < 1) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
      const iconCenter = (n) => {
        const sr = screen.getBoundingClientRect();
        const r = iconsOf(screen)[n].getBoundingClientRect();
        return [((r.left + r.width / 2 - sr.left) / sr.width) * 100, ((r.top + r.height / 2 - sr.top) / sr.height) * 100];
      };
      const tour = async () => {
        if (running) return;
        running = true;
        while (visible && !used) {
          pad.classList.add("touching");
          for (const n of [2, 4, 0]) {
            if (used || !visible) break;
            const [x, y] = iconCenter(n);
            await glide(x, y - 1, 1300);
            if (used || !visible) break;
            await sleep(220);
            if (!used) click();
            await sleep(1500);
          }
          if (used || !visible) break;
          await glide(62, 48, 1300);
          pad.classList.remove("touching");
          await sleep(1400);
        }
        if (!used) pad.classList.remove("touching");
        running = false;
      };
      watch(pad, (v) => {
        visible = v;
        if (v) tour();
      }, { threshold: 0.5 });
    }
  }

  // ---------------------------------------------------------------- Story: sticky screenshots follow the steps
  const steps = $$(".step");
  const shots = $$(".phone-story .shot");
  const dots = $$(".story-dots i");
  if (steps.length && shots.length) {
    const activate = (n) => {
      steps.forEach((s, i) => s.classList.toggle("is-on", i === n));
      shots.forEach((s, i) => s.classList.toggle("is-on", i === n));
      dots.forEach((d, i) => d.classList.toggle("is-on", i === n));
    };
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && activate(Number(e.target.dataset.step))),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    steps.forEach((s) => io.observe(s));
    activate(0);
  }

  // ---------------------------------------------------------------- Code mode tile
  const typed = $("[data-typed]");
  const approve = $("[data-approve]");
  if (typed && approve) {
    const target = $(".term u");
    const prompts = [
      ["src/session.swift", "Edited src/session.swift (+12 −3)"],
      ["Tests/LoopbackTests.swift", "128 tests passed"],
      ["docs/protocol.md", "Updated docs/protocol.md"],
    ];
    if (reduceMotion) {
      typed.textContent = prompts[0][1];
    } else {
      let visible = false;
      let running = false;
      const run = async () => {
        if (running) return;
        running = true;
        let n = 0;
        while (visible) {
          const [file, result] = prompts[n++ % prompts.length];
          target.textContent = file;
          typed.textContent = "";
          await sleep(1100);
          approve.classList.add("press");
          await sleep(260);
          approve.classList.remove("press");
          for (const ch of result) {
            typed.textContent += ch;
            await sleep(28);
          }
          await sleep(2200);
        }
        running = false;
      };
      watch(approve.closest(".tile"), (v) => {
        visible = v;
        if (v) run();
      });
    }
  }

  // ---------------------------------------------------------------- Count up
  $$("[data-count]").forEach((el) => {
    const to = Number(el.dataset.count);
    if (reduceMotion) return;
    let done = false;
    watch(el, (v) => {
      if (!v || done) return;
      done = true;
      const t0 = performance.now();
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / 1200);
        el.textContent = String(Math.round(to * ease(k)));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.6 });
  });
})();
