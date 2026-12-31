'use strict';
(() => {
  AppError.CODES['F4-001'] = 'Dashboard gagal ditampilkan. Kirim seluruh pesan ini.';

  const make = (tag, text, parent) => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.appendChild(el);
    return el;
  };

  function render() {
    if (location.hash !== '#dashboard') return;
    try {
      const view = document.getElementById('view-dashboard');
      view.replaceChildren();
      make('h2', 'Dashboard', view);
      const data = window.AppData;
      if (!data) return void make('p', 'Belum ada data. Proses data di menu Impor.', view);
      const r = window.analyze(data.followers, data.following);
      const stats = [
        ['Total followers', data.followers.size, data.followers.size],
        ['Total following', data.following.size, data.following.size],
        ['Not following back', r.notFollowingBack.length, data.following.size],
        ['Fans', r.fans.length, data.followers.size],
        ['Mutual', r.mutual.length, data.following.size]
      ];
      stats.forEach(([label, value, total], i) => {
        const percent = i > 1 ? ` (${Math.round((value / total) * 100)}% dari ${i === 3 ? 'followers' : 'following'})` : '';
        const row = make('div', '', view);
        row.className = 'stat';
        make('span', label + percent, row);
        make('strong', value.toLocaleString('id-ID'), row);
        if (i > 1) {
          const bar = make('progress', '', row);
          bar.max = total;
          bar.value = value;
          bar.setAttribute('aria-label', label);
        }
      });
    } catch (e) {
      AppError.show('F4-001', e.message);
    }
  }

  window.addEventListener('hashchange', render);
  render();
})();
