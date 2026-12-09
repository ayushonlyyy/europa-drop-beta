const $ = (s) => document.querySelector(s);
const E = new TextEncoder();
let tab = 'file', link = '';
const err = (m) => { $('#er').textContent = m; $('#er').hidden = !m; };
const b64 = (u) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const setTab = (t) => {
  tab = t; err('');
  $('#tf').classList.toggle('on', t === 'file'); $('#tt').classList.toggle('on', t === 'text');
  $('#fb').hidden = t !== 'file'; $('#tx').hidden = t !== 'text';
};
$('#tf').onclick = () => setTab('file');
$('#tt').onclick = () => setTab('text');

$('#go').onclick = async () => {
  err('');
  let bytes, mime;
  if (tab === 'file') {
    const f = $('#f').files[0];
    if (!f) return err('Please choose a file first.');
    if (!/^image\/(png|jpe?g|webp|gif)$|^application\/pdf$/.test(f.type)) return err('Only images (PNG, JPG, WebP, GIF) or PDF files are supported.');
    if (f.size > 10 * 1048576) return err('This file is too large. The limit is 10 MB.');
    mime = f.type; bytes = new Uint8Array(await f.arrayBuffer());
  } else {
    const t = $('#tx').value.trim();
    if (!t) return err('Please paste some text first.');
    mime = 'text/plain'; bytes = E.encode(t);
  }
  const btn = $('#go'); btn.disabled = true; btn.textContent = 'Encrypting…';
  try {
    const h = E.encode(JSON.stringify({ t: mime }));
    const p = new Uint8Array(4 + h.length + bytes.length);
    new DataView(p.buffer).setUint32(0, h.length); p.set(h, 4); p.set(bytes, 4 + h.length);
    const k = crypto.getRandomValues(new Uint8Array(32));
    const key = await crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, p));
    const blob = new Uint8Array(12 + c.length); blob.set(iv); blob.set(c, 12);

    btn.textContent = 'Uploading…';
    const r = await fetch('/api/drop', { method: 'POST', headers: { 'x-ttl': $('#ex').value, 'x-once': $('#once').checked ? '1' : '0' }, body: blob });
    if (!r.ok) throw r.status;
    const { id, exp } = await r.json();
    link = `${location.origin}/v/${id}#${b64(k)}`;
    $('#lk').value = link;
    $('#xp').textContent = 'Expires at ' + new Date(exp).toLocaleString([], { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }) + ($('#once').checked ? ' · destroyed after first view' : '');
    $('#form').hidden = true; $('#res').hidden = false;
  } catch (e) {
    err(e === 413 ? 'This file is too large for the server.' : 'Upload failed. Please check your connection and try again.');
  }
  btn.disabled = false; btn.textContent = 'Create link';
};

$('#cp').onclick = async () => {
  try { await navigator.clipboard.writeText(link); } catch { $('#lk').select(); document.execCommand('copy'); }
  $('#cp').textContent = 'Copied';
  setTimeout(() => ($('#cp').textContent = 'Copy link'), 1500);
};
$('#nw').onclick = () => location.reload();
