/* data.js
   The product: layout of the keys, the four colours, the switches and prices.
   No page or 3D code in here. */

// Every row is 16 units wide. [key code, legend, width]. Width is 1 unless given.
const ROWS = [
  [["Escape", "Esc"], ["F1", "F1"], ["F2", "F2"], ["F3", "F3"], ["F4", "F4"], ["F5", "F5"], ["F6", "F6"], ["F7", "F7"], ["F8", "F8"], ["F9", "F9"], ["F10", "F10"], ["F11", "F11"], ["F12", "F12"], ["PrintScreen", "Prt"], ["Delete", "Del"]],
  [["Backquote", "`"], ["Digit1", "1"], ["Digit2", "2"], ["Digit3", "3"], ["Digit4", "4"], ["Digit5", "5"], ["Digit6", "6"], ["Digit7", "7"], ["Digit8", "8"], ["Digit9", "9"], ["Digit0", "0"], ["Minus", "-"], ["Equal", "="], ["Backspace", "Back", 2], ["Home", "Home"]],
  [["Tab", "Tab", 1.5], ["KeyQ", "Q"], ["KeyW", "W"], ["KeyE", "E"], ["KeyR", "R"], ["KeyT", "T"], ["KeyY", "Y"], ["KeyU", "U"], ["KeyI", "I"], ["KeyO", "O"], ["KeyP", "P"], ["BracketLeft", "["], ["BracketRight", "]"], ["Backslash", "\\", 1.5], ["PageUp", "PgUp"]],
  [["CapsLock", "Caps", 1.75], ["KeyA", "A"], ["KeyS", "S"], ["KeyD", "D"], ["KeyF", "F"], ["KeyG", "G"], ["KeyH", "H"], ["KeyJ", "J"], ["KeyK", "K"], ["KeyL", "L"], ["Semicolon", ";"], ["Quote", "'"], ["Enter", "Enter", 2.25], ["PageDown", "PgDn"]],
  [["ShiftLeft", "Shift", 2.25], ["KeyZ", "Z"], ["KeyX", "X"], ["KeyC", "C"], ["KeyV", "V"], ["KeyB", "B"], ["KeyN", "N"], ["KeyM", "M"], ["Comma", ","], ["Period", "."], ["Slash", "/"], ["ShiftRight", "Shift", 1.75], ["ArrowUp", "up"], ["End", "End"]],
  [["ControlLeft", "Ctrl", 1.25], ["MetaLeft", "Cmd", 1.25], ["AltLeft", "Alt", 1.25], ["Space", "", 6.25], ["AltRight", "Alt"], ["Fn", "Fn"], ["ControlRight", "Ctrl"], ["ArrowLeft", "left"], ["ArrowDown", "down"], ["ArrowRight", "right"]]
];

/* InScript: the standard layout for typing Devanagari in India.
   [without Shift, with Shift] */
const INSCRIPT = {
  KeyQ: ["ौ", "औ"], KeyW: ["ै", "ऐ"], KeyE: ["ा", "आ"], KeyR: ["ी", "ई"], KeyT: ["ू", "ऊ"], KeyY: ["ब", "भ"], KeyU: ["ह", "ङ"], KeyI: ["ग", "घ"], KeyO: ["द", "ध"], KeyP: ["ज", "झ"], BracketLeft: ["ड", "ढ"], BracketRight: ["़", "ञ"],
  KeyA: ["ो", "ओ"], KeyS: ["े", "ए"], KeyD: ["्", "अ"], KeyF: ["ि", "इ"], KeyG: ["ु", "उ"], KeyH: ["प", "फ"], KeyJ: ["र", "ऱ"], KeyK: ["क", "ख"], KeyL: ["त", "थ"], Semicolon: ["च", "छ"], Quote: ["ट", "ठ"],
  KeyX: ["ं", "ँ"], KeyC: ["म", "ण"], KeyV: ["न", "न"], KeyB: ["व", "व"], KeyN: ["ल", "ळ"], KeyM: ["स", "श"], Comma: [",", "ष"], Period: [".", "।"], Slash: ["य", "य"]
};

// Vowel signs need a letter to sit on. On the keycap we show them on a dotted circle.
const isSign = ch => /[\u0900-\u0903\u093a-\u094f]/.test(ch);

const PLAIN_CHARS = { Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";", Quote: "'", Comma: ",", Period: ".", Slash: "/", Backquote: "`" };

