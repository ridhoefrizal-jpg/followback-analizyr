'use strict';
(() => {
  AppError.CODES['F3-001'] = 'Analisis gagal. Kirim seluruh pesan ini.';

  function analyze(followers, following) {
    const only = (a, b) => [...a].filter((u) => !b.has(u)).sort();
    return {
      notFollowingBack: only(following, followers),
      fans: only(followers, following),
      mutual: [...following].filter((u) => followers.has(u)).sort()
    };
  }

  const make = (tag, text, parent) => {
    const el = document.createElement(tag);
    el.textContent = text; // textContent: aman dari XSS
    parent.appendChild(el);
    return el;
  };

  function render() {
    if (location.hash !== '#lists') return;
    try {
      const view = document.getElementById('view-lists');
      view.replaceChildren();
      make('h2', 'Daftar akun', view);
      const data = window.AppData;
      if (!data) return void make('p', 'Belum ada data. Proses data di menu Impor.', view);
      const r = analyze(data.followers, data.following);
      const groups = [['Not following back', r.notFollowingBack], ['Fans', r.fans], ['Mutual', r.mutual]];
      for (const [title, names] of groups) {
        const box = make('details', '', view);
        make('summary', `${title} (${names.length})`, box);
        const list = make('ul', '', box);
        for (const name of names) make('li', name, list);
      }
    } catch (e) {
      AppError.show('F3-001', e.message);
    }
  }

  window.analyze = analyze;
  window.addEventListener('hashchange', render);
  render();
})();
