"use strict";

const navLinks = [...document.querySelectorAll(".site-nav a")];
const sections = navLinks.map((link) => document.querySelector(link.hash));
let navFrame = 0;

// The paths use a 1200 × 660 drawing area. Only the stones are painted.
const canvas = document.querySelector(".crystals");
const touchScreen = navigator.maxTouchPoints > 0;
const context = canvas.getContext("2d");
const sheet = new Image();
const stones = [];
const active = new Set();
const pointers = new Map();
const silver = document.createElement("canvas");
const width = 1200;
let height = 660;
const fadeDelay = 3100;
const fadeDuration = 1600;
const revealDuration = 125;
const tile = 112;
let frame = 0;
let scale = 1;
let wakeTimer = 0;

// A repeatable sequence keeps the individual cuts and sizes stable on reload.
let seed = 27;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

function addStone(x, y, diameter, cut = Math.floor(random() * 12)) {
  // Fit a smaller crystal at tight joins instead of stacking two full stones.
  let available = diameter;
  for (const stone of stones) {
    const distance = Math.hypot(x - stone.x, y - stone.y);
    available = Math.min(available, 2.15 * distance - stone.diameter);
  }
  if (available < diameter * .53) return;
  diameter = available;

  stones.push({
    x, y, diameter, cut,
    color: 1 + Math.floor(random() * 6),
    intensity: 0,
    start: 0,
    revealed: 0,
    touched: 0,
  });
}

function strand(pathData, spacing, angle = 0, centerX = 600, centerY = 330) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", pathData);
  const length = path.getTotalLength();
  const count = Math.round(length / spacing);
  const radians = angle * Math.PI / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  for (let i = 0; i <= count; i++) {
    const point = path.getPointAtLength(i * length / count);
    const x = point.x - centerX;
    const y = point.y - centerY;
    const diameter = spacing * (.86 + .22 * random());
    addStone(centerX + x * cos - y * sin, centerY + x * sin + y * cos, diameter);
  }
}

function compose() {
  // Capital M, with finer entrance and connecting strokes.
  strand("M155 291 C76 324 121 168 263 130 C387 107 257 275 217 441", 16, -9);
  strand("M217 441 C367 235 498 35 456 183", 15, -9);
  strand("M456 183 C435 255 395 299 365 431", 21, -9);
  strand("M365 431 C506 241 644 22 610 170", 15, -9);
  strand("M610 170 C596 244 449 511 561 414 L585 378", 21, -9);

  // Lowercase a, looped p, l and e.
  strand("M684 303 C668 260 596 321 580 382 C560 461 620 460 682 324", 19, -9);
  strand("M697 282 C643 427 656 491 757 318 L792 286", 16, -9);
  strand("M792 286 C759 390 688 558 626 566 C560 570 685 474 735 420", 17, -9);
  strand("M764 363 C826 238 892 279 854 362 C831 415 781 445 744 402", 18, -9);
  strand("M804 420 C922 391 1042 102 977 143 C928 173 838 481 937 412 Q957 397 978 375", 17, -9);
  strand("M978 375 C1077 376 1091 264 1028 298 C969 330 937 451 1031 420 Q1084 402 1135 322", 19, -9);

  // The charms spread into the extra space above and below the word on phones.
  const heartStart = stones.length;
  strand("M132 83 C86 13 19 86 82 138 L132 178 L185 135 C247 71 162 18 132 83 Z", 13.8, -17, 132, 112);
  const starStart = stones.length;
  const star = [[765, 32], [785, 82], [839, 85], [797, 120], [811, 174],
    [765, 144], [719, 174], [733, 120], [691, 85], [745, 82]];
  for (let i = 0; i < star.length; i++) {
    const next = star[(i + 1) % star.length];
    strand(`M${star[i]} L${next}`, 13.5, 12, 765, 103);
  }
  const smileStart = stones.length;
  strand("M872 509 A70 70 0 1 1 1012 509 A70 70 0 1 1 872 509", 13);
  strand("M901 525 Q941 569 983 525", 11.5, 14, 942, 509);
  addStone(926, 484, 21);
  addStone(966, 494, 21);

  const accentsStart = stones.length;
  addStone(418, 112, 43, 12);
  addStone(1098, 135, 44, 13);
  addStone(458, 558, 38, 13);
  addStone(1137, 396, 39, 12);
  for (const [x, y, diameter] of [
    [69, 365, 20], [347, 90, 21], [584, 54, 14], [1139, 182, 16],
    [1103, 444, 13], [773, 569, 18], [365, 543, 19], [513, 523, 14],
  ]) addStone(x, y, diameter);

  for (const [x, y] of [[88, 70], [223, 201], [411, 341], [571, 175],
    [813, 386], [943, 97], [968, 494], [1040, 224], [365, 543]]) {
    const distance = stone => Math.hypot(x - stone.x, y - stone.y);
    const closest = stones.reduce((a, b) => distance(a) < distance(b) ? a : b);
    closest.highlight = true;
  }

  const portraitGroups = [
    [heartStart, starStart, 132, 112, 52, -95],
    [starStart, smileStart, 765, 103, 6, -78],
    [smileStart, accentsStart, 942, 509, -16, 104],
  ];
  for (const [start, end, cx, cy, dx, dy] of portraitGroups) {
    for (const stone of stones.slice(start, end)) {
      stone.portraitX = cx + (stone.x - cx) * 1.32 + dx;
      stone.portraitY = cy + (stone.y - cy) * 1.32 + dy;
    }
  }
  for (const stone of stones) {
    stone.originalX = stone.x;
    stone.originalY = stone.y;
    stone.originalSize = stone.diameter;
  }
}

