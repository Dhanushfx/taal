/* keyboard.js
   Builds the keyboard in Three.js and draws it. One unit is the width of one key.
   The page controls it with: setColour, setSwitch, setHindi, press, release,
   setPose (where it is on screen) and setPointer. */

const Keyboard = (() => {
  let renderer, scene, camera, canvas, still = false;
  let frame, body, floor, key, capsGroup;
  const keys = {};                       // key code -> { mesh, down, y, v }
  const layers = {};                     // layer id -> group that moves when it comes apart
  const mats = {};
  const pose = { x: 0, y: 0, z: 0, rx: .9, ry: 0, rz: 0, s: 1, open: 0, air: 1 };
  let target = { ...pose };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let colour = null, blend = 1, from = null, hindi = true, atlas, atlasCanvas;
  let running = false, last = 0, clock = 0, slow = 0, quality = 1.75;

  const loose = [];                      // spare keycaps that drift around the keyboard
  let travel = 0, travelNow = 0;

  const W = 16, H = 6;                   // size of the key area in units
  const col = hex => new THREE.Color(hex);

  /* ---------- keycaps ---------- */

  // Points around a rectangle with round corners.
  function outline(w, d, r, steps = 5) {
    const pts = [];
    for (const [cx, cz, a0] of [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, 1], [-w / 2 + r, -d / 2 + r, 2], [w / 2 - r, -d / 2 + r, 3]])
      for (let i = 0; i <= steps; i++) { const a = (a0 + i / steps) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
    return pts;
  }

  // Rows further from you are taller and lean towards you, like real sculpted caps.
  const PROFILE = [{ h: .60, lean: .16 }, { h: .60, lean: .16 }, { h: .52, lean: .09 }, { h: .47, lean: .02 }, { h: .48, lean: -.07 }, { h: .50, lean: -.10 }];

  function capGeometry(width, row, px, pz) {
    const { h, lean } = PROFILE[row], w = width - .06, d = .94, tw = width - .32, td = .70;
    const isSpace = width > 4;
    const rings = [];                     // [width, depth, corner radius, height, shift back]
    rings.push([w, d, .07, 0, 0], [w - .015, d - .015, .08, .05, 0]);
    for (const t of [.3, .6, .85]) rings.push([w + (tw + .06 - w) * t, d + (td + .06 - d) * t, .08 + .05 * t, h * t * .97, -.035 * t]);
    rings.push([tw + .045, td + .045, .135, h - .035, -.035], [tw + .02, td + .02, .13, h - .012, -.035], [tw - .02, td - .02, .12, h, -.035]);
    for (const k of [.86, .64, .4, .18]) rings.push([(tw - .02) * k + (1 - k) * (tw - td) * .9, (td - .02) * k, ((td - .02) * k / 2) * (1 - k) + .12 * k * k, h, -.035, k]);

    const pos = [], uv = [], idx = [];
    const top = (x, z) => {
      const dish = isSpace ? .035 * (1 - Math.min(1, (z / (td / 2)) ** 2)) : -.055 * (1 - Math.min(1, (Math.max(0, Math.abs(x) - (tw - td) / 2) / (td / 2)) ** 2)) * (1 - Math.min(1, (z / (td / 2)) ** 2) * .55);
      return dish;
    };
    for (const [rw, rd, r, y, shift, inner] of rings)
      for (const [x, z] of outline(rw, rd, Math.min(r, rw / 2.01, rd / 2.01))) {
        const yy = y + (inner ? top(x, z) : 0) + (y > h * .5 ? -(z / td) * lean : 0);
        pos.push(x, yy, z + shift);
        // the print is one big picture of the whole keyboard seen from above
        uv.push((px + x) / W, 1 - (pz + z) / H);
      }
    const n = outline(1, 1, .1).length;
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) {
      const a = r * n + i, b = r * n + (i + 1) % n, c = a + n, e = b + n;
      idx.push(a, c, b, b, c, e);
    }
    const centre = pos.length / 3; pos.push(0, h + top(0, 0), -.035); uv.push(px / W, 1 - pz / H);
    const lastRing = (rings.length - 1) * n;
    for (let i = 0; i < n; i++) idx.push(lastRing + i, centre, lastRing + (i + 1) % n);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  // Which of the three cap colours does a key use?
  function capKind(code) {
    if (code === "Escape" || code === "Enter") return 2;
    if (/^(Key|Digit)/.test(code) || PLAIN_CHARS[code] || code === "Space" || /^F([5-8])$/.test(code)) return 0;
    return 1;
  }

  function eachKey(run) {
    ROWS.forEach((row, r) => { let x = 0; for (const [code, legend, w = 1] of row) { run({ code, legend, w, r, x: x + w / 2, z: r + .5 }); x += w; } });
  }

  // The print on the caps. White where there is ink. The shader adds the colour.
  function drawPrint() {
    const u = 256, c = atlasCanvas.getContext("2d");
    c.fillStyle = "#000"; c.fillRect(0, 0, W * u, H * u); c.fillStyle = "#fff"; c.strokeStyle = "#fff";
    eachKey(({ code, legend, w, r, x, z }) => {
      const left = (x - w / 2) * u + .225 * u, topY = (z - .5) * u + .185 * u, right = (x + w / 2) * u - .225 * u, base = (z + .5) * u - .245 * u;
      if (/^Arrow/.test(code)) {
        const cx = x * u, cy = z * u - 8, turn = { up: 0, right: 1, down: 2, left: 3 }[legend] * Math.PI / 2;
        c.save(); c.translate(cx, cy); c.rotate(turn); c.lineWidth = 15; c.lineCap = c.lineJoin = "round";
        c.beginPath(); c.moveTo(0, 32); c.lineTo(0, -30); c.moveTo(-26, -4); c.lineTo(0, -30); c.lineTo(26, -4); c.stroke(); c.restore(); return;
      }
      const letter = legend.length === 1, deva = hindi && INSCRIPT[code] && INSCRIPT[code][0];
      c.textBaseline = "alphabetic"; c.textAlign = "left";
      if (letter) {
        const both = deva && !/[,.]/.test(deva);
        c.font = `600 ${both ? 74 : 92}px Hind`; c.fillText(legend, left, topY + (both ? 60 : 74));
        if (both) { c.font = "600 74px Hind"; c.textAlign = "right"; c.fillText((isSign(deva) ? "\u25cc" : "") + deva, right + 4, base + 8); }
      } else if (legend) { c.font = "600 43px Hind"; c.fillText(legend, left - 4, base); }
    });
    if (atlas) atlas.needsUpdate = true;
  }

  function capMaterial(i) {
    const m = new THREE.MeshPhysicalMaterial({ roughness: .52, clearcoat: .12, clearcoatRoughness: .6 });
    m.userData.ink = { value: new THREE.Color() };
    m.onBeforeCompile = s => {
      s.uniforms.ink = m.userData.ink; s.uniforms.print = { value: atlas };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPrint; varying float vUpward;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPrint=uv; vUpward=normal.y;");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPrint; varying float vUpward; uniform vec3 ink; uniform sampler2D print;")
        .replace("#include <color_fragment>", "#include <color_fragment>\nfloat inked=texture2D(print,vPrint).r*smoothstep(.75,.9,vUpward);\ndiffuseColor.rgb=mix(diffuseColor.rgb,ink,inked);");
    };
    return m;
  }

  /* ---------- the parts below the caps ---------- */

  function roundRect(shape, x0, z0, x1, z1, r) {
    shape.moveTo(x0 + r, z0); shape.lineTo(x1 - r, z0); shape.absarc(x1 - r, z0 + r, r, -Math.PI / 2, 0);
    shape.lineTo(x1, z1 - r); shape.absarc(x1 - r, z1 - r, r, 0, Math.PI / 2);
    shape.lineTo(x0 + r, z1); shape.absarc(x0 + r, z1 - r, r, Math.PI / 2, Math.PI);
    shape.lineTo(x0, z0 + r); shape.absarc(x0 + r, z0 + r, r, Math.PI, Math.PI * 1.5);
    return shape;
  }
  // A flat sheet lying down, with its top at height 0.
  function sheet(shape, thick, bevel, material) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 10 });
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true; return m;
  }

  function buildParts() {
    const group = id => { const g = layers[id] = new THREE.Group(); frame.add(g); return g; };
    capsGroup = group("caps");
    const hw = W / 2, hh = H / 2;

    mats.caps = [0, 1, 2].map(capMaterial);
    eachKey(({ code, w, r, x, z }) => {
      const mesh = new THREE.Mesh(capGeometry(w, r, x, z), mats.caps[capKind(code)]);
      mesh.position.set(x - hw, .2, z - hh); mesh.castShadow = mesh.receiveShadow = true; mesh.userData = { code, w };
      capsGroup.add(mesh); keys[code] = { mesh, down: false, y: 0, v: 0, w, x: (x - hw) / hw };
    });

    // volume knob in the top corner
    mats.metal = new THREE.MeshStandardMaterial({ metalness: 1, roughness: .28 });
    const knob = new THREE.Group();
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(.38, .41, .62, 48), mats.metal), rim = new THREE.Mesh(new THREE.CylinderGeometry(.33, .38, .05, 48), mats.metal), mark = new THREE.Mesh(new THREE.BoxGeometry(.05, .02, .2), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    dial.position.y = .33; rim.position.y = .66; mark.position.set(0, .69, -.18); knob.add(dial, rim, mark);
    knob.position.set(hw - .5, .12, -hh + .5); knob.traverse(o => { o.castShadow = true; }); capsGroup.add(knob); key = knob;

    // switches: housing, coloured stem and pins, drawn as three repeated shapes
    const sw = group("switches"), list = []; eachKey(k => list.push(k));
    mats.housing = new THREE.MeshStandardMaterial({ color: "#26242a", roughness: .45 });
    mats.stem = new THREE.MeshStandardMaterial({ roughness: .4 });
    const pins = new THREE.MeshStandardMaterial({ color: "#d9b06a", metalness: 1, roughness: .3 });
    const upper = new THREE.InstancedMesh(new THREE.CylinderGeometry(.44, .56, .2, 4, 1).rotateY(Math.PI / 4), mats.housing, list.length);
    const lower = new THREE.InstancedMesh(new THREE.BoxGeometry(.72, .28, .72), mats.housing, list.length);
    const stemA = new THREE.InstancedMesh(new THREE.BoxGeometry(.22, .2, .07), mats.stem, list.length), stemB = new THREE.InstancedMesh(new THREE.BoxGeometry(.07, .2, .22), mats.stem, list.length), stemC = new THREE.InstancedMesh(new THREE.BoxGeometry(.36, .08, .28), mats.stem, list.length);
    const pin = new THREE.InstancedMesh(new THREE.CylinderGeometry(.03, .03, .18, 6), pins, list.length * 2);
    const m = new THREE.Matrix4(), at = (mesh, i, x, y, z) => mesh.setMatrixAt(i, m.makeTranslation(x, y, z));
    list.forEach((k, i) => {
      const x = k.x - hw, z = k.z - hh;
      at(upper, i, x, -.02, z); at(lower, i, x, -.26, z); at(stemC, i, x, .11, z); at(stemA, i, x, .22, z); at(stemB, i, x, .22, z);
      at(pin, i * 2, x - .16, -.48, z - .12); at(pin, i * 2 + 1, x + .12, -.48, z - .22);
    });
    for (const o of [upper, lower, stemA, stemB, stemC, pin]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; sw.add(o); }

    // plate and foam: a sheet with a square hole for every switch
    const holed = size => {
      const s = roundRect(new THREE.Shape(), -hw - .02, -hh - .02, hw + .02, hh + .02, .18);
      list.forEach(k => { const p = new THREE.Path(), x = k.x - hw, z = k.z - hh, a = size / 2; p.moveTo(x - a, z - a); p.lineTo(x - a, z + a); p.lineTo(x + a, z + a); p.lineTo(x + a, z - a); p.closePath(); s.holes.push(p); });
      return s;
    };
    const plate = sheet(holed(.7), .06, .012, mats.metal); plate.position.y = -.12; group("plate").add(plate);
    const foam = sheet(holed(.76), .16, .015, new THREE.MeshStandardMaterial({ color: "#3b3940", roughness: 1 })); foam.position.y = -.22; group("foam").add(foam);

    // circuit board, with its lines drawn on a canvas
    const c = document.createElement("canvas"); c.width = 2048; c.height = 768; const g = c.getContext("2d"), u = 128;
    g.fillStyle = "#17231f"; g.fillRect(0, 0, 2048, 768); g.strokeStyle = "#2f5a4a"; g.lineWidth = 4;
    list.forEach((k, i) => {
      const x = k.x * u, y = k.z * u, bend = 14 + (i * 13) % 34;
      g.beginPath(); g.moveTo(x - 20, y - 15); g.lineTo(x - 20, y - bend); g.lineTo(x + 40, y - bend - 14); g.lineTo(x + 108, y - bend - 14); g.stroke();
      g.beginPath(); g.moveTo(x + 15, y - 28); g.lineTo(x + 15 + bend, y + 20); g.lineTo(x + 15 + bend, y + 76); g.stroke();
      g.fillStyle = "#c99b52"; for (const [a, b] of [[-20, -15], [15, -28]]) { g.beginPath(); g.arc(x + a, y + b, 9, 0, 7); g.fill(); }
      g.fillStyle = "#0b1210"; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); g.fillStyle = "#d8d3c4"; g.fillRect(x + 28, y + 14, 16, 8);
    });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const board = group("board"), pcb = new THREE.Mesh(new THREE.BoxGeometry(W, .08, H), [0, 1, 2, 3, 4, 5].map(i => new THREE.MeshStandardMaterial(i === 2 ? { map: tex, roughness: .5 } : { color: "#1b2a25", roughness: .6 })));
    pcb.position.y = -.5; pcb.castShadow = pcb.receiveShadow = true; board.add(pcb);
    const chip = new THREE.Mesh(new THREE.BoxGeometry(.7, .08, .7), mats.housing); chip.position.set(5.5, -.42, -2.02); board.add(chip);

    // body: a tray with walls, and a weight set into the bottom
    mats.body = new THREE.MeshPhysicalMaterial({ metalness: .75, roughness: .36, clearcoat: .25, clearcoatRoughness: .35 });
    const tray = group("body"), e = .42;
    const walls = roundRect(new THREE.Shape(), -hw - e, -hh - e, hw + e, hh + e, .55); walls.holes.push(roundRect(new THREE.Path(), -hw - .06, -hh - .06, hw + .06, hh + .06, .2));
    const wall = sheet(walls, .95, .05, mats.body); wall.position.y = .1; tray.add(wall);
    const base = sheet(roundRect(new THREE.Shape(), -hw - e, -hh - e, hw + e, hh + e, .55), .34, .06, mats.body); base.position.y = -.82; tray.add(base);
    const weight = sheet(roundRect(new THREE.Shape(), -5, -.9, 5, .9, .3), .06, .02, mats.metal); weight.position.y = -1.2; tray.add(weight);
  }

  // Spare keycaps floating in the air. [key, x, y, depth, size]
  function buildLoose() {
    const spare = [["KeyT", -14.2, 6.2, -8, 1.6], ["KeyL", 13.6, 4.6, -6, 1.6], ["KeyA", 15.2, -.6, -8, 1.7], ["Escape", 13.6, 7.1, -11, 1.5], ["KeyK", -6.6, 9, -13, 1.6], ["KeyM", -17.2, 1.6, -11, 1.7],
      ["Digit4", 19.6, 8.4, -15, 1.9], ["KeyN", 1.6, 9.8, -16, 1.6], ["KeyS", -21.5, 6.2, -16, 1.9], ["KeyR", -4.6, -9.4, -10, 1.5], ["ArrowUp", 5.4, -9.2, -9, 1.4]];
    const info = {}; eachKey(k => { info[k.code] = k; });
    spare.forEach(([code, x, y, z, size], i) => {
      const k = info[code], g = capGeometry(k.w, k.r, k.x, k.z), n = outline(1, 1, .1).length;
      // close the bottom, because these can be seen from any side
      const at = [...g.attributes.position.array], uv = [...g.attributes.uv.array], idx = [...g.index.array], first = at.length / 3;
      for (let q = 0; q < n; q++) { at.push(at[q * 3], 0, at[q * 3 + 2]); uv.push(0, 0); }
      at.push(0, 0, 0); uv.push(0, 0);
      for (let q = 0; q < n; q++) idx.push(first + q, first + (q + 1) % n, first + n);
      const solid = new THREE.BufferGeometry();
      solid.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); solid.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); solid.setIndex(idx); solid.computeVertexNormals();
      const mesh = new THREE.Mesh(solid, mats.caps[capKind(code)]);
      scene.add(mesh); loose.push({ mesh, x, y, z, size, kick: 0, spin: 0 });
    });
  }
  function moveLoose(dt) {
    const tall = camera.aspect < 1, wide = tall ? camera.aspect * 1.05 : Math.min(1, camera.aspect / 1.6), stretch = tall ? 1.75 : 1, range = 28 * stretch;
    travelNow += (travel - travelNow) * (dt ? Math.min(1, dt * 5) : 1);
    loose.forEach((l, i) => {
      l.kick *= Math.exp(-dt * 1.8); l.spin += l.kick * dt * 5;
      // they rise a little as you scroll, and come back in from below
      const y = l.y * stretch + travelNow * 6 + Math.sin(clock * .5 + i * 1.9) * .6 + l.kick * .5;
      l.mesh.position.set(l.x * wide + Math.cos(clock * .33 + i) * .45, ((y + range / 2) % range + range) % range - range / 2, l.z);
      // sway instead of tumbling, so the letter stays readable
      l.mesh.rotation.set(.95 + Math.sin(clock * .42 + i * 1.3) * .42, Math.sin(clock * .31 + i * 2.1) * .55, Math.sin(i * 4.7) * .5 + Math.sin(clock * .23 + i) * .3 + l.spin);
      l.mesh.scale.setScalar(Math.max(.0001, l.size * pose.air * (tall && l.y < 0 ? 0 : 1)));
      l.mesh.visible = pose.air > .02;
    });
  }

  /* ---------- light: soft white panels in a dark room ---------- */
  function buildLight() {
    const room = new THREE.Scene(); room.background = col("#2a2628");
    const panel = (w, h, x, y, z, power, tint = "#ffffff") => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col(tint).multiplyScalar(power), side: THREE.DoubleSide }));
      p.position.set(x, y, z); p.lookAt(0, 0, 0); room.add(p);
    };
    panel(9, 5, 0, 8, -2, 5.5); panel(3, 8, -9, 3, 2, 3.4, "#ffe9d6"); panel(2, 9, 9, 2, -1, 3.2, "#e8efff"); panel(12, 1, 0, 2, 9, 2);  panel(10, 3, 0, -6, 4, .35);
    const maker = new THREE.PMREMGenerator(renderer);
    scene.environment = maker.fromScene(room, .03).texture; scene.environmentIntensity = .8;
    body = new THREE.DirectionalLight("#fff4e8", 2.1); body.position.set(-7, 16, 9); body.castShadow = true;
    body.shadow.mapSize.set(2048, 2048); body.shadow.radius = 5; body.shadow.bias = -.0006; body.shadow.normalBias = .02;
    Object.assign(body.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 });
    scene.add(body, body.target);
  }

  /* ---------- colour ---------- */
  const mixed = { ground: new THREE.Color() };
  function paint() {
    const a = from || colour, b = colour, t = blend * blend * (3 - 2 * blend);
    const mix = (x, y, into) => into.copy(col(x)).lerp(col(y), t);
    mats.caps.forEach((m, i) => { mix(a.caps[i][0], b.caps[i][0], m.color); mix(a.caps[i][1], b.caps[i][1], m.userData.ink.value); });
    mix(a.body, b.body, mats.body.color); mix(a.metal, b.metal, mats.metal.color);
  }

  /* ---------- every frame ---------- */
  const SPREAD = { caps: 4.6, switches: 2.9, plate: 1.55, foam: .45, board: -.75, body: -2.1 };

  let step = 0;                          // seconds since the last frame
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    camera.aspect = w / h;
    camera.position.z = Math.max(31, 18.6 / (2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect));
    camera.updateProjectionMatrix();
    const float = still ? 0 : Math.sin(clock * .9) * .12 * (1 - pose.open * .6);
    frame.position.set(pose.x, pose.y + float, pose.z);
    frame.rotation.set(pose.rx + pointer.y * .07, pose.ry + pointer.x * .12, pose.rz);
    frame.scale.setScalar(pose.s);
    for (const id in SPREAD) layers[id].position.y = SPREAD[id] * pose.open;
    floor.position.y = -1.7 + SPREAD.body * pose.open; floor.material.opacity = .34;
    moveLoose(still ? 0 : step);
    renderer.render(scene, camera);
    if (api.onDraw) api.onDraw(step);
  }

  function tick(ms) {
    if (!running) return;
    requestAnimationFrame(tick);
    // Slow computer? Draw fewer pixels. Browsers also slow down windows you are not using, so ignore those.
    slow = ms - last > 34 && document.hasFocus() ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 25 && quality > .75) { quality = quality > 1 ? 1 : .75; slow = 0; resize(); }
    const dt = Math.min((ms - last) / 1000, .05); last = ms; clock += dt; step = dt;
    const ease = 1 - Math.exp(-dt * 7);
    for (const k in pose) pose[k] += (target[k] - pose[k]) * ease;
    pointer.x += (pointer.tx - pointer.x) * ease * .6; pointer.y += (pointer.ty - pointer.y) * ease * .6;
    moveKeys(dt);
    if (blend < 1) { blend = Math.min(1, blend + dt / .55); paint(); }
    draw();
  }

  // Each key is a small spring.
  function moveKeys(dt) {
    for (const id in keys) {
      const k = keys[id], goal = k.down ? -.21 : 0;
      if (!k.down && Math.abs(k.y) < .0005 && Math.abs(k.v) < .001) { if (k.y) { k.y = 0; k.mesh.position.y = .2; } continue; }
      const steps = 3, s = dt / steps;
      for (let i = 0; i < steps; i++) { k.v += ((goal - k.y) * (k.down ? 2600 : 1500) - k.v * (k.down ? 80 : 46)) * s; k.y += k.v * s; }
      if (k.y < -.225) { k.y = -.225; k.v = 0; }
      k.mesh.position.y = .2 + k.y;
    }
  }

  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); draw();
  }

  const ray = new THREE.Raycaster(), spot = new THREE.Vector2(), v = new THREE.Vector3();

  const api = {
    async start(canvasElement, colourId, switchId, reducedMotion) {
      canvas = canvasElement; still = reducedMotion;
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.18;
      scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(28, 1, 1, 120);
      await Promise.all([document.fonts.load('600 40px Hind', "Aक"), document.fonts.load('600 40px Hind', "A")]).catch(() => {});
      atlasCanvas = document.createElement("canvas"); atlasCanvas.width = W * 256; atlasCanvas.height = H * 256;
      atlas = new THREE.CanvasTexture(atlasCanvas); atlas.colorSpace = THREE.NoColorSpace; atlas.anisotropy = 8;
      frame = new THREE.Group(); scene.add(frame);
      drawPrint(); buildLight(); buildParts(); buildLoose();
      floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .34 }));
      floor.receiveShadow = true; frame.add(floor);
      colour = COLOURS[colourId]; paint(); api.setSwitch(switchId);
      resize(); new ResizeObserver(resize).observe(canvas);
      addEventListener("focus", () => { slow = 0; if (quality < 1.75) { quality = 1.75; resize(); } });   // full sharpness when you come back
    },
    setColour(id) { if (COLOURS[id] === colour) return; from = colour; colour = COLOURS[id]; blend = still ? 1 : 0; paint(); if (still) draw(); },
    setSwitch(id) { mats.stem.color.set(SWITCHES[id].stem); if (still) draw(); },
    setHindi(on) { hindi = on; drawPrint(); if (still) draw(); },
    setPose(p, jump) { target = { ...target, ...p }; if (jump || still) { Object.assign(pose, target); draw(); } },
    setPointer(x, y) { pointer.tx = x; pointer.ty = y; },
    setTravel(screens) { travel = screens; },
    // Where on the screen is a key?
    keyPoint(code) {
      const k = keys[code]; if (!k) return null;
      k.mesh.getWorldPosition(v).project(camera);
      return { x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight };
    },
    turnKnob(by) { key.rotation.y -= by; if (still) draw(); },
    press(code) { const k = keys[code]; if (!k) return null; k.down = true; const l = loose[Math.floor(Math.random() * loose.length)]; if (l) l.kick = 1; if (still) { k.mesh.position.y = 0; draw(); } return k; },
    release(code) { const k = keys[code]; if (!k || !k.down) return null; k.down = false; if (still) { k.mesh.position.y = .2; draw(); } return k; },
    releaseAll() { for (const id in keys) api.release(id); },
    // Which key is under the mouse?
    keyAt(clientX, clientY) {
      const b = canvas.getBoundingClientRect(); spot.set((clientX - b.left) / b.width * 2 - 1, 1 - (clientY - b.top) / b.height * 2);
      ray.setFromCamera(spot, camera); const hit = ray.intersectObjects(capsGroup.children, true)[0];
      return hit ? hit.object.userData.code || "knob" : null;
    },
    // Where on the screen is the left edge of a layer?
    layerPoint(id) {
      v.set(-W / 2 - (id === "body" ? .4 : 0), layers[id].position.y + { caps: .4, switches: 0, plate: -.14, foam: -.3, board: -.5, body: -.5 }[id], H / 2);
      frame.localToWorld(v).project(camera);
      return { x: (v.x + 1) / 2 * canvas.clientWidth, y: (1 - v.y) / 2 * canvas.clientHeight };
    },
    play() { if (!running && !still) { running = true; last = performance.now(); requestAnimationFrame(tick); } },
    pause() { running = false; },
    onDraw: null
  };
  return api;
})();
