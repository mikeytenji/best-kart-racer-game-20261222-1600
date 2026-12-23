// Keyboard and mouse control: arrows/WASD drive, Space or Shift drifts,
// E or Enter fires the item, holding the mouse accelerates and steers toward
// the pointer side, clicking the item slot uses the item.

export class InputState {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseDown = false;
    this.mouseX = 640;
    this.mouseY = 360;
    this.clicked = null;
    this.itemPressed = false;
    this.anyGesture = false;
    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
      if (!event.repeat && (key === 'e' || key === 'enter')) this.itemPressed = true;
      this.keys.add(key);
      this.anyGesture = true;
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    const toGameCoords = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) / rect.width * 1280,
        y: (event.clientY - rect.top) / rect.height * 720,
      };
    };
    canvas.addEventListener('pointermove', (event) => {
      const p = toGameCoords(event);
      this.mouseX = p.x;
      this.mouseY = p.y;
    });
    canvas.addEventListener('pointerdown', (event) => {
      const p = toGameCoords(event);
      this.mouseX = p.x;
      this.mouseY = p.y;
      this.mouseDown = true;
      this.clicked = p;
      this.anyGesture = true;
      // Clicking the item slot (bottom-left) fires the item.
      if (p.x < 110 && p.y > 720 - 120) this.itemPressed = true;
    });
    window.addEventListener('pointerup', () => { this.mouseDown = false; });
  }

  down(...names) {
    return names.some((name) => this.keys.has(name));
  }

  consumeClick() {
    const click = this.clicked;
    this.clicked = null;
    return click;
  }

  consumeItemPress() {
    const pressed = this.itemPressed;
    this.itemPressed = false;
    return pressed;
  }

  drivingControl() {
    let throttle = 0;
    let brake = 0;
    let steer = 0;
    if (this.down('arrowup', 'w')) throttle = 1;
    if (this.down('arrowdown', 's')) brake = 1;
    if (this.down('arrowleft', 'a')) steer -= 1;
    if (this.down('arrowright', 'd')) steer += 1;
    const drift = this.down(' ', 'shift');
    if (this.mouseDown && !(this.mouseX < 110 && this.mouseY > 720 - 120)) {
      throttle = 1;
      const offset = (this.mouseX - 640) / 340;
      if (Math.abs(offset) > 0.12) steer = Math.max(-1, Math.min(1, offset));
    }
    return { throttle, brake, steer, drift };
  }
}
