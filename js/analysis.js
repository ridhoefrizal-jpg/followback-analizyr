'use strict';
(() => {
  Object.assign(AppError.CODES, {
    'F3-001': 'Analisis gagal. Kirim seluruh pesan ini.',
    'F6-001': 'Gagal menyalin. Buka halaman di Safari atau Chrome.',
    'F6-002': 'Tidak ada username untuk disalin atau diekspor.'
  });

  function analyze(followers, following) {
    const only = (a, b) => [...a].filter((u) => !b.has(u)).sort();
    return {
      notFollowingBack: only(following, followers),
      fans: only(followers, following),
      mutual: [...following].filter((u) => followers.has(u)).sort()
    };
  }

  const GROUPS = { notFollowingBack: 'Not following back', fans: 'Fans', mutual: 'Mutual' };
  const toCsv = (names, status) => 'username,status,profil\r\n' +
    names.map((n) => `${n},${status},https://www.instagram.com/${n}/`).join('\r\n');

  const make = (tag, text, parent) => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.appendChild(el);
    return el;
  };
  const button = (text, parent, action) => {
    const el = make('button', text, parent);
    el.type = 'button';
    el.addEventListener('click', () => action(el));
    return el;
  };

  async function copy(names, el) {
    if (!names.length) return AppError.show('F6-002');
    try {
      await navigator.clipboard.writeText(names.join('\n'));
      el.textContent = `Tersalin (${names.length})`;
    } catch (e) {
      AppError.show('F6-001', e.message);
    }
  }

  function render() {
    if (location.hash !== '#lists') return;
    try {
      const view = document.getElementById('view-lists');
      view.replaceChildren();
      make('h2', 'Daftar akun', view);
      const data = window.AppData;
      if (!data) return void make('p', 'Belum ada data. Proses data di menu Impor.', view);
      const result = analyze(data.followers, data.following);
      const selected = new Set();
      let shown = [];
      let limit = 100;

      const select = (options) => {
        const el = make('select', '', view);
        for (const [value, label] of options) make('option', label, el).value = value;
        el.value = options[0][0];
        return el;
      };
      const group = select(Object.entries(GROUPS).map(([k, label]) => [k, `${label} (${result[k].length})`]));
      const search = make('input', '', view);
      search.type = 'search';
      search.placeholder = 'Cari username';
      search.autocapitalize = 'off';
      const order = select([['az', 'Urut A–Z'], ['za', 'Urut Z–A']]);

      button('Salin terpilih', view, (el) => copy(shown.filter((n) => selected.has(n)), el));
      button('Salin semua hasil', view, (el) => copy(shown, el));
      button('Export CSV', view, () => {
        if (!shown.length) return AppError.show('F6-002');
        const url = URL.createObjectURL(new Blob([toCsv(shown, GROUPS[group.value])], { type: 'text/csv' }));
        const a = make('a', '', view);
        a.href = url;
        a.download = `${group.value}.csv`;
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });

      const info = make('p', '', view);
      const list = make('ul', '', view);
      const more = button('Tampilkan lebih banyak', view, () => { limit += 100; draw(); });

      function draw() {
        const query = search.value.trim().replace(/^@/, '').toLowerCase();
        shown = result[group.value].filter((n) => n.includes(query));
        if (order.value === 'za') shown.reverse();
        info.textContent = `${shown.length} akun, status: ${GROUPS[group.value]}`;
        more.hidden = shown.length <= limit;
        list.replaceChildren();
        for (const name of shown.slice(0, limit)) {
          const row = make('li', '', list);
          const label = make('label', '', row);
          const box = make('input', '', label);
          box.type = 'checkbox';
          box.checked = selected.has(name);
          box.addEventListener('change', () => (box.checked ? selected.add(name) : selected.delete(name)));
          make('span', name, label);
          button('Salin', row, (el) => copy([name], el));
          const link = make('a', 'Buka', row);
          link.href = `https://www.instagram.com/${name}/`;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
        }
      }
      const reset = () => { selected.clear(); limit = 100; draw(); };
      group.addEventListener('change', reset);
      search.addEventListener('input', () => { limit = 100; draw(); });
      order.addEventListener('change', draw);
      draw();
    } catch (e) {
      AppError.show('F3-001', e.message);
    }
  }

  window.analyze = analyze;
  window.toCsv = toCsv;
  window.addEventListener('hashchange', render);
  render();
})();