// A few highlights reflect the same studio light in every color.
function glint(target, stone) {
  target.save();
  target.translate(stone.x - stone.diameter * .21, stone.y - stone.diameter * .25);
  target.rotate(-.24);
  const radius = stone.diameter * 1.2;
  const light = target.createRadialGradient(0, 0, 0, 0, 0, radius);
  light.addColorStop(0, "#fff");
  light.addColorStop(.28, "#ffffffbb");
  light.addColorStop(1, "#ffffff00");
  target.fillStyle = light;
  for (let i = 0; i < 4; i++) {
    target.beginPath();
    target.moveTo(-2, 0);
    target.lineTo(0, radius);
    target.lineTo(2, 0);
    target.fill();
    target.rotate(Math.PI / 2);
  }
  target.restore();
}

function drawGem(target, stone, row) {
  const side = stone.diameter * 1.32;
  target.drawImage(sheet, stone.cut * tile, row * tile, tile, tile,
    stone.x - side / 2, stone.y - side / 2, side, side);
  if (stone.highlight) glint(target, stone);
}

function resizeArt() {
  if (!sheet.naturalWidth) return;
  const bounds = canvas.getBoundingClientRect();
  const portrait = bounds.height > bounds.width * .7;
  height = portrait ? 960 : 660;
  for (const stone of stones) {
    const charm = portrait && stone.portraitX !== undefined;
    stone.x = charm ? stone.portraitX : stone.originalX;
    stone.y = (charm ? stone.portraitY : stone.originalY) + (height - 660) / 2;
    stone.diameter = stone.originalSize * (charm ? 1.32 : 1);
  }

  const resolution = Math.min((touchScreen ? 1600 : 2400) / bounds.width, 2, window.devicePixelRatio || 1);
  canvas.width = silver.width = Math.round(bounds.width * resolution);
  canvas.height = silver.height = Math.round(bounds.height * resolution);
  scale = bounds.width / width;
  const base = silver.getContext("2d");
  base.scale(canvas.width / width, canvas.height / height);
  base.imageSmoothingQuality = "high";
  for (const stone of stones) drawGem(base, stone, 0);
  pointers.clear();
  repaint();
}

