(() => {
  let changed = false;
  function render(data) {
    const root = document.documentElement;
    if (!root) return;
    const saved = studio.clean(data);
    const prefs = saved.paused ? studio.initial : saved;
    if (typeof oceanTheme === 'function') oceanTheme(prefs.ocean);
    for (const key of ['width', 'size']) {
      const name = '--uistudio-' + key;
      if (prefs[key]) root.style.setProperty(name, prefs[key] + 'px');
      else root.style.removeProperty(name);
      root.toggleAttribute('data-uistudio-' + key, !!prefs[key]);
    }
    root.toggleAttribute('data-uistudio-compact', prefs.compact);
    if (prefs.tone === 'native') root.removeAttribute('data-uistudio-tone');
    else root.setAttribute('data-uistudio-tone', prefs.tone);
  }
  function start() {
    chrome.storage.onChanged.addListener((delta, area) => {
      if (area === 'local' && delta.reader) {
        changed = true;
        render(delta.reader.newValue);
      }
    });
    chrome.storage.local.get('reader').then(({reader}) => {
      if (!changed) render(reader);
    });
  }
  if (document.documentElement) start();
  else document.addEventListener('DOMContentLoaded', start, {once:true});
})();
