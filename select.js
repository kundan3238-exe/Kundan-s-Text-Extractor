(() => {
  if (document.getElementById('snip-text-veil')) return;
  const veil = document.createElement('div');
  veil.id = 'snip-text-veil';
  veil.style.cssText = 'position:fixed;inset:0;z-index:2147483647;cursor:crosshair;user-select:none';
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;border:2px solid #ff7a00;box-shadow:0 0 0 9999px rgba(0,0,0,.35)';
  veil.append(box);
  document.documentElement.append(veil);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    veil.animate([{ opacity: 0 }, { opacity: 1 }], 200);
    box.animate([{ borderColor: '#ff7a00' }, { borderColor: '#fff' }], { duration: 600, iterations: Infinity, direction: 'alternate' });
  }
  let start, rect;
  const close = () => { veil.remove(); removeEventListener('keydown', onKey, true); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', onKey, true);
  veil.onpointerdown = (e) => { start = e; veil.setPointerCapture(e.pointerId); };
  veil.onpointermove = (e) => {
    if (!start) return;
    rect = { x: Math.min(start.clientX, e.clientX), y: Math.min(start.clientY, e.clientY),
             w: Math.abs(e.clientX - start.clientX), h: Math.abs(e.clientY - start.clientY) };
    Object.assign(box.style, { left: rect.x + 'px', top: rect.y + 'px', width: rect.w + 'px', height: rect.h + 'px' });
  };
  veil.onpointerup = () => {
    const viewWidth = innerWidth;
    close();
    if (!rect || rect.w < 5 || rect.h < 5) return;
    // wait two frames so the overlay is not in the screenshot
    requestAnimationFrame(() => requestAnimationFrame(() =>
      chrome.runtime.sendMessage({ type: 'snip', rect, viewWidth })));
  };
})();
