// Some iPadOS releases ignore manipulation for double-tap zoom. Cancel only
// nearby consecutive single-finger taps; retain scrolling, pinch and form input.
export function installDoubleTapGuard(surface) {
  let previous = null, start = null, multiTouch = false;
  surface.addEventListener('touchstart', event => {
    if (event.touches.length !== 1) { multiTouch = true; previous = null; start = null; return; }
    multiTouch = false;
    const touch = event.touches[0];
    start = { x: touch.clientX, y: touch.clientY };
  }, { passive: true, capture: true });
  surface.addEventListener('touchend', event => {
    if (multiTouch || event.touches.length || event.changedTouches.length !== 1 || !start) { previous = null; return; }
    const target = event.target;
    if (target instanceof Element && target.closest('input,select,textarea,[contenteditable="true"]')) { previous = null; return; }
    const touch = event.changedTouches[0], now = performance.now();
    if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 14) { previous = null; return; }
    if (previous && now - previous.time < 400 && Math.hypot(touch.clientX - previous.x, touch.clientY - previous.y) < 30) {
      if (event.cancelable) event.preventDefault();
      previous = null;
    } else previous = { time: now, x: touch.clientX, y: touch.clientY };
    start = null;
  }, { passive: false, capture: true });
  surface.addEventListener('touchcancel', () => { previous = null; start = null; multiTouch = false; }, { passive: true });
  surface.addEventListener('dblclick', event => {
    if (!(event.target instanceof Element) || !event.target.closest('input,select,textarea,[contenteditable="true"]')) event.preventDefault();
  });
}