// Which character does a key type?
function charFor(code, hindi, shift) {
  if (code === "Space") return " ";
  if (hindi && INSCRIPT[code]) return INSCRIPT[code][shift ? 1 : 0];
  if (/^Key[A-Z]$/.test(code)) return code[3];
  if (/^Digit\d$/.test(code)) return code[5];
  return PLAIN_CHARS[code] || "";
}
// And the other way round, so the page can type a word by itself.
function codeFor(ch) {
  if (ch === " ") return { code: "Space" };
  if (/[a-z]/i.test(ch)) return { code: "Key" + ch.toUpperCase() };
  if (/\d/.test(ch)) return { code: "Digit" + ch };
  for (const [code, pair] of Object.entries(INSCRIPT)) if (pair.includes(ch)) return { code, shift: pair[0] !== ch };
  const plain = Object.entries(PLAIN_CHARS).find(p => p[1] === ch);
  return plain ? { code: plain[0] } : null;
}

/* Four colours, named after the Indian dyes and spices they come from.
   caps: letters, side keys and the two accent keys, each with its print colour. */
const COLOURS = {
  kokum:   { name: "Kokum",   hindi: "कोकम",  note: "Sour, dark and red like the fruit.",       ground: "#7a0d31", deep: "#560722", word: "#ff9db2", ink: "#fff0ea", caps: [["#f5e6d8", "#8a1238"], ["#a81c48", "#ffdcd6"], ["#f2a51a", "#5c1020"]], body: "#8f1a3f", metal: "#d99a5b" },
  haldi:   { name: "Haldi",   hindi: "हल्दी", note: "Turmeric yellow, straight from the tin.",  ground: "#f3a90a", deep: "#d98d00", word: "#8c3a00", ink: "#2c1300", caps: [["#fff5dc", "#9a4a00"], ["#4a2a16", "#ffcb52"], ["#d43f26", "#fff0d8"]], body: "#e9b13c", metal: "#7d4b2a" },
  neel:    { name: "Neel",    hindi: "नील",   note: "Indigo, the blue that built a trade.",      ground: "#1d2f9e", deep: "#121f73", word: "#93adff", ink: "#eef1ff", caps: [["#e8ebf5", "#1d2f9e"], ["#17257f", "#c5d2ff"], ["#ff7a3a", "#3a1200"]], body: "#2539ad", metal: "#c3cadd" },
  mehendi: { name: "Mehendi", hindi: "मेहंदी", note: "Henna leaf, before the paste dries.",       ground: "#36532a", deep: "#243b1b", word: "#b5d27f", ink: "#f4f5e2", caps: [["#eceacf", "#36532a"], ["#48682f", "#e6efbf"], ["#cf4f22", "#fff0dc"]], body: "#4a6a37", metal: "#c99a55" }
};

/* Four switches. curve: [millimetres pressed, grams of force]. Sample figures. */
const SWITCHES = {
  ge:  { name: "Ge", feel: "Soft", stem: "#b8a4dc", text: "Damped and quiet, like fingertips on a cushion. For late nights and shared rooms.", curve: [[0, 0], [.15, 26], [2, 36], [3.2, 46], [3.6, 66]], actuation: 2, sound: { tone: 150, cut: 640, snap: 0, length: .1, attack: .007, level: .62 } },
  dha: { name: "Dha", feel: "Linear", stem: "#d63a4a", text: "Smooth all the way down. A deep, soft knock.", curve: [[0, 0], [.15, 34], [2, 45], [3.4, 56], [3.6, 82]], actuation: 2, sound: { tone: 118, cut: 900, snap: 0, length: .075 } },
  tin: { name: "Tin", feel: "Tactile", stem: "#e0962a", text: "A small bump tells your finger the key has registered.", curve: [[0, 0], [.15, 36], [.9, 60], [1.7, 41], [2.2, 46], [3.4, 60], [3.6, 84]], actuation: 1.9, sound: { tone: 165, cut: 1700, snap: .18, length: .06 } },
  ta:  { name: "Ta",  feel: "Clicky", stem: "#3f7fd0", text: "Bump and click together. The whole room will know.", curve: [[0, 0], [.15, 38], [1.2, 66], [1.75, 38], [2.2, 44], [3.4, 60], [3.6, 86]], actuation: 1.8, sound: { tone: 210, cut: 2600, snap: 1, length: .045 } }
};

// The parts, from top to bottom, as they come apart on the page.
const LAYERS = [
  { id: "caps", name: "Keycaps", text: "Thick PBT plastic. The letters are dyed into it, so they never rub off." },
  { id: "switches", name: "Switches", text: "83 of them, and each one pulls out by hand. No soldering." },
  { id: "plate", name: "Plate", text: "A thin metal sheet that holds every switch in line." },
  { id: "foam", name: "Foam", text: "Fills the hollow space, which turns a rattle into a knock." },
  { id: "board", name: "Circuit board", text: "Reads every key a thousand times a second." },
  { id: "body", name: "Body", text: "One block of aluminium, 1.6 kg, so it stays where you put it." }
];

const PRICE = 5999, PRICE_HINDI = 500;
const rupees = n => "₹" + n.toLocaleString("en-IN");
