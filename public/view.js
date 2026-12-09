const $ = (s) => document.querySelector(s);
const D = new TextDecoder();
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const id = location.pathname.split('/')[2] || '', hk = location.hash.slice(1);
history.replaceState(null, '', location.pathname);

const show = (n) => ['ld', 'gate', 'gone', 'app'].forEach((i) => ($('#' + i).hidden = i !== n));
const gone = (t, p) => {
  show('gone'); $('#wm').hidden = true;
  $('#gt').textContent = t || 'This link has expired';
  $('#gp').textContent = p || 'It timed out or was already opened. Please ask the sender for a new link.';
};
const loadScript = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });

const stamp = (x, w, h) => {
  x.save(); x.globalAlpha = 0.09; x.fillStyle = '#888'; x.font = `${Math.max(14, w / 38)}px sans-serif`; x.rotate(-0.42);
  const t = 'Confidential · ' + new Date().toLocaleString(), step = x.measureText(t).width + 60;
  for (let y = -h; y < h * 1.5; y += 90) for (let i = -w; i < w * 1.5; i += step) x.fillText(t, i + ((y / 90) % 2) * 80, y);
  x.restore();
};
const mk = (w, h) => {
  const c = document.createElement('canvas'), d = devicePixelRatio || 1;
  c.width = Math.round(w * d); c.height = Math.round(h * d); c.style.width = w + 'px'; c.style.height = h + 'px';
  const x = c.getContext('2d'); x.scale(d, d); $('#cv').append(c);
  return [x, d];
};

async function render(head, data) {
  const W = Math.min($('#cv').clientWidth || 600, 900);
  if (head.t === 'text/plain') {
    const f = '16px -apple-system,Segoe UI,sans-serif', pad = 22, lh = 25, lines = [];
    const m = document.createElement('canvas').getContext('2d'); m.font = f;
    D.decode(data).split('\n').forEach((para) => {
      let l = '';
      para.split(' ').forEach((wd) => { const n = l ? l + ' ' + wd : wd; if (m.measureText(n).width > W - pad * 2 && l) { lines.push(l); l = wd; } else l = n; });
      lines.push(l);
    });
    const H = Math.max(120, lines.length * lh + pad * 2), [x] = mk(W, H);
    x.fillStyle = '#111'; x.fillRect(0, 0, W, H); x.fillStyle = '#eee'; x.font = f; x.textBaseline = 'top';
    lines.forEach((l, i) => x.fillText(l, pad, pad + i * lh));
    stamp(x, W, H);
  } else if (head.t === 'application/pdf') {
    await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
    const wk = await (await fetch('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js')).text();
    pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([wk], { type: 'text/javascript' }));
    const pdf = await pdfjsLib.getDocument({ data }).promise;
    for (let i = 1; i <= pdf.numPages; i++) {
      const pg = await pdf.getPage(i), v = pg.getViewport({ scale: 1 }), s = W / v.width, [x, d] = mk(W, v.height * s);
      await pg.render({ canvasContext: x, viewport: pg.getViewport({ scale: s * d }), transform: [1 / d, 0, 0, 1 / d, 0, 0] }).promise;
      stamp(x, W, v.height * s);
    }
  } else {
    const b = await createImageBitmap(new Blob([data], { type: head.t }));
    const H = b.height * (W / b.width), [x] = mk(W, H);
    x.drawImage(b, 0, 0, W, H); stamp(x, W, H);
  }
}

function start(exp) {
  const tick = () => {
    const left = exp - Date.now();
    if (left <= 0) { $('#cv').innerHTML = ''; return gone(); }
    const s = Math.ceil(left / 1000), h = Math.floor(s / 3600);
    $('#tm').textContent = (h ? h + ':' : '') + String(Math.floor((s % 3600) / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    $('#wm div').textContent = ('Confidential · ' + new Date().toLocaleString() + ' — ').repeat(90);
    setTimeout(tick, 1000);
  };
  tick();
}

/* protections */
['contextmenu', 'selectstart', 'dragstart', 'copy', 'cut'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && ['p', 's', 'c', 'a', 'u'].includes(e.key.toLowerCase())) e.preventDefault(); });
const blur = () => $('#cv').classList.add('bl'), focus = () => { if (document.hasFocus() && !document.hidden) $('#cv').classList.remove('bl'); };
addEventListener('blur', blur); addEventListener('focus', focus);
document.addEventListener('visibilitychange', () => (document.hidden ? blur() : focus()));

(async () => {
  let m;
  try { const r = await fetch('/api/meta/' + id); if (!r.ok) throw 0; m = await r.json(); } catch { return gone(); }
  let k;
  try { k = unb64(hk); if (k.length !== 32) throw 0; } catch { return gone('This link is incomplete', 'Please open the full link exactly as it was sent to you.'); }
  show('gate');
  $('#gn').textContent = m.once ? 'This file can be opened only once. It is destroyed right after you view it.' : 'View-only. Download, print and copy are disabled.';
  $('#open').onclick = async () => {
    const b = $('#open'); b.disabled = true; b.textContent = 'Opening…';
    try {
      const r = await fetch('/api/blob/' + id);
      if (!r.ok) return gone();
      const key = await crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['decrypt']);
      const d = new Uint8Array(await r.arrayBuffer());
      const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, key, d.slice(12)));
      const hl = new DataView(plain.buffer).getUint32(0);
      const head = JSON.parse(D.decode(plain.slice(4, 4 + hl)));
      show('app'); $('#wm').hidden = false;
      await render(head, plain.slice(4 + hl));
      start(m.exp);
    } catch { gone('Could not open this file', 'Something went wrong while decrypting it.'); }
  };
})();