function repaint() {
  clearTimeout(wakeTimer);
  if (!frame) frame = requestAnimationFrame(paint);
}

function paint(now) {
  frame = 0;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(silver, 0, 0);
  context.save();
  context.scale(canvas.width / width, canvas.height / height);
  context.imageSmoothingQuality = "high";
  let wait = Infinity;
  for (const stone of active) {
    const age = now - stone.touched;
    if (age >= fadeDelay + fadeDuration) {
      stone.intensity = 0;
      active.delete(stone);
      continue;
    }
    const fade = Math.max(0, (age - fadeDelay) / fadeDuration);
    const rise = Math.min(1, Math.max(0, (now - stone.revealed) / revealDuration));
    wait = Math.min(wait, rise < 1 ? 0 : fadeDelay - age);
    stone.intensity = (stone.start + (1 - stone.start) * rise) * (1 - fade * fade * (3 - 2 * fade));
    context.globalAlpha = stone.intensity;
    drawGem(context, stone, stone.color);
  }
  context.restore();
  // During the hold, the frame is static until the earliest stone begins fading.
  if (wait <= 0) repaint();
  else if (active.size) wakeTimer = setTimeout(repaint, wait);
}

// Distance to a segment also catches stones between consecutive pointer events.
function trace(event) {
  if (!scale || !stones.length) return;
  const bounds = canvas.getBoundingClientRect();
  const point = {
    x: (event.clientX - bounds.left) / scale,
    y: (event.clientY - bounds.top) * height / bounds.height,
  };
  const previous = pointers.get(event.pointerId) || point;
  pointers.set(event.pointerId, point);
  const dx = point.x - previous.x;
  const dy = point.y - previous.y;
  const lengthSquared = dx * dx + dy * dy;
  const brush = (event.pointerType === "touch" ? 11 : 6) / scale;
  const now = performance.now();
  for (const stone of stones) {
    const x = stone.x - previous.x;
    const y = stone.y - previous.y;
    const t = lengthSquared ? Math.max(0, Math.min(1, (x * dx + y * dy) / lengthSquared)) : 0;
    const radius = stone.diameter / 2 + brush;
    if ((x - dx * t) ** 2 + (y - dy * t) ** 2 > radius ** 2) continue;
    if (!active.has(stone) || now - stone.touched >= fadeDelay) {
      stone.start = stone.intensity;
      stone.revealed = now;
    }
    stone.touched = now;
    active.add(stone);
  }
  if (active.size) repaint();
}

canvas.addEventListener("pointerdown", event => {
  pointers.delete(event.pointerId);
  trace(event);
});
canvas.addEventListener("pointermove", trace);
for (const type of ["pointerup", "pointercancel", "pointerleave"]) {
  canvas.addEventListener(type, event => pointers.delete(event.pointerId));
}

sheet.onload = () => {
  compose();
  new ResizeObserver(resizeArt).observe(canvas);
};
sheet.src = "./assets/crystals.webp";
if ("IntersectionObserver" in window) {
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) repaint();
    else {
      cancelAnimationFrame(frame);
      frame = 0;
      clearTimeout(wakeTimer);
      pointers.clear();
    }
  }).observe(canvas);
}

const reel = document.querySelector(".reel-video");
const tracedHeadings = [...document.querySelectorAll("#showreel-title, #more-works-title")].map(heading => {
  const strokes = [...heading.querySelectorAll(".handwriting")].map(path => ({
    path,
    length: path.getTotalLength()
  }));
  const total = strokes.reduce((sum, stroke) => sum + stroke.length, 0);
  return { heading, strokes, total };
});
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

