// ====== Cảnh báo giá & Lịch hạn nộp / nhắc việc ======
// Dùng chung dữ liệu của app.js qua window.APP (D, FUEL, sb, user, $, esc, num, store).
(() => {
const A = window.APP, { $, esc, num, store } = A;
const cloud = () => A.sb && A.user;
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const vn = d => d.split('-').reverse().join('/');

// ---------- Lưu trữ chung (Supabase dt_fin hoặc trình duyệt) ----------
async function loadKind(kind) {
  if (cloud()) { const { data } = await A.sb.from('dt_fin').select('id,data').eq('kind', kind).order('created_at'); return (data || []).map(r => ({ ...r.data, id: r.id })); }
  return store.get('x_' + kind, []);
}
async function saveKind(kind, list, item) {
  if (cloud()) {
    const { id, ...data } = item;
    if (id) { const { error } = await A.sb.from('dt_fin').update({ data, updated_at: new Date().toISOString() }).eq('id', id); if (error) throw error; return item; }
    const { data: r, error } = await A.sb.from('dt_fin').insert({ kind, data }).select('id').single(); if (error) throw error; return { ...item, id: r.id };
  }
  if (!item.id) item = { ...item, id: 'l' + Date.now() };
  store.set('x_' + kind, list.some(x => x.id === item.id) ? list.map(x => x.id === item.id ? item : x) : [...list, item]); return item;
}
async function delKind(kind, list, id) {
  if (cloud()) { const { error } = await A.sb.from('dt_fin').delete().eq('id', id); if (error) throw error; }
  else store.set('x_' + kind, list.filter(x => x.id !== id));
}

// ---------- Cảnh báo giá ----------
let CB = [];
function assets() {
  const D = A.D, out = [];
  if (!D) return out;
  const gh = (D.goldHistory || []).filter(p => p.barSell);
  out.push({ k: 'sjc', t: 'Vàng SJC bán ra', u: 'tr/lượng', v: gh.at(-1)?.barSell });
  const ring = (D.goldHistory || []).filter(p => p.ringSjcSell).at(-1);
  if (ring) out.push({ k: 'nhan', t: 'Nhẫn SJC bán ra', u: 'tr/lượng', v: ring.ringSjcSell });
  out.push({ k: 'gold', t: 'Vàng thế giới', u: 'USD/oz', v: D.world?.gold });
  out.push({ k: 'usd', t: 'Tỷ giá USD', u: 'đ', v: D.world?.usdvnd });
  for (const i of D.indices || []) out.push({ k: 'i:' + i.sym, t: i.ten || i.sym, u: 'điểm', v: i.series?.at(-1)?.c });
  for (const s of D.stocks || []) out.push({ k: 's:' + s.sym, t: 'Cổ phiếu ' + s.sym, u: 'nghìn đ', v: s.series?.at(-1)?.c });
  for (const c of D.coins || []) out.push({ k: 'c:' + c.ma, t: c.ten, u: 'USD', v: c.price });
  const F = A.FUEL?.current?.prices;
  if (F?.do05) out.push({ k: 'do05', t: 'Dầu DO 0,05S', u: 'đ/lít', v: F.do05.v1 });
  if (F?.ron95_3) out.push({ k: 'ron95', t: 'Xăng RON 95-III', u: 'đ/lít', v: F.ron95_3.v1 });
  return out;
}
const hit = (c, a) => a?.v != null && (c.dk === 'duoi' ? a.v <= c.ng : a.v >= c.ng);
function renderCB() {
  const AS = assets(), map = Object.fromEntries(AS.map(a => [a.k, a]));
  const sel = $('cb-ts'); if (sel && !sel.options.length && AS.length) { sel.innerHTML = AS.map(a => `<option value="${esc(a.k)}">${esc(a.t)}</option>`).join(''); syncUnit(); }
  $('cb-list').innerHTML = CB.length ? CB.map(c => { const a = map[c.ts], on = hit(c, a), dist = a?.v ? (c.ng / a.v - 1) * 100 : null;
    return `<div class="cb-it${on ? ' on' : ''}"><span style="flex:1"><b>${on ? '🔔 ' : ''}${esc(a?.t || c.ts)}</b> ${c.dk === 'duoi' ? 'xuống dưới' : 'lên trên'} <b>${num(c.ng, 2)}</b> ${esc(a?.u || '')}<br><small class="mut">Hiện tại ${a?.v != null ? num(a.v, 2) : '—'} ${esc(a?.u || '')}${on ? ' · <b class="down">ĐÃ CHẠM NGƯỠNG</b>' : dist != null ? ` · còn cách ${num(Math.abs(dist), 1)}%` : ''}</small></span><button class="ghost sm" data-cbx="${c.id}" aria-label="Xóa cảnh báo">✕</button></div>`; }).join('')
    : '<p class="note" style="margin:0">Đặt ngưỡng giá cho vàng, cổ phiếu, coin, dầu… Khi chạm ngưỡng app báo ở đây và trong Bản tin hôm nay.</p>';
}
function syncUnit() { const a = assets().find(x => x.k === $('cb-ts').value); $('cb-u').textContent = a ? `(${a.u}, hiện ${num(a.v, 2)})` : ''; if (a && !$('cb-ng').value) $('cb-ng').placeholder = num(a.v, 2); }
$('cb-ts')?.addEventListener('change', syncUnit);
$('cb-add').onclick = () => { $('cb-f').hidden = !$('cb-f').hidden; renderCB(); syncUnit(); };
$('cb-cancel').onclick = () => { $('cb-f').hidden = true; };
$('cb-f').onsubmit = async e => {
  e.preventDefault();
  const ng = parseFloat($('cb-ng').value); if (isNaN(ng)) return;
  try { CB.push(await saveKind('canhbao', CB, { ts: $('cb-ts').value, dk: $('cb-dk').value, ng, tao: today() })); $('cb-f').reset(); $('cb-f').hidden = true; renderCB(); A.brief(); } catch (er) { alert('Chưa lưu được: ' + er.message); }
};
$('cb-list').addEventListener('click', async e => {
  const b = e.target.closest('[data-cbx]'); if (!b) return;
  if (!b.dataset.c) { b.dataset.c = 1; b.textContent = 'Xóa?'; return; }
  try { await delKind('canhbao', CB, b.dataset.cbx); CB = CB.filter(c => c.id !== b.dataset.cbx); renderCB(); A.brief(); } catch (er) { alert(er.message); }
});

// ---------- Lịch hạn nộp thuế & nhắc việc ----------
let NV = [], KY = store.get('ky_gtgt', 'quy');
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const lastDay = (y, m) => new Date(y, m + 1, 0); // m: 0-11
function workday(d) { const x = new Date(d); while (x.getDay() === 0 || x.getDay() === 6) x.setDate(x.getDate() + 1); return x; } // lùi qua cuối tuần (chưa tính ngày lễ)
function taxItems(from, to) {
  const out = [], y0 = from.getFullYear() - 1, y1 = to.getFullYear() + 1;
  for (let y = y0; y <= y1; y++) for (let m = 0; m < 12; m++) {
    // Kỳ tháng m: hạn ngày 20 tháng sau
    if (KY === 'thang') out.push({ d: workday(new Date(y, m + 1, 20)), t: `Nộp tờ khai & thuế GTGT, TNCN tháng ${m + 1}/${y}`, loai: 'thue' });
    if (m % 3 === 2) { // cuối quý
      const q = (m + 1) / 3, nm = m + 1; // tháng đầu quý sau (0-11, có thể = 12)
      if (KY === 'quy') out.push({ d: workday(lastDay(y, nm)), t: `Nộp tờ khai & thuế GTGT, TNCN quý ${q}/${y}`, loai: 'thue' });
      out.push({ d: workday(new Date(y, nm, 30 > lastDay(y, nm).getDate() ? lastDay(y, nm).getDate() : 30)), t: `Tạm nộp thuế TNDN quý ${q}/${y} (nếu có)`, loai: 'thue' });
    }
    out.push({ d: lastDay(y, m), t: `Đóng BHXH, BHYT, BHTN tháng ${m + 1}/${y}`, loai: 'bh' });
  }
  for (let y = y0; y <= y1; y++) out.push({ d: workday(new Date(y + 1, 2, 31)), t: `Quyết toán thuế TNDN, TNCN & nộp báo cáo tài chính năm ${y}`, loai: 'thue' });
  return out.filter(x => x.d >= from && x.d <= to);
}
function nextOf(n, from) { // lần tới của nhắc việc lặp lại
  let d = new Date(n.d + 'T00:00:00'); if (!n.r) return d;
  const step = { m: 1, q: 3, '6m': 6, y: 12 }[n.r] || 0;
  while (d < from && step) d = new Date(d.getFullYear(), d.getMonth() + step, Math.min(new Date(n.d).getDate(), lastDay(d.getFullYear(), d.getMonth() + step).getDate()));
  return d;
}
function upcoming(days) {
  const from = new Date(); from.setHours(0, 0, 0, 0); const to = new Date(from); to.setDate(to.getDate() + days);
  const list = [...taxItems(from, to), ...NV.map(n => ({ d: nextOf(n, from), t: n.t, loai: 'nv', id: n.id, r: n.r })).filter(x => x.d >= from && x.d <= to)];
  return list.sort((a, b) => a.d - b.d);
}
const left = d => { const n = Math.round((d - new Date(new Date().toDateString())) / 864e5); return n === 0 ? 'hôm nay' : n === 1 ? 'ngày mai' : `còn ${n} ngày`; };
const RTXT = { m: 'hằng tháng', q: 'hằng quý', '6m': '6 tháng/lần', y: 'hằng năm' };
function renderLich() {
  if (!$('lv-list')) return;
  for (const b of $('lv-ky').children) b.setAttribute('aria-pressed', b.dataset.k === KY);
  const L = upcoming(60);
  $('lv-list').innerHTML = L.map(x => `<li><i class="mut">${x.loai === 'thue' ? '🧾' : x.loai === 'bh' ? '🛡️' : '📌'}</i><span style="flex:1"><b>${vn(ymd(x.d))}</b> <small class="${(x.d - new Date()) / 864e5 < 3 ? 'down' : 'mut'}">${left(x.d)}</small><br>${esc(x.t)}${x.r ? ` <small class="mut">(${RTXT[x.r]})</small>` : ''}</span>${x.id ? `<button class="ghost sm" data-nvx="${x.id}" aria-label="Xóa nhắc việc">✕</button>` : ''}</li>`).join('') || '<li class="note">Không có hạn nào trong 60 ngày tới.</li>';
}
$('lv-ky').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { KY = b.dataset.k; store.set('ky_gtgt', KY); renderLich(); A.brief(); } };
$('lv-add').onclick = () => { $('lv-f').hidden = !$('lv-f').hidden; };
$('lv-cancel').onclick = () => { $('lv-f').hidden = true; };
$('lv-f').onsubmit = async e => {
  e.preventDefault();
  try { NV.push(await saveKind('nhacviec', NV, { t: $('lv-t').value.trim(), d: $('lv-d').value, r: $('lv-r').value })); $('lv-f').reset(); $('lv-f').hidden = true; renderLich(); A.brief(); } catch (er) { alert('Chưa lưu được: ' + er.message); }
};
$('lv-list').addEventListener('click', async e => {
  const b = e.target.closest('[data-nvx]'); if (!b) return;
  if (!b.dataset.c) { b.dataset.c = 1; b.textContent = 'Xóa?'; return; }
  try { await delKind('nhacviec', NV, b.dataset.nvx); NV = NV.filter(n => n.id !== b.dataset.nvx); renderLich(); A.brief(); } catch (er) { alert(er.message); }
});

// ---------- Đưa vào Bản tin hôm nay ----------
window.extraBrief = () => {
  const map = Object.fromEntries(assets().map(a => [a.k, a]));
  const hits = CB.filter(c => hit(c, map[c.ts]));
  const soon = upcoming(7);
  let h = '';
  if (hits.length) h += `<h4>🔔 Cảnh báo giá đã chạm</h4><ul>${hits.map(c => `<li>${esc(map[c.ts].t)} ${c.dk === 'duoi' ? 'xuống dưới' : 'lên trên'} ${num(c.ng, 2)} — hiện ${num(map[c.ts].v, 2)} ${esc(map[c.ts].u)}</li>`).join('')}</ul>`;
  if (soon.length) h += `<h4>📅 Hạn trong 7 ngày</h4><ul>${soon.slice(0, 5).map(x => `<li><b>${vn(ymd(x.d))}</b> (${left(x.d)}): ${esc(x.t)}</li>`).join('')}</ul>`;
  return h;
};

async function loadAll() { [CB, NV] = await Promise.all([loadKind('canhbao'), loadKind('nhacviec')]); renderCB(); renderLich(); A.brief(); }
window.extraReload = () => loadAll().catch(console.error);
window.extraRefresh = () => { renderCB(); renderLich(); };
loadAll().catch(console.error);
})();
