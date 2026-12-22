/* app.js
   Connects the page to the 3D keyboard and the sounds. */
{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = ms => new Promise(done => setTimeout(done, ms));

  // The whole state of the page.
  const state = { colour: "kokum", switch: "dha", hindiPrint: true, script: "en", word: "", mine: false, bag: [] };
  let has3D = false;

  /* ---------- 1. colour ---------- */
  function setColour(id) {
    state.colour = id;
    const c = COLOURS[id];
    for (const name of ["ground", "deep", "word", "ink"]) root.style.setProperty("--" + name, c[name]);
    root.style.colorScheme = id === "haldi" ? "light" : "dark";
    Backdrop.setTint(c.ink);
    if (has3D) Keyboard.setColour(id);
    $("#colour-name").textContent = c.name; $("#colour-note").textContent = c.note;
    $$("[data-colour]").forEach(b => b.setAttribute("aria-pressed", b.dataset.colour === id));
    const radio = $(`#colour-${id}`); if (radio) radio.checked = true;
    showTotal();
  }
  const capStyle = c => `--top:${c.caps[0][0]};--side:${c.caps[1][0]}`;
  $("#swatches").innerHTML = Object.entries(COLOURS).map(([id, c]) => `<button type="button" data-colour="${id}" style="${capStyle(c)}" aria-label="${c.name}"></button>`).join("");
  $("#swatches").addEventListener("click", e => { const b = e.target.closest("[data-colour]"); if (b) { Sound.hit(state.switch); setColour(b.dataset.colour); } });

  /* ---------- 2. the giant word ---------- */
  const wordBox = $("#word"), wordText = $("#word span");
  function showWord() {
    wordText.textContent = state.word || "\u200b";
    // Measure at 100px, then scale to fill the space.
    wordText.style.fontSize = "100px";
    const wide = wordText.offsetWidth || 1, room = wordBox.clientWidth * .95, tall = wordBox.clientHeight;
    const hindi = /[\u0900-\u097f]/.test(state.word);
    wordText.style.fontSize = Math.min(100 * room / wide, tall * (hindi ? .84 : 1.24)) + "px";
  }
  function addToWord(ch) {
    if (!state.mine) { state.word = ""; state.mine = true; }       // your first key clears our word
    if (ch === "back") state.word = [...state.word].slice(0, -1).join("");
    else if (ch === "clear") state.word = "";
    else state.word = [...(state.word + ch)].slice(-14).join("").replace(/^ +/, "");
    showWord();
  }
  addEventListener("resize", showWord);

  /* ---------- 3. keys: from your keyboard, the mouse or a finger ---------- */
  const inView = sel => { const b = $(sel).getBoundingClientRect(); return b.top < innerHeight * .55 && b.bottom > innerHeight * .45; };

  function keyDown(code, { shift = false, silent = false } = {}) {
    const k = has3D ? Keyboard.press(code) : null;
    if (k) { const p = Keyboard.keyPoint(code); Backdrop.ripple(p.x, p.y, code === "Space" || code === "Enter" ? 1.25 : 1); }
    if (!silent) Sound.hit(state.switch, { size: k ? k.w : 1 });
    return k;
  }
  function keyUp(code, silent) { const k = has3D ? Keyboard.release(code) : null; if (k && !silent) Sound.hit(state.switch, { size: k.w, up: true }); }

  function typed(code, shift) {
    if (inView("#test")) return test.type(code);
    if (!inView("#hero")) return;
    if (code === "Backspace") return addToWord("back");
    if (code === "Enter" || code === "Escape") return addToWord("clear");
    const ch = charFor(code, state.script === "hi", shift);
    if (ch) addToWord(ch);
  }

  const busy = e => $("#bag").open || e.target.closest?.("input:not([type=radio]), textarea, select");
  addEventListener("keydown", e => {
    if (busy(e) || e.isComposing) return;
    const onControl = e.target.closest?.("button, a, input") && (e.code === "Space" || e.code === "Enter" || /^Arrow/.test(e.code));
    if (onControl) return;                                        // leave the page's own controls alone
    // stop the page from scrolling or searching while you type
    if (["Space", "Quote", "Slash", "Backspace"].includes(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey && (inView("#hero") || inView("#test"))) e.preventDefault();
    if (e.repeat) { if (e.code === "Backspace") typed(e.code); return; }
    keyDown(e.code);
    if (!e.ctrlKey && !e.metaKey && !e.altKey) typed(e.code, e.shiftKey);
  });
  addEventListener("keyup", e => keyUp(e.code));
  addEventListener("blur", () => has3D && Keyboard.releaseAll());

  // Press the 3D keys directly.
  let held = null;
  const overPage = e => !e.target.closest("button, a, input, label, .box, dialog, footer, header");
  addEventListener("pointerdown", e => {
    if (!has3D || e.button || !overPage(e) || e.target.closest(".parts")) return;
    const code = Keyboard.keyAt(e.clientX, e.clientY);
    if (!code) return;
    e.preventDefault();
    if (code === "knob") { const ids = Object.keys(COLOURS); Keyboard.turnKnob(Math.PI / 2); Sound.hit(state.switch); return setColour(ids[(ids.indexOf(state.colour) + 1) % ids.length]); }
    held = code; keyDown(code); typed(code, false);
  });
  for (const type of ["pointerup", "pointercancel"]) addEventListener(type, () => { if (held) { keyUp(held); held = null; } });
  let lastLook = 0;
  addEventListener("pointermove", e => {
    if (!has3D || e.pointerType === "touch") return;
    Keyboard.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
    if (performance.now() - lastLook < 60) return; lastLook = performance.now();
    document.body.style.cursor = overPage(e) && !e.target.closest(".parts") && Keyboard.keyAt(e.clientX, e.clientY) ? "pointer" : "";
  });
  // After a mouse click, give the keyboard back to typing.
  addEventListener("click", e => { if (e.detail && !$("#bag").open) e.target.closest("button")?.blur(); });

  /* ---------- 4. type a phrase by itself ---------- */
  let playing = 0;
  async function autoType(text, { gap = 170, silent = false } = {}) {
    const me = ++playing;
    state.word = ""; state.mine = false; let out = "";
    for (const ch of text) {
      const k = codeFor(ch); if (!k) continue;
      if (me !== playing || state.mine) return;
      keyDown(k.code, { silent }); out += ch; state.word = out; showWord();
      await wait(gap * .5); keyUp(k.code, silent); await wait(gap * .5);
    }
  }
  $("#phrase").addEventListener("click", () => autoType(state.script === "hi" ? "नमस्ते" : "HELLO"));
  $$("[data-script]").forEach(b => b.addEventListener("click", () => {
    state.script = b.dataset.script;
    $$("[data-script]").forEach(x => x.setAttribute("aria-pressed", x === b));
    $("#phrase").textContent = state.script === "hi" ? "Type namaste for me" : "Type hello for me";
    autoType(state.script === "hi" ? "ताल" : "TAAL");
  }));

  $("#mute").addEventListener("click", () => {
    // Each press moves on: normal, soft, off.
    if (Sound.muted) { Sound.muted = false; setSwitch(loudSwitch); }
    else if (state.switch === "ge") Sound.muted = true;
    else setSwitch("ge");
    showSound(); Sound.hit(state.switch);
  });
  let loudSwitch = "dha";                                        // the switch to go back to after "soft"
  function showSound() { $("#mute").textContent = Sound.muted ? "Sound off" : state.switch === "ge" ? "Soft sound" : "Sound on"; }

  /* ---------- 5. parts ---------- */
  $("#layers").innerHTML = LAYERS.map((l, i) => `<li data-layer="${i}"><button type="button">${l.name}</button><p>${l.text}</p></li>`).join("");
  let layer = -1;
  function setLayer(i) { if (i === layer) return; layer = i; $$("#layers li").forEach((li, n) => { li.classList.toggle("on", n === i); }); }
  const partsAt = i => { const s = $("#parts"), run = s.offsetHeight - innerHeight; return s.offsetTop + run * (.2 + (i + .5) / LAYERS.length * .78); };
  $("#layers").addEventListener("click", e => { const li = e.target.closest("li"); if (li) scrollTo({ top: partsAt(Number(li.dataset.layer)), behavior: calm ? "auto" : "smooth" }); });

  function drawLine() {
    const box = $(".stick").getBoundingClientRect(), li = $$("#layers li")[layer];
    if (!has3D || !li || box.bottom < 0 || box.top > innerHeight || innerWidth <= 860) return;
    const from = li.querySelector("button").getBoundingClientRect(), p = Keyboard.layerPoint(LAYERS[layer].id);
    const x0 = from.right + 14, y0 = from.top + from.height / 2 - box.top, x1 = p.x - 14, y1 = p.y - box.top;
    $("#lines path").setAttribute("d", `M${x0} ${y0}H${(x0 + x1) / 2}L${x1} ${y1}`);
    $("#lines circle").setAttribute("cx", x1); $("#lines circle").setAttribute("cy", y1);
  }

  /* ---------- 6. scrolling moves the keyboard ----------
     Each entry says: at this scroll position, hold the keyboard like this. */
  function poses() {
    const small = innerWidth <= 860, vh = innerHeight, top = s => $(s).offsetTop, parts = $("#parts");
    const squarish = innerWidth / innerHeight < 1.6;
    const partsEnd = top("#parts") + parts.offsetHeight - vh;
    if (small) return [
      [0, { x: 0, y: .6, rx: 1.0, ry: -.12, rz: .05, s: 1, open: 0, air: 1 }],
      [top("#parts"), { x: 0, y: 2.5, rx: .5, ry: -.45, rz: 0, s: .86, open: .3, air: 0 }],
      [top("#parts") + vh * .8, { x: 0, y: 3, rx: .42, ry: -.45, rz: 0, s: .86, open: 1.5, air: 0 }],
      [partsEnd, { x: 0, y: 3, rx: .36, ry: -.6, rz: 0, s: .86, open: 1.5, air: 0 }],
      [top("#switches"), { x: 6, y: 5, rx: .85, ry: -.35, rz: .1, s: 1.9, open: 0, air: 0 }],
      [top("#test"), { x: 0, y: -2, rx: 1.15, ry: 0, rz: 0, s: 1.02, open: 0, air: 1 }],
      [top("#order"), { x: 0, y: 7, rx: .95, ry: -.25, rz: .06, s: .95, open: 0, air: 1 }]
    ];
    return [
      [0, { x: squarish ? 1.5 : .7, y: squarish ? -.8 : -1.45, z: 0, rx: .84, ry: -.2, rz: .05, s: squarish ? .72 : .84, open: 0, air: 1 }],
      [top("#parts") - vh * .2, { x: 3.4, y: -.6, rx: .5, ry: -.42, rz: 0, s: .8, open: .2, air: 0 }],
      [top("#parts") + vh * .7, { x: 4.2, y: -.9, rx: .36, ry: -.48, rz: 0, s: .8, open: 1.12, air: 0 }],
      [partsEnd, { x: 4.2, y: -.9, rx: .30, ry: -.62, rz: 0, s: .8, open: 1.12, air: 0 }],
      [top("#switches") + vh * .09, { x: 1.2, y: -4.2, rx: .78, ry: .5, rz: -.1, s: 2.15, open: 0, air: 0 }],
      [top("#test") + vh * .1, { x: 0, y: -2.7, rx: 1.12, ry: 0, rz: 0, s: 1.02, open: 0, air: 1 }],
      [top("#order") + vh * .09, { x: 5.7, y: -.1, rx: .95, ry: -.3, rz: .08, s: .84, open: 0, air: 1 }]
    ];
  }
  let track = [];
  function onScroll(jump) {
    const y = scrollY; let i = 0;
    while (i < track.length - 2 && y > track[i + 1][0]) i++;
    const [y0, a] = track[i], [y1, b] = track[i + 1], t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0))), e = t * t * (3 - 2 * t), p = {};
    for (const k in b) p[k] = (a[k] ?? 0) + (b[k] - (a[k] ?? 0)) * e;
    if (has3D) { Keyboard.setTravel(y / innerHeight); Keyboard.setPose(p, jump === true); }
    const s = $("#parts"), run = s.offsetHeight - innerHeight, f = (y - s.offsetTop) / run;
    setLayer(Math.min(LAYERS.length - 1, Math.max(0, Math.floor((f - .2) / .78 * LAYERS.length))));
    if (calm) drawLine();
  }
  const remeasure = () => { track = poses(); onScroll(); };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", remeasure);

  /* ---------- 7. switches ---------- */
  $("#switch-tabs").innerHTML = Object.entries(SWITCHES).map(([id, s]) => `<button type="button" data-switch="${id}"><b>${s.name}</b>${s.feel}</button>`).join("");

  function drawCurve() {
    const s = SWITCHES[state.switch], svg = $("#curve"), w = svg.clientWidth || 400, h = 210, L = 44, B = 34, T = 14;
    const X = mm => L + mm / 3.8 * (w - L - 12), Y = g => h - B - g / 90 * (h - B - T);
    const force = mm => { for (let i = 1; i < s.curve.length; i++) { const [a, fa] = s.curve[i - 1], [b, fb] = s.curve[i]; if (mm <= b) return fa + (fb - fa) * (mm - a) / (b - a); } return 90; };
    let d = ""; for (let mm = 0; mm <= 3.6; mm += .04) { const g = (force(Math.max(0, mm - .08)) + force(mm) + force(Math.min(3.6, mm + .08))) / 3; d += `${d ? "L" : "M"}${X(mm).toFixed(1)} ${Y(g).toFixed(1)}`; }
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.setAttribute("aria-label", `${s.name}, ${s.feel.toLowerCase()}. It registers at ${s.actuation} millimetres with about ${Math.round(force(s.actuation))} grams.`);
    svg.innerHTML = [0, 40, 80].map(g => `<line class="axis" x1="${L}" x2="${w - 12}" y1="${Y(g)}" y2="${Y(g)}"/><text x="${L - 8}" y="${Y(g) + 5}" text-anchor="end">${g}${g === 80 ? " g" : ""}</text>`).join("")
      + [1, 2, 3].map(mm => `<text x="${X(mm)}" y="${h - 10}" text-anchor="middle">${mm} mm</text>`).join("")
      + `<path class="force" d="${d}"/><circle cx="${X(s.actuation)}" cy="${Y(force(s.actuation))}" r="9"/>`;
  }
  function setSwitch(id, loud) {
    state.switch = id; const s = SWITCHES[id];
    if (id !== "ge") loudSwitch = id;
    showSound();
    $$("[data-switch]").forEach(b => b.setAttribute("aria-pressed", b.dataset.switch === id));
    $("#switch-text").textContent = s.text;
    const radio = $(`#switch-${id}`); if (radio) radio.checked = true;
    if (has3D) Keyboard.setSwitch(id);
    if (loud) Sound.hit(id);
    drawCurve(); showTotal();
  }
  $("#switch-tabs").addEventListener("click", e => { const b = e.target.closest("[data-switch]"); if (b) setSwitch(b.dataset.switch, true); });

  // Teentaal, the most common tabla rhythm: 16 beats, played on the keys.
  let beating = 0;
  $("#hear").addEventListener("click", async () => {
    const me = ++beating, beat = ["Space", "KeyF", "KeyG", "Space", "Space", "KeyF", "KeyG", "Space", "Space", "KeyT", "KeyR", "KeyD", "KeyD", "KeyF", "KeyG", "Space"];
    $("#hear").textContent = "Playing teentaal, 16 beats";
    for (const code of beat) { if (me !== beating) return; keyDown(code); await wait(105); keyUp(code); await wait(105); }
    $("#hear").textContent = "Play it again";
  });

  /* ---------- 8. typing test ---------- */
  const test = {
    text: "every key lands on the beat", at: 0, wrong: 0, marks: [], began: 0, over: false,
    reset() { Object.assign(this, { at: 0, wrong: 0, marks: [], began: 0, over: false }); $("#result").textContent = "Start typing the line. The clock starts with your first key."; this.draw(); },
    draw() { $("#line").innerHTML = [...this.text].map((c, i) => `<span class="${i < this.at ? (this.marks[i] ? "good" : "bad") : i === this.at && !this.over ? "next" : ""}">${c}</span>`).join(""); },
    type(code) {
      if (code === "Escape") return this.reset();
      if (this.over) return;
      if (code === "Backspace") { if (this.at) this.at--; return this.draw(); }
      const ch = charFor(code, false).toLowerCase(); if (!ch) return;
      if (!this.began) this.began = performance.now();
      const right = ch === this.text[this.at]; this.marks[this.at] = right; if (!right) this.wrong++; this.at++;
      if (this.at === this.text.length) {
        this.over = true;
        const minutes = (performance.now() - this.began) / 60000, speed = Math.round(this.text.length / 5 / minutes), clean = Math.max(0, Math.round(100 - this.wrong / this.text.length * 100));
        $("#result").textContent = `${speed} words a minute, ${clean}% clean.`;
      } else $("#result").textContent = "Keep going.";
      this.draw();
    }
  };
  $("#restart").addEventListener("click", () => test.reset());

  /* ---------- 9. order and bag ---------- */
  $("#opt-colour").innerHTML = Object.entries(COLOURS).map(([id, c]) => `<label><input type="radio" name="colour" id="colour-${id}" value="${id}"><span><i style="background:${c.ground}"></i>${c.name}</span></label>`).join("");
  $("#opt-switch").innerHTML = Object.entries(SWITCHES).map(([id, s]) => `<label><input type="radio" name="switch" id="switch-${id}" value="${id}"><span>${s.name}, ${s.feel.toLowerCase()}</span></label>`).join("");
  $("#form").addEventListener("change", e => {
    if (e.target.name === "colour") setColour(e.target.value);
    if (e.target.name === "switch") setSwitch(e.target.value, true);
    if (e.target.name === "print") { state.hindiPrint = e.target.value === "both"; if (has3D) Keyboard.setHindi(state.hindiPrint); showTotal(); }
  });
  const price = item => PRICE + (item.hindiPrint ? PRICE_HINDI : 0);
  function showTotal() { $("#total").textContent = rupees(price(state)); }

  function save() { try { localStorage.setItem("taal-bag", JSON.stringify(state.bag)); } catch { /* private window: the bag just won't be remembered */ } }
  try { state.bag = (JSON.parse(localStorage.getItem("taal-bag")) || []).filter(i => COLOURS[i.colour] && SWITCHES[i.switch] && i.many > 0); } catch { state.bag = []; }

  function drawBag() {
    const many = state.bag.reduce((n, i) => n + i.many, 0);
    $("#bag-count").textContent = many; $("#open-bag").setAttribute("aria-label", `Bag, ${many} ${many === 1 ? "item" : "items"}`);
    $("#bag-list").innerHTML = state.bag.length ? state.bag.map((i, n) => `<li><i style="${capStyle(COLOURS[i.colour])}"></i>
      <div><b>Taal, ${COLOURS[i.colour].name}</b>${SWITCHES[i.switch].name} switches, ${i.hindiPrint ? "English and Devanagari" : "English only"}</div><div>${rupees(price(i) * i.many)}</div>
      <div class="many"><button type="button" data-less="${n}" aria-label="One less">&minus;</button><span>${i.many}</span><button type="button" data-more="${n}" aria-label="One more">+</button></div></li>`).join("")
      : "<li style='display:block'>Nothing here yet. Build a keyboard and add it.</li>";
    $("#bag-foot").hidden = !state.bag.length; $("#checkout-note").textContent = "";
    $("#bag-total").textContent = rupees(state.bag.reduce((sum, i) => sum + price(i) * i.many, 0));
  }
  function openBag() { $("#bag").showModal(); $("#bag-title").focus(); }
  $("#form").addEventListener("submit", e => {
    e.preventDefault();
    const { colour, hindiPrint } = state, same = state.bag.find(i => i.colour === colour && i.switch === state.switch && i.hindiPrint === hindiPrint);
    if (same) same.many++; else state.bag.push({ colour, switch: state.switch, hindiPrint, many: 1 });
    save(); drawBag(); openBag();
  });
  $("#bag-list").addEventListener("click", e => {
    const more = e.target.dataset.more, less = e.target.dataset.less;
    if (more !== undefined) state.bag[more].many++;
    else if (less !== undefined) { if (!--state.bag[less].many) state.bag.splice(less, 1); } else return;
    save(); drawBag(); ($(`[data-${more !== undefined ? "more" : "less"}="${more ?? less}"]`) || $("#close-bag")).focus();
  });
  $("#open-bag").addEventListener("click", openBag);
  $("#close-bag").addEventListener("click", () => $("#bag").close());
  $("#bag").addEventListener("click", e => { if (e.target === $("#bag")) $("#bag").close(); });
  $("#checkout").addEventListener("click", () => { $("#checkout-note").textContent = "This is a concept project, so checkout stops here. Nothing was charged."; });

  /* ---------- 10. start ---------- */
  (async () => {
    Backdrop.start($("#backdrop"), calm);
    state.word = "TAAL"; setColour(state.colour); setSwitch(state.switch); test.reset(); drawBag(); showWord(); setLayer(0);
    document.fonts.load("700 100px Khand", "TAताल").then(showWord).catch(() => {});
    try { await Keyboard.start($("#scene"), state.colour, state.switch, calm); has3D = true; } catch { root.classList.add("no-3d"); }
    track = poses(); onScroll(true);
    if (!has3D) return;
    Keyboard.onDraw = dt => { Backdrop.step(dt); drawLine(); }; Keyboard.play();
    document.addEventListener("visibilitychange", () => document.hidden ? Keyboard.pause() : Keyboard.play());
    new IntersectionObserver(([e]) => { if (e.intersectionRatio > .98 && e.boundingClientRect.height >= innerHeight) Keyboard.pause(); else Keyboard.play(); }, { threshold: [0, .5, .98, 1] }).observe($("footer"));
    if (!calm && scrollY < 40) autoType("TAAL", { gap: 260, silent: true });
  })();
}