for (const divider of document.querySelectorAll(".gem-divider")) {
  if (!("IntersectionObserver" in window)) break;
  divider.classList.add("waiting");
  const arrival = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      const stones = [...divider.children].filter(stone => stone.getClientRects().length);
      stones.forEach((stone, index) => {
        stone.style.setProperty("--delay", index * 65 + "ms");
      });
      divider.classList.replace("waiting", "arriving");
    } else if (entry.boundingClientRect.top > 0) {
      // Replay only when approaching from above, never while scrolling back up.
      divider.classList.replace("arriving", "waiting");
    }
  }, { rootMargin: "0px 0px -60px" });
  arrival.observe(divider);
}

const buttonWaves = document.querySelectorAll(".button-wave");
for (const wave of buttonWaves) wave.classList.add("pop-pending");

function animateButtonWaves() {
  const nearTop = window.scrollY < 120;
  for (const wave of buttonWaves) {
    if (nearTop) {
      wave.classList.replace("has-popped", "pop-pending");
      continue;
    }
    if (!wave.classList.contains("pop-pending")) continue;

    const bounds = wave.getBoundingClientRect();
    if (bounds.top >= window.innerHeight * .92 || bounds.bottom <= 0) continue;

    // Shuffle the delays while leaving the button layout in place.
    const buttons = [...wave.querySelectorAll("img")];
    for (let i = buttons.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [buttons[i], buttons[j]] = [buttons[j], buttons[i]];
    }
    buttons.forEach((button, i) => {
      button.style.setProperty("--pop-delay", `${i * 28}ms`);
    });
    wave.classList.replace("pop-pending", "has-popped");
  }
}

function updateVideo() {
  reel.hidden = Boolean(reel.error) || (!reel.poster && reel.readyState < HTMLMediaElement.HAVE_METADATA);
}

reel.addEventListener("loadedmetadata", updateVideo);
reel.addEventListener("error", updateVideo);
updateVideo();

function traceHeading({ heading, strokes, total }) {
  // Normalize the path to one unit and draw it as the heading enters the viewport.
  const top = heading.getBoundingClientRect().top;
  const progress = (window.innerHeight * .94 - top) / (window.innerHeight * .52);
  const drawn = reducedMotion.matches ? 1 : Math.max(0, Math.min(1, progress));
  if (strokes[0]?.progress === drawn) return;
  if (strokes.length) strokes[0].progress = drawn;
  // Each stroke starts once the previous one has finished drawing.
  let remaining = drawn * total;
  for (const { path, length } of strokes) {
    const visible = Math.max(0, Math.min(1, remaining / length));
    path.style.strokeDashoffset = 1 - visible;
    path.style.visibility = visible === 0 ? "hidden" : "visible";
    remaining -= length;
  }
}

const works = document.querySelector("#works");
const notebook = works.querySelector(".notebook");
const paper = works.querySelector(".notebook-page");
const track = works.querySelector(".project-track");
const desktop = matchMedia("(min-width: 1025px) and (min-height: 561px)");
// iPadOS can report a desktop Mac browser, including when a trackpad is attached.
const mobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (touchScreen && (/Mac/i.test(navigator.platform) || matchMedia("(pointer: coarse)").matches));
const canAnimateDesktop = () => desktop.matches && !mobileDevice && !reducedMotion.matches;
let travel = 0;

if (canAnimateDesktop()) notebook.classList.add("entrance-pending");

const faces = ["(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧", "(｡•̀ᴗ-)✧", "(っ˘ω˘ς)", "(☆▽☆)", "(◕‿◕)", "(♥‿♥)", "(≧◡≦)", "(✿◠‿◠)"];
const symbols = ["★", "♬", "✦", "♡", "♪", "✿", "*･ﾟ", "+.*", "☆", "✧", "♥"];

function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function addMarquee(cover) {
  const rows = document.createElement("div");
  rows.className = "symbols";
  for (let i = 0; i < 4; i++) {
    const row = document.createElement("span");
    const motif = [pick(faces), pick(symbols), pick(symbols), pick(faces), pick(symbols)];
    // Two identical halves make the animated loop seamless in either direction.
    row.textContent = (motif.join("   ") + "   ").repeat(2);
    row.style.animationDelay = -Math.random() * 24 + "s";
    rows.append(row);
  }
  cover.prepend(rows);
}

