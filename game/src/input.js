// Soccer Showdown — input: keyboard (WASD / arrows, Space, Shift, P, R,
// Enter, M) and mouse clicks, mapped from canvas pixels to game pixels.

export class Input {
  constructor(canvas, toGameCoords) {
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since the last consume
    this.moveX = 0;
    this.moveY = 0;
    this.sprint = false;
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this.toGameCoords = toGameCoords;

    window.addEventListener('keydown', (event) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        this.keys.add(key);
        this.pressed.add(key);
      }
    });
    window.addEventListener('keyup', (event) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      this.keys.delete(key);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.down = false;
    });

    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const p = this.toGameCoords(event.clientX - rect.left, event.clientY - rect.top);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.down = true;
      this.mouse.clicked = true;
    });
    window.addEventListener('pointerup', () => {
      this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  // Call once per frame: folds the held keys into a movement vector.
  poll() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('w') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('s') || this.keys.has('ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    this.moveX = x;
    this.moveY = y;
    this.sprint = this.keys.has('Shift');
  }

  // True once for each physical press; consumed after the frame reads it.
  wasPressed(key) {
    return this.pressed.has(key);
  }

  consumePressed() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
