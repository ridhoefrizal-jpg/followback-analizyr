'use strict';
(() => {
  Object.assign(AppError.CODES, {
    'F2-001': 'File terlalu besar.',
    'F2-002': 'Data followers tidak ditemukan. Pilih ZIP atau followers_1.json.',
    'F2-003': 'Data following tidak ditemukan. Pilih ZIP atau following.json.',
    'F2-004': 'ZIP rusak atau tidak didukung. Unduh ulang ekspor Instagram.',
    'F2-005': 'JSON tidak valid.',
    'F2-006': 'Ekspor berformat HTML. Minta ulang ekspor dengan format JSON.',
    'F2-007': 'Browser tidak bisa membuka ZIP. Perbarui Chrome.',
    'F2-008': 'Tidak ada username yang terbaca dari data ini.'
  });
  const MAX_ZIP = 500 * 1024 * 1024;
  const MAX_JSON = 20 * 1024 * 1024;
  const fail = (code, detail) => { throw Object.assign(new Error(detail || code), { code, detail }); };

  const kindOf = (path) => {
    const m = path.split('/').pop().toLowerCase().match(/^(followers|following)(_\d+)?( ?\(\d+\))?\.(json|html)$/);
    return m && { kind: m[1], ext: m[4] };
  };

  async function inflate(blob) {
    if (!('DecompressionStream' in window)) fail('F2-007');
    const reader = blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const parts = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new Blob(parts);
      size += value.length;
      if (size > MAX_JSON) fail('F2-001', 'Isi ZIP melebihi 20 MB per file.');
      parts.push(value);
    }
  }

  // Hanya membaca daftar isi ZIP dan file yang dibutuhkan, bukan seluruh ZIP.
  async function readZip(file) {
    const view = async (from, len) => new DataView(await file.slice(from, from + len).arrayBuffer());
    const tailStart = Math.max(0, file.size - 65557);
    const tail = await view(tailStart, file.size - tailStart);
    let end = tail.byteLength - 22;
    while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) fail('F2-004');
    const count = tail.getUint16(end + 10, true);
    const dirSize = tail.getUint32(end + 12, true);
    const dirStart = tail.getUint32(end + 16, true);
    if (count === 0xffff || dirStart === 0xffffffff) fail('F2-004', 'Format ZIP64 belum didukung. Ekstrak lalu pilih file JSON-nya.');
    const dir = await view(dirStart, dirSize);
    const found = [];
    let html = false;
    for (let p = 0, i = 0; i < count; i++) {
      if (dir.getUint32(p, true) !== 0x02014b50) fail('F2-004');
      const method = dir.getUint16(p + 10, true);
      const packed = dir.getUint32(p + 20, true);
      const size = dir.getUint32(p + 24, true);
      const nameLen = dir.getUint16(p + 28, true);
      const local = dir.getUint32(p + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(dir.buffer, p + 46, nameLen));
      p += 46 + nameLen + dir.getUint16(p + 30, true) + dir.getUint16(p + 32, true);
      const info = kindOf(name);
      if (!info) continue;
      if (info.ext === 'html') { html = true; continue; }
      if (size > MAX_JSON) fail('F2-001', name);
      if (method !== 0 && method !== 8) fail('F2-004', name);
      const head = await view(local, 30);
      const start = local + 30 + head.getUint16(26, true) + head.getUint16(28, true);
      const blob = file.slice(start, start + packed);
      found.push({ kind: info.kind, name, text: await (method ? await inflate(blob) : blob).text() });
    }
    if (!found.length && html) fail('F2-006');
    return found;
  }

  function normalize(raw) {
    const name = String(raw).trim().replace(/^@/, '').toLowerCase();
    return /^[a-z0-9._]{1,30}$/.test(name) ? name : null;
  }

  function extract(text, name, kind) {
    let data;
    try { data = JSON.parse(text); } catch { fail('F2-005', name); }
    const list = Array.isArray(data) ? data : data && data['relationships_' + kind];
    if (!Array.isArray(list)) fail('F2-008', name);
    return list.map((item) => {
      const s = item?.string_list_data?.[0] || {};
      return s.value || item?.title || String(s.href || '').split('?')[0].replace(/\/+$/, '').split('/').pop();
    });
  }

  async function collect(files, manual) {
    const raw = { followers: [], following: [] };
    for (const file of files) {
      let entries;
      if (file.name.toLowerCase().endsWith('.zip')) {
        if (file.size > MAX_ZIP) fail('F2-001', 'Batas ZIP 500 MB.');
        entries = await readZip(file);
      } else {
        const info = kindOf(file.name);
        if (info?.ext === 'html') fail('F2-006');
        if (!info) fail('F2-008', 'Nama file harus followers_1.json atau following.json: ' + file.name);
        if (file.size > MAX_JSON) fail('F2-001', file.name);
        entries = [{ kind: info.kind, name: file.name, text: await file.text() }];
      }
      for (const e of entries) for (const u of extract(e.text, e.name, e.kind)) raw[e.kind].push(u);
    }
    const result = { skipped: 0, duplicates: 0 };
    for (const kind of ['followers', 'following']) {
      for (const u of manual[kind].split(/[\s,;]+/)) if (u) raw[kind].push(u);
      const set = new Set();
      for (const u of raw[kind]) {
        const n = normalize(u);
        if (!n) result.skipped++;
        else if (set.has(n)) result.duplicates++;
        else set.add(n);
      }
      result[kind] = set;
    }
    if (!result.followers.size) fail('F2-002');
    if (!result.following.size) fail('F2-003');
    return result;
  }

  const $ = (id) => document.getElementById(id);
  $('process').addEventListener('click', async () => {
    const button = $('process');
    const status = $('import-status');
    button.disabled = true;
    $('error-box').hidden = true;
    window.AppData = null;
    status.textContent = 'Membaca data…';
    try {
      const r = await collect($('files').files, { followers: $('m-followers').value, following: $('m-following').value });
      window.AppData = r;
      status.textContent = `Berhasil. Followers: ${r.followers.size}. Following: ${r.following.size}. Duplikat: ${r.duplicates}. Tidak valid: ${r.skipped}.`;
    } catch (e) {
      status.textContent = '';
      AppError.show(e.code || 'F1-002', e.code ? e.detail : e.message);
    } finally {
      button.disabled = false;
    }
  });
})();