function previewTime(video, fraction) {
  const seconds = Number(video.dataset.previewSeconds);
  if (!Number.isFinite(video.duration)) return 0;
  return seconds >= 0 && seconds < video.duration ? seconds : video.duration * fraction;
}

// Only fetch poster images near the viewport, without opening MP4 streams.
const posterLoader = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    target.poster = target.dataset.poster;
    posterLoader.unobserve(target);
  }
}, {rootMargin: "650px"}) : null;
for (const video of document.querySelectorAll("video[data-poster]")) {
  if (posterLoader) posterLoader.observe(video);
  else video.poster = video.dataset.poster;
}

function attachPreview(card, fraction) {
  const video = card.querySelector("video");
  video.muted = true;
  let hovering = false;
  let focused = false;
  function sync() {
    const active = (hovering || focused) && !viewer.open && !document.hidden && !reducedMotion.matches;
    if (active && !video.hasAttribute("src")) {
      video.preload = "metadata";
      video.src = video.dataset.src;
      video.load();
    } else if (!active && video.hasAttribute("src")) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
  }
  video.addEventListener("loadedmetadata", () => {
    if (!video.hasAttribute("src")) return;
    video.currentTime = previewTime(video, fraction);
    video.play().catch(() => {});
  });
  card.addEventListener("pointerenter", event => {
    hovering = event.pointerType !== "touch";
    sync();
  });
  for (const type of ["pointerleave", "pointercancel"]) {
    card.addEventListener(type, () => { hovering = false; sync(); });
  }
  card.addEventListener("focus", () => { focused = card.matches(":focus-visible"); sync(); });
  card.addEventListener("blur", () => { focused = false; sync(); });
  document.addEventListener("visibilitychange", sync);
  return sync;
}
const viewer = document.querySelector(".work-viewer");
const viewerVideo = viewer.querySelector("video");
const viewerCover = viewer.querySelector(".viewer-cover");
const closeViewer = viewer.querySelector(".viewer-close");
const projectCards = [...document.querySelectorAll(".work-preview")];
const directions = viewer.querySelectorAll("[data-step]");
let currentProject = 0;
viewerVideo.addEventListener("play", () => { viewerCover.hidden = true; });

function showProject(index) {
  currentProject = index;
  const card = projectCards[index];
  const title = card.querySelector(".work-title").textContent;
  const software = viewer.querySelector(".viewer-header p");
  viewer.querySelector("#viewer-title").textContent = title;
  viewer.querySelector(".viewer-header time").textContent = card.querySelector("time").textContent;
  software.hidden = !card.dataset.software;
  software.textContent = "Software: " + card.dataset.software;
  viewer.querySelector(".viewer-description").textContent = card.querySelector(".work-description").textContent;

  for (const button of directions) {
    const neighbor = projectCards[index + Number(button.dataset.step)];
    button.hidden = !neighbor;
    if (!neighbor) continue;
    button.querySelector("strong").textContent = neighbor.querySelector(".work-title").textContent;
    button.querySelector("time").textContent = neighbor.querySelector("time").textContent;
    button.querySelector("img").src = neighbor.querySelector("video").dataset.poster;
  }

  for (const film of films) film.pause();
  viewerVideo.setAttribute("aria-label", title);
  const preview = card.querySelector("video");
  viewerCover.hidden = false;
  viewerCover.src = preview.dataset.poster;
  viewerVideo.src = preview.dataset.src;
  if (!viewer.open) {
    viewer.classList.toggle("reveal", canAnimateDesktop());
    viewer.showModal();
  }
  viewer.querySelector(".viewer-page").scrollTop = 0;
  closeViewer.focus({ preventScroll: true });
}

