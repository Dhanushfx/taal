/* sound.js
   Every key sound is made in the browser with the Web Audio API.
   There are no audio files. A key press is three things mixed together:
   a low knock, a short burst of filtered noise and, for some switches, a click. */

const Sound = (() => {
  let ctx, out, noise;
  let muted = false;

  function wake() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    out = ctx.createDynamicsCompressor();
    const volume = ctx.createGain(); volume.gain.value = .75;
    out.connect(volume).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * .2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  // A sound that fades out quickly. A slower attack rounds off its hard edge.
  function fade(level, length, at, attack = 0) {
    const g = ctx.createGain();
    if (attack) { g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(level, at + attack); } else g.gain.setValueAtTime(level, at);
    g.gain.exponentialRampToValueAtTime(.0001, at + attack + length);
    g.connect(out);
    return g;
  }

  function hit(kind, { size = 1, up = false, pan = 0 } = {}) {
    if (muted) return;
    wake();
    if (!ctx) return;
    const s = SWITCHES[kind].sound, at = ctx.currentTime + .002;
    const loud = (up ? .28 : 1) * (s.level || 1), vary = .94 + Math.random() * .12;
    const deep = 1 / (1 + (size - 1) * .13);                    // wide keys sound lower

    const knock = ctx.createOscillator();
    knock.frequency.setValueAtTime(s.tone * 1.9 * vary * deep, at);
    knock.frequency.exponentialRampToValueAtTime(s.tone * vary * deep, at + .018);
    knock.connect(fade(.5 * loud, s.length * 1.4, at, s.attack)); knock.start(at); knock.stop(at + .25);

    const tap = ctx.createBufferSource(), soft = ctx.createBiquadFilter();
    tap.buffer = noise; soft.type = "lowpass"; soft.frequency.value = s.cut * vary * (up ? 1.7 : 1) * deep; soft.Q.value = 1.4;
    tap.connect(soft).connect(fade(.62 * loud, s.length, at, s.attack)); tap.start(at, Math.random() * .05); tap.stop(at + .14);

    if (s.snap) {
      const click = ctx.createBufferSource(), sharp = ctx.createBiquadFilter();
      click.buffer = noise; sharp.type = "bandpass"; sharp.frequency.value = 4300 * vary; sharp.Q.value = 3.5;
      click.connect(sharp).connect(fade(1.5 * s.snap * loud, .012, at)); click.start(at, Math.random() * .1); click.stop(at + .03);
    }
  }

  return { hit, wake, get muted() { return muted; }, set muted(v) { muted = v; } };
})();
