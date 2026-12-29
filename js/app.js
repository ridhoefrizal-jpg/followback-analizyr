'use strict';
(() => {
  const VIEWS = ['import', 'dashboard', 'lists', 'history'];

  function render() {
    const hash = location.hash.slice(1);
    const active = VIEWS.includes(hash) ? hash : VIEWS[0];
    for (const name of VIEWS) {
      const section = document.getElementById(`view-${name}`);
      const link = document.querySelector(`nav a[href="#${name}"]`);
      if (!section || !link) return AppError.show('F1-003', name);
      section.hidden = name !== active;
      if (name === active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  const missing = ['File', 'Set', 'indexedDB'].filter((f) => !(f in window));
  if (missing.length) AppError.show('F1-004', missing.join(', '));
  window.addEventListener('hashchange', render);
  render();
})();