for (const button of directions) {
  button.addEventListener("click", () => showProject(currentProject + Number(button.dataset.step)));
}
closeViewer.addEventListener("click", () => viewer.close());
viewer.addEventListener("close", () => {
  viewerVideo.pause();
  viewerVideo.removeAttribute("src");
  viewerVideo.load();
});

for (const cover of track.querySelectorAll(".cover")) {
  if (!touchScreen && !reducedMotion.matches) addMarquee(cover);
  attachPreview(cover, .25);
}
for (const [index, card] of projectCards.entries()) {
  const sync = attachPreview(card, .5);
  card.addEventListener("click", () => { showProject(index); sync(); });
}

function layoutWorks() {
  const pinned = canAnimateDesktop();
  works.classList.toggle("static-grid", !pinned);
  // Each vertical pixel advances the row by one pixel, including the end gutter.
  travel = pinned ? Math.max(0, track.offsetWidth - paper.clientWidth) : 0;
  works.style.setProperty("--travel", travel + "px");
  if (travel) paper.scrollLeft = 0;
  works.classList.toggle("is-pinned", travel > 0);
  if (!travel) track.style.removeProperty("transform");
  handleViewportChange();
}

function moveTrack() {
  const top = works.getBoundingClientRect().top;
  if (top <= Math.min(140, window.innerHeight * .2)) {
    notebook.classList.remove("entrance-pending");
  }
  if (!travel) return;
  const offset = Math.max(0, Math.min(travel, -top));
  track.style.transform = `translate3d(${-offset}px, 0, 0)`;
}

// Tabbing to an offscreen project should advance the same vertical scroll position.
track.addEventListener("focusin", event => {
  if (!travel || !event.target.matches(":focus-visible")) return;
  const card = event.target.getBoundingClientRect();
  const center = card.left - track.getBoundingClientRect().left + (card.width - paper.clientWidth) / 2;
  const top = window.scrollY + works.getBoundingClientRect().top;
  window.scrollTo({ top: top + Math.max(0, Math.min(travel, center)), behavior: "instant" });
});

let lastActiveIndex = -1;
function updateNavigation() {
  navFrame = 0;
  tracedHeadings.forEach(traceHeading);
  animateButtonWaves();
  moveTrack();
  const atBottom = window.scrollY > 1 &&
    Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 2;
  let activeIndex = 0;

  for (let index = 1; index < sections.length; index += 1) {
    if (sections[index].getBoundingClientRect().top <= 105) activeIndex = index;
  }

  if (atBottom) activeIndex = sections.length - 1;
  if (lastActiveIndex === activeIndex) return;
  lastActiveIndex = activeIndex;

  navLinks.forEach((link, index) => {
    if (index === activeIndex) {
      link.setAttribute("aria-current", "location");
    } else {
      link.removeAttribute("aria-current");
    }
  });
}

function handleViewportChange() {
  if (!navFrame) navFrame = requestAnimationFrame(updateNavigation);
}

window.addEventListener("scroll", handleViewportChange, { passive: true });
window.addEventListener("resize", layoutWorks);
window.addEventListener("hashchange", handleViewportChange);
desktop.addEventListener("change", layoutWorks);
reducedMotion.addEventListener("change", layoutWorks);

const worksResize = new ResizeObserver(layoutWorks);
worksResize.observe(paper);
worksResize.observe(track);
layoutWorks();

