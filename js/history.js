'use strict';
(() => {
  Object.assign(AppError.CODES, {
    'F5-001': 'Penyimpanan lokal gagal. Jangan pakai mode privat.',
    'F5-002': 'Pilih dua riwayat yang berbeda.'
  });

  const open = () => new Promise((ok, no) => {
    const req = indexedDB.open('followback', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('snapshots', { keyPath: 'id', autoIncrement: true });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });

  async function run(mode, action) {
    const db = await open();
    return new Promise((ok, no) => {
      const tx = db.transaction('snapshots', mode);
      const req = action(tx.objectStore('snapshots'));
      tx.oncomplete = () => { db.close(); ok(req.result); };
      tx.onerror = tx.onabort = () => { db.close(); no(tx.error); };
    });
  }

  function compare(a, b) {
    const minus = (x, y) => { const s = new Set(y); return x.filter((u) => !s.has(u)); };
    const back = (s) => window.analyze(new Set(s.followers), new Set(s.following)).notFollowingBack;
    return {
      newFollowers: minus(b.followers, a.followers),
      lostFollowers: minus(a.followers, b.followers),
      newNotBack: minus(back(b), back(a)),
      followersDiff: b.followers.length - a.followers.length,
      followingDiff: b.following.length - a.following.length
    };
  }

  const make = (tag, text, parent) => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.appendChild(el);
    return el;
  };
  const button = (text, parent, action) => {
    const el = make('button', text, parent);
    el.type = 'button';
    el.addEventListener('click', async () => {
      document.getElementById('error-box').hidden = true;
      try { await action(el); } catch (e) { AppError.show('F5-001', e && e.message); }
    });
    return el;
  };
  const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  async function render() {
    if (location.hash !== '#history') return;
    try {
      const items = (await run('readonly', (s) => s.getAll()))
        .sort((x, y) => x.takenAt.localeCompare(y.takenAt) || x.id - y.id);
      const view = document.getElementById('view-history');
      view.replaceChildren();
      make('h2', 'Riwayat', view);

      const data = window.AppData;
      if (data) {
        make('label', 'Tanggal data diambil (tanggal ekspor)', view);
        const date = make('input', '', view);
        date.type = 'date';
        date.value = today();
        button('Simpan analisis ini', view, async (el) => {
          el.disabled = true;
          await run('readwrite', (s) => s.add({
            takenAt: date.value || today(),
            followers: [...data.followers],
            following: [...data.following]
          }));
          await render();
        });
      } else make('p', 'Untuk menyimpan, proses data dulu di menu Impor.', view);

      if (!items.length) return void make('p', 'Belum ada riwayat.', view);
      for (const s of items) {
        const r = window.analyze(new Set(s.followers), new Set(s.following));
        make('p', `${s.takenAt}: followers ${s.followers.length}, following ${s.following.length}, ` +
          `tidak follow balik ${r.notFollowingBack.length}, fans ${r.fans.length}, mutual ${r.mutual.length}`, view);
      }

      if (items.length > 1) {
        const picker = (label, index) => {
          make('label', label, view);
          const select = make('select', '', view);
          items.forEach((s, i) => {
            const option = make('option', `${s.takenAt} (#${s.id})`, select);
            option.value = String(i);
          });
          select.value = String(index);
          return select;
        };
        const from = picker('Data lama', items.length - 2);
        const to = picker('Data baru', items.length - 1);
        let result;
        button('Bandingkan', view, () => {
          if (from.value === to.value) return AppError.show('F5-002');
          const [i, j] = [Number(from.value), Number(to.value)].sort((x, y) => x - y);
          const d = compare(items[i], items[j]);
          result.replaceChildren();
          make('p', `${items[i].takenAt} ke ${items[j].takenAt}. Perubahan followers: ${d.followersDiff}, following: ${d.followingDiff}.`, result);
          for (const [title, names] of [['Follower baru', d.newFollowers], ['Tidak lagi mengikuti', d.lostFollowers], ['Baru tidak follow balik', d.newNotBack]]) {
            const box = make('details', '', result);
            make('summary', `${title} (${names.length})`, box);
            const list = make('ul', '', box);
            for (const name of names) make('li', name, list);
          }
        });
        result = make('div', '', view);
      }

      let armed = false;
      button('Hapus semua riwayat', view, async (el) => {
        if (!armed) { armed = true; el.textContent = 'Ketuk lagi untuk menghapus permanen'; return; }
        await run('readwrite', (s) => s.clear());
        location.hash = 'import';
        location.reload();
      });
    } catch (e) {
      AppError.show('F5-001', e && e.message);
    }
  }

  window.addEventListener('hashchange', render);
  render();
})();
