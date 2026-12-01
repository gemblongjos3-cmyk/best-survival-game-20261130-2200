// Keyboard + mouse input, no DOM reads besides listeners.
// Exposes a snapshot each frame: axes, pressed edges, aim point.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouseX = 0, mouseY = 0, mouseClicked = false;

  const onKeyDown = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  };
  const onKeyUp = (e) => keys.delete(e.code);
  const onMouseMove = (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = e.clientX - r.left; mouseY = e.clientY - r.top;
  };
  const onMouseDown = (e) => { onMouseMove(e); mouseClicked = true; };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    axis() {
      let x = 0, y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    },
    wasPressed(code) { return pressed.has(code); },
    attackHeld() { return keys.has('Space'); },
    mouse() { return { x: mouseX, y: mouseY, clicked: mouseClicked }; },
    endFrame() { pressed.clear(); mouseClicked = false; },
  };
}