// Inline players share the same controls and pointer artwork.
const playerIcons = {
  Play: "M6 5 Q6 2 9 4 L20 10 Q23 12 20 14 L9 20 Q6 22 6 19Z",
  Pause: "M5 4H10V20H5Z M14 4H19V20H14Z",
  Mute: "M2 9H6L12 4V20L6 15H2Z M15 8Q19 12 15 16L14 14Q16 12 14 10Z M18 4Q26 12 18 20L17 18Q23 12 17 6Z",
  Unmute: "M2 9H6L12 4V20L6 15H2Z M14 10L16 8L18 10L20 8L22 10L20 12L22 14L20 16L18 14L16 16L14 14L16 12Z",
  Fullscreen: "M3 3H10V5H5V10H3Z M14 3H21V10H19V5H14Z M3 14H5V19H10V21H3Z M19 14H21V21H14V19H19Z",
  "Exit fullscreen": "M3 8H8V3H10V10H3Z M14 3H16V8H21V10H14Z M3 14H10V21H8V16H3Z M14 14H21V16H16V21H14Z"
};
function playerIcon(name, size = 20) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor"><path d="${playerIcons[name]}"/></svg>`;
}
function clock(seconds) {
  return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
}
const films = document.querySelectorAll(".film video");
for (const video of films) {
  const box = video.parentElement;
  const marker = document.createElement("div");
  marker.className = "play-marker";
  const bar = document.createElement("div");
  bar.className = "transport";
  bar.innerHTML = `<button type="button"></button><span>0:00</span>
    <input type="range" min="0" value="0" step="0.1" aria-label="Seek">
    <span>0:00</span><button type="button"></button><button type="button"></button>`;
  const [toggle, elapsed, seek, total, sound, expand] = bar.children;
  function label(button, name) {
    button.setAttribute("aria-label", name);
    button.innerHTML = playerIcon(name);
  }
  let timer;
  function wake() {
    clearTimeout(timer);
    box.classList.remove("quiet");
    if (!video.paused) timer = setTimeout(() => box.classList.add("quiet"), 2200);
  }
  function updateControls() {
    const action = video.paused ? "Play" : "Pause";
    label(toggle, action);
    marker.innerHTML = playerIcon(action, 48);
    label(sound, video.muted ? "Unmute" : "Mute");
    label(expand, document.fullscreenElement === box ? "Exit fullscreen" : "Fullscreen");
    wake();
  }
  function updateDuration() {
    seek.disabled = !Number.isFinite(video.duration);
    seek.max = seek.disabled ? 0 : video.duration;
    total.textContent = seek.disabled ? "–:––" : clock(+seek.max);
  }
  function playPause() {
    if (video.paused) video.play().catch(updateControls);
    else video.pause();
  }
  video.addEventListener("play", () => {
    for (const other of films) if (other !== video) other.pause();
    updateControls();
  });
  video.addEventListener("pause", updateControls);
  video.addEventListener("volumechange", updateControls);
  video.addEventListener("durationchange", updateDuration);
  video.addEventListener("emptied", () => {
    elapsed.textContent = "0:00";
    seek.value = 0;
    seek.setAttribute("aria-valuetext", "0:00");
    updateDuration();
    updateControls();
  });
  video.addEventListener("timeupdate", () => {
    elapsed.textContent = clock(video.currentTime);
    seek.value = video.currentTime;
    seek.setAttribute("aria-valuetext", elapsed.textContent);
  });
  seek.oninput = () => { video.currentTime = +seek.value; };
  toggle.onclick = video.onclick = playPause;
  sound.onclick = () => { video.muted = !video.muted; };
  if (!document.fullscreenEnabled && !video.webkitEnterFullscreen) expand.style.display = "none";
  expand.onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.fullscreenEnabled) box.requestFullscreen();
    else video.webkitEnterFullscreen();
  };
  document.addEventListener("fullscreenchange", updateControls);
  box.addEventListener("pointermove", wake);
  box.addEventListener("pointerdown", wake);
  video.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    const rect = box.getBoundingClientRect();
    marker.style.transform = `translate(${event.clientX - rect.left}px,${event.clientY - rect.top}px) translate(-50%, -50%)`;
    box.classList.add("tracking");
  });
  video.addEventListener("pointerleave", () => box.classList.remove("tracking"));
  updateControls();
  updateDuration();
  box.append(marker, bar);
  video.controls = false;
}

