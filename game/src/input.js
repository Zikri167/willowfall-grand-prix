// Keyboard (WASD / arrows / Shift drift / Space item / P pause / R restart /
// M mute) plus on-screen touch-and-mouse buttons registered by the HUD.
export const Input = {
  keys: new Set(), touch: {}, pressed: new Set(),
  attach(canvas, onPointer) {
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => { this.keys.clear(); this.touch = {}; });
    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
    };
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); onPointer('down', pos(e), e.pointerId); });
    canvas.addEventListener('pointerup', (e) => onPointer('up', pos(e), e.pointerId));
    canvas.addEventListener('pointercancel', (e) => onPointer('up', pos(e), e.pointerId));
  },
  down(...names) { return names.some((n) => this.keys.has(n) || this.touch[n]); },
  control() {
    return {
      steer: (this.down('a', 'arrowleft', 'left') ? -1 : 0) + (this.down('d', 'arrowright', 'right') ? 1 : 0),
      gas: this.down('w', 'arrowup', 'gas'),
      brake: this.down('s', 'arrowdown', 'brake'),
      drift: this.down('shift', 'drift'),
      item: this.down(' ', 'item'),
    };
  },
  takePressed(k) { const had = this.pressed.has(k); this.pressed.delete(k); return had; },
  endFrame() { this.pressed.clear(); },
};
