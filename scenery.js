(() => {
  const home = document.getElementById('view-spin');
  const sky = document.querySelector('.citadel');
  if (!home || !sky) return;

  const scenes = ['aether.webp', 'sky-tide.webp', 'sky-wood.webp', 'sky-rose.webp', 'sky-falls.webp'];
  const interval = 30 * 60 * 1000;
  const key = 'spinSaga.scenery.start';
  let start = Date.now();
  try {
    const saved = Number(localStorage.getItem(key));
    if (saved > 0 && saved <= start) start = saved;
    else localStorage.setItem(key, String(start));
  } catch { /* Use the current session when storage is unavailable. */ }

  let timer, pending;
  let current = 0;
  function update() {
    clearTimeout(timer);
    pending = null;
    if (home.hidden) {
      sky.style.removeProperty('--landscape');
      current = 0;
      return;
    }
    if (document.hidden) return;
    const elapsed = Math.max(0, Date.now() - start);
    const next = Math.floor(elapsed / interval) % scenes.length;
    timer = setTimeout(update, interval - elapsed % interval);
    if (current === next) return;

    // Keep the previous painting visible until its replacement is ready.
    const image = new Image();
    pending = image;
    image.onload = () => {
      if (pending !== image) return;
      sky.style.setProperty('--landscape', 'url(' + scenes[next] + ')');
      current = next;
      pending = null;
    };
    image.src = scenes[next];
  }
  new MutationObserver(update).observe(home, {attributes:true, attributeFilter:['hidden']});
  document.addEventListener('visibilitychange', update);
  update();
})();