const garden = document.querySelector(".garden-card");
const checks = [...garden.querySelectorAll("input")];
const stages = garden.querySelectorAll("img");
let gardenAudio;
function chime(stage) {
  if (!window.AudioContext) return;
  gardenAudio ??= new AudioContext();
  const audio = gardenAudio;
  if (audio.state === "suspended") audio.resume();
  const notes = [[523], [659], [784, 988, 1047]];
  notes[stage-1].forEach((pitch, index) => {
    const start = audio.currentTime + index * .095;
    const tone = audio.createOscillator();
    const envelope = audio.createGain();
    tone.frequency.setValueAtTime(pitch * .76, start);
    tone.frequency.exponentialRampToValueAtTime(pitch, start + .035);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(.075, start + .015);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + .5);
    tone.connect(envelope).connect(audio.destination);
    tone.start(start);
    tone.stop(start + .52);
  });
}
function updateGarden(event) {
  const stage = checks.filter(box => box.checked).length;
  garden.dataset.stage = stage;
  garden.querySelector('[role="status"]').textContent = ["", "A seedling appears.", "A flower bud forms.", "Yay! The flower is in bloom."][stage];
  stages.forEach((img, index) => img.classList.toggle("grown", index < stage));
  if (event?.target.checked) chime(stage);
}
garden.addEventListener("change", updateGarden);
updateGarden();

// A tap launches one piece and sends a smaller impulse through the pile.
const pile = document.querySelector(".contact-links");
const pieces = [...pile.children].map(node => ({
  node, lift: 0, velocity: 0, twist: 0, spin: 0
}));
let bounceFrame = 0;
let lastBounce = 0;

function settlePile(now) {
  const dt = Math.min(.032, (now - lastBounce) / 1000);
  lastBounce = now;
  let moving = false;
  for (const part of pieces) {
    if (reducedMotion.matches) {
      part.velocity = part.lift = part.twist = part.spin = 0;
    }
    if (part.lift || part.velocity) {
      part.velocity -= 1150 * dt;
      part.lift += part.velocity * dt;
      if (part.lift <= 0) {
        part.lift = 0;
        part.velocity = part.velocity < -65 ? -part.velocity * .38 : 0;
      }
    }
    part.spin += (-154 * part.twist - 14 * part.spin) * dt;
    part.twist += part.spin * dt;
    if (Math.abs(part.twist) + Math.abs(part.spin) < .15) part.twist = part.spin = 0;
    const active = part.lift || part.velocity || part.spin || part.twist;
    part.node.style.translate = active ? "0 -" + part.lift + "px" : "";
    part.node.style.rotate = active ? (part.angle + part.twist) + "deg" : "";
    if (active) moving = true;
  }
  bounceFrame = moving ? requestAnimationFrame(settlePile) : 0;
}

pile.addEventListener("click", event => {
  const hit = event.target.closest("button, a");
  if (!hit || reducedMotion.matches) return;
  const width = pile.clientWidth;
  const center = node => node.offsetLeft + node.offsetWidth / 2;
  const origin = center(hit);
  for (const part of pieces) {
    const distance = (center(part.node) - origin) / width;
    if (!part.node.style.rotate) part.angle = parseFloat(getComputedStyle(part.node).rotate) || 0;
    const direct = part.node === hit;
    const force = direct ? 1 : Math.max(0, .72 - Math.abs(distance) * 1.6);
    const speed = Math.min(400, Math.sqrt(width * 180));
    const impulse = speed * force * (part.node.matches("a") ? .55 : 1);
    if (impulse) part.velocity = Math.sqrt(Math.max(0, impulse ** 2 - 2300 * part.lift));
    part.spin = (distance < 0 ? -1 : 1) * force * (part.node.matches("a") ? 140 : 600);
  }
  if (!bounceFrame) {
    lastBounce = performance.now();
    bounceFrame = requestAnimationFrame(settlePile);
  }
});

