'use strict';
// Format kode: F<phase>-<nomor>. Muat file ini paling awal.
window.AppError = (() => {
  const CODES = {
    'F1-001': 'File CSS/JS gagal dimuat. Cek nama folder dan file (huruf besar/kecil berpengaruh).',
    'F1-002': 'Kesalahan JavaScript. Kirim seluruh pesan ini.',
    'F1-003': 'Elemen halaman tidak ditemukan. Cek id di index.html.',
    'F1-004': 'Browser tidak mendukung fitur wajib. Perbarui browser.'
  };
  function show(code, detail = '') {
    const box = document.getElementById('error-box');
    const text = `[${code}] ${CODES[code] || 'Error tidak dikenal.'}${detail ? '\n' + detail : ''}`;
    console.error(text);
    if (!box) return;
    box.textContent = text; // textContent: aman dari XSS
    box.hidden = false;
  }
  window.addEventListener('error', (e) => {
    const el = e.target;
    if (el && el !== window) {
      show('F1-001', el.getAttribute('src') || el.getAttribute('href') || el.tagName);
    } else {
      const file = (e.filename || '').split('/').pop();
      show('F1-002', `${e.message} (${file}:${e.lineno})`);
    }
  }, true);
  window.addEventListener('unhandledrejection', (e) => show('F1-002', String(e.reason)));
  // CSS dimuat sebelum listener ini ada, jadi diperiksa ulang setelah load.
  window.addEventListener('load', () => {
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent');
    if (!accent.trim()) show('F1-001', 'css/styles.css');
  });
  return { show, CODES };
})();
