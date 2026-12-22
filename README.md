# Taal

**A product page you can type on.** Taal is a fictional mechanical keyboard with English and Devanagari on the same keys. Press a key on your real keyboard and the 3D one moves, makes a sound, sends a ripple across the page and prints the letter in giant type.

**Live site: https://dhanushfx.github.io/taal/**

![The Taal keyboard in front of the word TAAL in giant pink letters](img/preview.jpg)

## What you can do

- **Type in two scripts.** Switch to Hindi and your keys follow InScript, India's standard Devanagari layout.
- **Change the colour.** Kokum, Haldi, Neel and Mehendi each repaint the keyboard and the whole page.
- **Take it apart.** Scroll, and the keyboard separates into its six layers.
- **Hear four switches.** Soft, linear, tactile and clicky, named after tabla strokes. Every sound is made by code.
- **Test your typing.** One line, timed from your first key.
- **Build and order one.** Pick a colour, switch and print. The bag remembers your choice after a refresh.

| Typing in Devanagari | Taken apart | Building one |
|---|---|---|
| ![The word namaste in Devanagari behind a yellow keyboard](img/devanagari.jpg) | ![The keyboard separated into six layers](img/parts.jpg) | ![The order form beside a green keyboard](img/order.jpg) |

## Why I made it

Most shop pages show a product and ask you to imagine using it. A keyboard is something you touch and hear, so this page lets you do both before you scroll. The name means rhythm, and everything follows from that: the switches are named after tabla strokes, and the background answers your typing.

## Built with

HTML, CSS and plain JavaScript, with [Three.js](https://threejs.org) for the 3D and the Web Audio API for sound. There is no framework, build step or audio file. Concept and direction by Dhanush Chowke, built with help from Claude.

**Run it yourself:** download the code and double-click `index.html`. It needs no internet and no install.

## Files

| File | What it does |
|---|---|
| `index.html` | Structure: hero, parts, switches, typing test, order form, bag |
| `css/style.css` | Layout and the five colour variables that flood the page |
| `js/data.js` | Key layout, colours, switches, prices |
| `js/keyboard.js` | Builds and draws the 3D keyboard (Three.js) |
| `js/backdrop.js` | The field of tiny keys behind everything, and its ripples |
| `js/sound.js` | Makes every key sound with code. There are no audio files |
| `js/app.js` | Connects typing, scrolling, buttons, form and bag |

## How it works

1. **Typing.** A `keydown` event gives a key code, such as `KeyA`. The same code presses the 3D key, plays the sound and adds the letter to the giant word.
2. **Devanagari.** `INSCRIPT` in `data.js` maps each key to its Devanagari letter, using India's standard layout. The browser joins the letters correctly.
3. **Key movement.** Each key is a small spring: it is pulled to "down" or "up" and slowed by friction, 60 or more times a second.
4. **Colour.** `setColour()` writes five CSS variables and tells the 3D scene the new colours. Both fade together.
5. **Scrolling.** `poses()` is a list of positions for the keyboard. `onScroll()` blends between the two nearest ones.
6. **Sound.** A press mixes a low knock, a burst of filtered noise and, for clicky switches, a sharp click. Wide keys sound lower. The soft switch, Ge, starts more slowly, cuts the high notes and plays quieter.
7. **Background.** Two slow sine waves set the size of every dot. A key press adds a ring that grows from that key's place on the screen and fades in two seconds.
8. **Bag.** Saved in `localStorage`, so it is still there after a refresh.

## Quality choices

- Phone, tablet and desktop layouts
- Buttons, form and bag work with the keyboard; focus is visible
- Respects the "reduce motion" setting, and sound can be switched off
- 3D quality drops by itself on slow computers

## Credits

Three.js (MIT licence). Khand and Hind typefaces by Indian Type Foundry (SIL Open Font License).
Taal is a concept, not a real product. Prices and specifications are samples.
