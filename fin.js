// ====== Tài chính cá nhân: Tài sản · Hồ sơ & phân bổ · Kế hoạch · Công cụ tính · Nhật ký ======
// Dùng chung biến của app.js: A.D (giá), A.sb, A.user, $, esc, num, store, chart.
(() => {
const A = window.APP, { $, esc, num, store, chart } = A;
const LOAI = {
  vang: { t: 'Vàng', ic: '🥇', unit: 'triệu/lượng', k: 1e6, slu: 'lượng', mas: [['SJC', 'Vàng miếng SJC'], ['NHAN', 'Nhẫn SJC 9999']] },
  cophieu: { t: 'Cổ phiếu', ic: '📈', unit: 'nghìn đ/cp', k: 1e3, slu: 'cổ phiếu' },
  tienao: { t: 'Tiền ảo', ic: '🪙', unit: 'USD', k: null, slu: 'đồng' },
  tiengui: { t: 'Tiền gửi', ic: '🏦', unit: 'triệu đ', k: 1e6, slu: '' },
  bds: { t: 'Bất động sản', ic: '🏠', unit: 'tỷ đ', k: 1e9, slu: '' },
  khac: { t: 'Khác', ic: '📦', unit: 'triệu đ', k: 1e6, slu: '' },
};
const CLS = ['tiengui', 'vang', 'cophieu', 'bds', 'tienao'];
const COLOR = { tiengui: '#7aa7ff', vang: '#e0b23a', cophieu: '#18a058', bds: '#c96b3c', tienao: '#9b6bff', khac: '#8a9aa6' };
// Danh mục mẫu theo hồ sơ rủi ro (%): tiền gửi, vàng, cổ phiếu, BĐS, tiền ảo. Là tỷ lệ tham khảo phổ biến, không phải khuyến nghị.
const MODEL = {
  'Thận trọng': [60, 20, 10, 10, 0],
  'Khá thận trọng': [45, 20, 20, 15, 0],
  'Cân bằng': [30, 15, 30, 20, 5],
  'Tăng trưởng': [15, 10, 45, 25, 5],
  'Mạo hiểm': [5, 10, 50, 25, 10],
};
const DEF_RET = { tiengui: 5, vang: 6, cophieu: 9, bds: 7, tienao: 10 }; // %/năm, giả định do anh tự chỉnh
const QS = [
  ['Anh định để tiền đầu tư trong bao lâu?', ['Dưới 1 năm', '1–3 năm', '3–7 năm', 'Trên 7 năm']],
  ['Mục tiêu chính của anh là gì?', ['Giữ nguyên vốn', 'Có thu nhập đều', 'Tăng trưởng vừa phải', 'Tăng trưởng cao']],
  ['Nếu danh mục giảm 20% trong 3 tháng, anh sẽ…', ['Bán hết để cắt lỗ', 'Bán bớt một phần', 'Giữ nguyên, chờ hồi', 'Mua thêm khi giá rẻ']],
  ['Thu nhập hằng tháng của anh…', ['Không ổn định', 'Khá ổn định', 'Ổn định', 'Rất ổn định, dư nhiều']],
  ['Kinh nghiệm đầu tư của anh?', ['Chưa có', 'Gửi tiết kiệm, mua vàng', 'Đã chơi chứng khoán vài năm', 'Nhiều loại tài sản']],
  ['Tiền dự phòng đủ chi tiêu bao lâu nếu mất thu nhập?', ['Dưới 3 tháng', '3–6 tháng', '6–12 tháng', 'Trên 12 tháng']],
];
const level = s => s <= 9 ? 'Thận trọng' : s <= 12 ? 'Khá thận trọng' : s <= 16 ? 'Cân bằng' : s <= 20 ? 'Tăng trưởng' : 'Mạo hiểm';
const ty = v => v == null || isNaN(v) ? '—' : Math.abs(v) >= 1e9 ? num(v / 1e9, 2) + ' tỷ' : Math.abs(v) >= 1e6 ? num(v / 1e6, 1) + ' tr' : num(v, 0) + ' đ';
const vnd = v => v == null || isNaN(v) ? '—' : num(Math.round(v), 0) + ' đ';
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
const vnDate = d => d ? d.split('-').reverse().join('/') : '';
const signed = (v, f = ty) => v == null || isNaN(v) ? '—' : `<span class="${v >= 0 ? 'up' : 'down'}">${v >= 0 ? '+' : ''}${f(v)}</span>`;

let J = [], HOSO = null, PLAN = null, sub = store.get('fin_sub', 'taisan'), range = 90;

// ---------- Lưu trữ: Supabase khi đăng nhập, không thì trong trình duyệt ----------
const cloud = () => A.sb && A.user;
async function loadAll() {
  if (cloud()) {
    const { data } = await A.sb.from('dt_fin').select('id,kind,data').order('created_at');
    const rows = data || [];
    J = rows.filter(r => r.kind === 'nhatky').map(r => ({ ...r.data, id: r.id }));
    const h = rows.find(r => r.kind === 'hoso'), p = rows.find(r => r.kind === 'kehoach');
    HOSO = h ? { ...h.data, id: h.id } : null; PLAN = p ? { ...p.data, id: p.id } : null;
  } else { J = store.get('fin_j', []); HOSO = store.get('fin_hoso', null); PLAN = store.get('fin_plan', null); }
  render(); window.APP.brief?.();
}
async function saveOne(kind, obj) {
  const { id, ...data } = obj;
  if (cloud()) {
    if (id) { const { error } = await A.sb.from('dt_fin').update({ data, updated_at: new Date().toISOString() }).eq('id', id); if (error) throw error; return obj; }
    const { data: r, error } = await A.sb.from('dt_fin').insert({ kind, data }).select('id').single(); if (error) throw error; return { ...obj, id: r.id };
  }
  if (!obj.id) obj = { ...obj, id: 'l' + Date.now() + Math.random().toString(36).slice(2, 6) };
  return obj;
}
const persistLocal = () => { if (!cloud()) { store.set('fin_j', J); store.set('fin_hoso', HOSO); store.set('fin_plan', PLAN); } };
async function delOne(id) { if (cloud()) { const { error } = await A.sb.from('dt_fin').delete().eq('id', id); if (error) throw error; } }

// ---------- Giá hiện tại & theo ngày ----------
const usd = () => A.D?.world?.usdvnd || 25500;
function seriesOf(loai, ma) {
  if (!A.D) return null;
  if (loai === 'vang') return (A.D.goldHistory || []).map(p => ({ d: p.d, v: ma === 'NHAN' ? (p.ringSjcBuy ?? p.ringSjcSell) : p.barBuy })).filter(p => p.v).map(p => ({ d: p.d, v: p.v * 1e6 }));
  if (loai === 'cophieu') { const s = (A.D.stocks || []).find(x => x.sym === ma); return s ? s.series.map(p => ({ d: p.d, v: p.c * 1e3 })) : null; }
  if (loai === 'tienao') { const c = (A.D.coins || []).find(x => x.ma === ma); return c ? c.series.map(p => ({ d: p.d, v: p.c * usd() })) : null; }
  return null;
}
const at = (s, d) => { let v = null; for (const p of s) { if (p.d <= d) v = p.v; else break; } return v; };
function lastManual(loai, ma, d = '9999') { let v = null; for (const e of J) if (e.loai === loai && e.ma === ma && e.d <= d && e.gia != null) v = e.gia; return v; }
function unitPrice(loai, ma, d) {
  const s = seriesOf(loai, ma);
  if (s && s.length) { const v = d ? at(s, d) : s.at(-1).v; if (v != null) return v; }
  if (loai === 'tienao' && !d) { const c = (A.D?.coins || []).find(x => x.ma === ma); if (c) return c.price * usd(); }
  return lastManual(loai, ma, d || '9999');
}
const liveSrc = (loai, ma) => !!(seriesOf(loai, ma)?.length);

// ---------- Tính danh mục từ nhật ký (giá vốn bình quân) ----------
function holdings(upTo = '9999') {
  const H = {};
  for (const e of [...J].sort((a, b) => a.d.localeCompare(b.d))) {
    if (e.d > upTo) continue;
    const k = e.loai + ':' + e.ma, h = H[k] ||= { loai: e.loai, ma: e.ma, ten: e.ten || e.ma, sl: 0, von: 0, lai: 0, rate: 0, start: e.d };
    const sl = +e.sl || 0, g = +e.gia || 0;
    if (e.hd === 'mua') { h.sl += sl; h.von += sl * g + (+e.phi || 0); if (e.loai === 'tiengui') { h.rate = +e.lai || 0; h.start = e.d; } }
    else if (e.hd === 'ban' && h.sl > 0) { const q = Math.min(sl, h.sl), avg = h.von / h.sl; h.lai += q * g - q * avg - (+e.phi || 0); h.von -= q * avg; h.sl -= q; }
  }
  return Object.values(H).filter(h => h.sl > 1e-9);
}
function valueOf(h, d) {
  if (h.loai === 'tiengui') { const days = Math.max(0, (Date.parse(d || today()) - Date.parse(h.start)) / 864e5); return h.von * (1 + h.rate / 100 * days / 365); }
  const p = unitPrice(h.loai, h.ma, d);
  return p == null ? h.von : p * h.sl;
}
function totals(d) {
  const hs = holdings(d || '9999'), by = {};
  let tong = 0, von = 0;
  for (const h of hs) { const v = valueOf(h, d); h.v = v; tong += v; von += h.von; by[h.loai] = (by[h.loai] || 0) + v; }
  return { hs, tong, von, by };
}

// ---------- Vẽ ----------
function donut(parts, label, sub2) {
  const tot = parts.reduce((s, p) => s + p.v, 0) || 1, R = 70, C = 2 * Math.PI * R; let off = 0;
  const segs = parts.filter(p => p.v > 0).map(p => { const len = p.v / tot * C, s = `<circle r="${R}" cx="90" cy="90" fill="none" stroke="${p.c}" stroke-width="22" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" transform="rotate(-90 90 90)"/>`; off += len; return s; }).join('');
  return `<svg viewBox="0 0 180 180" width="180" height="180" role="img" aria-label="${esc(label)}"><circle r="${R}" cx="90" cy="90" fill="none" stroke="currentColor" opacity=".08" stroke-width="22"/>${segs}<text x="90" y="86" text-anchor="middle" font-size="12" fill="currentColor" opacity=".7">${esc(sub2 || '')}</text><text x="90" y="104" text-anchor="middle" font-size="16" font-weight="700" fill="currentColor">${esc(label)}</text></svg>`;
}
const legend = parts => `<div class="f-leg">${parts.filter(p => p.v > 0 || p.show).map(p => `<span><i style="background:${p.c}"></i>${esc(p.t)} <b>${num(p.pct, 0)}%</b></span>`).join('')}</div>`;

const SUBS = [['taisan', '💼 Tài sản'], ['hoso', '🧭 Hồ sơ & phân bổ'], ['kehoach', '🎯 Kế hoạch'], ['congcu', '🧮 Công cụ tính'], ['nhatky', '📓 Nhật ký']];
function render() {
  const root = $('t-tai-chinh'); if (!root) return;
  if (!root.dataset.init) {
    root.dataset.init = 1;
    root.innerHTML = `<div class="bar"><h2>Tài chính cá nhân</h2><span class="note" id="f-who"></span></div>
      <div class="f-tabs" role="tablist" id="f-tabs">${SUBS.map(([k, t]) => `<button type="button" role="tab" data-k="${k}">${t}</button>`).join('')}</div><div id="f-body"></div>
      <p class="note">Các tính toán dùng giá công khai trong app và giả định do anh nhập. Đây là công cụ tự đánh giá, không phải tư vấn đầu tư.</p>`;
    $('f-tabs').onclick = e => { const b = e.target.closest('[data-k]'); if (b) { sub = b.dataset.k; store.set('fin_sub', sub); render(); } };
  }
  for (const b of $('f-tabs').children) b.setAttribute('aria-selected', b.dataset.k === sub);
  $('f-who').textContent = cloud() ? 'Lưu trên mây theo tài khoản ' + A.user.email : 'Chưa đăng nhập: chỉ lưu trong trình duyệt này';
  ({ taisan: rTaiSan, hoso: rHoSo, kehoach: rKeHoach, congcu: rCongCu, nhatky: rNhatKy })[sub]();
}

// ---------- 1. Tài sản ----------
function rTaiSan() {
  const T = totals(), body = $('f-body');
  if (!T.hs.length) { body.innerHTML = `<div class="box f-empty"><h3>Chưa có tài sản nào</h3><p>Tài sản được tính từ <b>Nhật ký</b>: mỗi lần mua vàng, cổ phiếu, gửi tiết kiệm… anh ghi một dòng, app tự cộng và định giá theo giá hôm nay.</p><button type="button" id="f-go-nk">Ghi giao dịch đầu tiên</button></div>`; $('f-go-nk').onclick = () => { sub = 'nhatky'; render(); }; return; }
  const d0 = addDays(today(), -range), past = totals(d0);
  let flow = 0; for (const e of J) if (e.d > d0 && (e.hd === 'mua' || e.hd === 'ban')) flow += (e.hd === 'mua' ? 1 : -1) * (+e.sl || 0) * (+e.gia || 0);
  const chg = T.tong - past.tong - flow;
  const parts = [...CLS, 'khac'].map(k => ({ k, t: LOAI[k].t, c: COLOR[k], v: T.by[k] || 0, pct: (T.by[k] || 0) / T.tong * 100 }));
  body.innerHTML = `<div class="f-hero"><div><span class="note">Tổng tài sản</span><div class="f-big">${vnd(T.tong)}</div>
      <div>Lãi/lỗ so với vốn: ${signed(T.tong - T.von)} (${num((T.tong / T.von - 1) * 100, 1)}%)</div><div class="note">Trong ${range} ngày: do giá thay đổi ${signed(chg)}${flow ? ` · tiền đưa vào thêm ${signed(flow)}` : ''}</div></div>
      <div class="seg" id="f-rg">${[30, 90, 180, 365].map(n => `<button type="button" class="${n === range ? '' : 'ghost'} sm" data-n="${n}" aria-pressed="${n === range}">${n === 365 ? '12 tháng' : n / 30 + ' tháng'}</button>`).join('')}</div>
      <svg class="chart" id="f-ch" style="height:200px"></svg><p class="note" style="margin:0">Đơn vị: triệu đ. Đường biểu đồ tính theo số tài sản anh có tại từng ngày và giá công khai ngày đó (vàng theo giá mua vào của tiệm, cổ phiếu theo giá đóng cửa).</p></div>
    <div class="cards" style="margin-top:14px"><div class="box"><h3>Cơ cấu tài sản</h3><div class="f-dn">${donut(parts, ty(T.tong), 'Tổng')}${legend(parts)}</div></div>
    <div class="box"><h3>Chi tiết</h3><ul class="f-list">${T.hs.sort((a, b) => b.v - a.v).map(h => {
      const L = LOAI[h.loai], up = h.v - h.von;
      return `<li><span class="f-ic">${L.ic}</span><span style="flex:1"><b>${esc(h.loai === 'vang' ? (h.ma === 'NHAN' ? 'Nhẫn SJC' : 'Vàng miếng SJC') : h.ten)}</b><br><small class="mut">${h.loai === 'tiengui' ? `Gốc ${ty(h.von)} · lãi ${num(h.rate, 2)}%/năm` : h.loai === 'bds' || h.loai === 'khac' ? 'Giá trị theo lần cập nhật gần nhất' : `${num(h.sl, 4)} ${L.slu} · giá vốn TB ${ty(h.von / h.sl)}${liveSrc(h.loai, h.ma) ? '' : ' · <i>giá tự nhập</i>'}`}</small></span>
        <span style="text-align:right"><b>${ty(h.v)}</b><br><small>${signed(up)}</small></span></li>`; }).join('')}</ul></div></div>`;
  $('f-rg').onclick = e => { const b = e.target.closest('[data-n]'); if (b) { range = +b.dataset.n; rTaiSan(); } };
  const pts = []; for (let i = range; i >= 0; i -= Math.max(1, Math.round(range / 60))) { const d = addDays(today(), -i); pts.push({ l: vnDate(d).slice(0, 5), v: totals(d).tong / 1e6 || null }); }
  chart($('f-ch'), [{ pts, color: '#18a058' }]);
}

// ---------- 2. Hồ sơ rủi ro & phân bổ ----------
function rHoSo() {
  const body = $('f-body'), T = totals();
  const ans = HOSO?.ans || [];
  const done = ans.length === QS.length && ans.every(a => a != null);
  const score = ans.reduce((s, a) => s + (a ?? 0) + 1, 0), lv = done ? level(score) : null;
  let html = `<div class="cards"><div class="box"><h3>Khảo sát hồ sơ rủi ro</h3><p class="note" style="margin-top:-6px">6 câu hỏi, tính điểm 6–24 để xếp vào 1 trong 5 mức. Làm lại bất cứ lúc nào.</p><form id="f-q">${QS.map(([q, opts], i) => `<fieldset class="f-qs"><legend>${i + 1}. ${esc(q)}</legend>${opts.map((o, j) => `<label><input type="radio" name="q${i}" value="${j}" ${ans[i] === j ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</fieldset>`).join('')}<button type="submit">Lưu kết quả</button> <span class="status" id="f-q-st"></span></form></div>`;
  if (lv) {
    const m = MODEL[lv], parts = CLS.map((k, i) => ({ k, t: LOAI[k].t, c: COLOR[k], v: m[i], pct: m[i], show: true }));
    const cur = CLS.map(k => T.tong ? (T.by[k] || 0) / T.tong * 100 : 0);
    html += `<div class="box"><h3>Danh mục tham khảo: ${esc(lv)}</h3><p class="note" style="margin-top:-6px">Điểm ${score}/24. Tỷ lệ mẫu thường dùng cho mức này, để anh so với danh mục thật.</p>
      <div class="f-dn">${donut(parts, lv, 'Hồ sơ')}${legend(parts)}</div>
      ${T.tong ? `<h4 style="margin:14px 0 6px">So với tài sản hiện có</h4><table><thead><tr><th>Loại</th><th>Mẫu</th><th>Hiện có</th><th>Lệch</th></tr></thead><tbody>${CLS.map((k, i) => { const d = cur[i] - m[i]; return `<tr><td>${LOAI[k].ic} ${LOAI[k].t}</td><td>${m[i]}%</td><td>${num(cur[i], 0)}%</td><td>${Math.abs(d) < 5 ? '<span class="mut">≈ khớp</span>' : `<span class="${d > 0 ? 'down' : 'up'}">${d > 0 ? 'cao hơn' : 'thấp hơn'} ${num(Math.abs(d), 0)} điểm %</span>`}</td></tr>`; }).join('')}</tbody></table>
      <p class="note">Lệch dưới 5 điểm % coi như khớp. Lệch lớn chỉ là dấu hiệu để anh xem lại, không có nghĩa phải mua/bán ngay.</p>` : '<p class="note">Ghi tài sản ở mục Nhật ký để so sánh với danh mục thật.</p>'}
      <details><summary>Tất cả 5 mức</summary><table><thead><tr><th>Mức</th>${CLS.map(k => `<th>${LOAI[k].ic}</th>`).join('')}</tr></thead><tbody>${Object.entries(MODEL).map(([n, a]) => `<tr${n === lv ? ' style="font-weight:700"' : ''}><td>${n}</td>${a.map(x => `<td>${x}%</td>`).join('')}</tr>`).join('')}</tbody></table></details></div>`;
  }
  body.innerHTML = html + '</div>';
  $('f-q').onsubmit = async e => {
    e.preventDefault();
    const a = QS.map((_, i) => { const r = $('f-q').querySelector(`input[name=q${i}]:checked`); return r ? +r.value : null; });
    if (a.some(x => x == null)) { $('f-q-st').textContent = 'Anh trả lời đủ 6 câu nhé.'; return; }
    try { HOSO = await saveOne('hoso', { ...(HOSO || {}), ans: a, d: today() }); persistLocal(); rHoSo(); } catch (er) { $('f-q-st').textContent = 'Chưa lưu được: ' + er.message; }
  };
}

// ---------- 3. Kế hoạch mục tiêu ----------
function fv(pv, pmt, rYear, years) { const r = rYear / 100 / 12, n = Math.round(years * 12); return r ? pv * (1 + r) ** n + pmt * ((1 + r) ** n - 1) / r : pv + pmt * n; }
function needPmt(goal, pv, rYear, years) { const r = rYear / 100 / 12, n = Math.round(years * 12); if (n <= 0) return null; return r ? (goal - pv * (1 + r) ** n) * r / ((1 + r) ** n - 1) : (goal - pv) / n; }
function rKeHoach() {
  const T = totals(), lv = HOSO?.ans?.length === QS.length ? level(HOSO.ans.reduce((s, a) => s + a + 1, 0)) : 'Cân bằng';
  const P = { ten: 'Mua thêm một lô đất', muc: 3000, nam: 5, co: Math.round(T.tong / 1e6) || 500, gop: 30, lp: 3.5, ret: { ...DEF_RET }, ...(PLAN || {}) };
  const m = MODEL[lv], rExp = CLS.reduce((s, k, i) => s + m[i] / 100 * (+P.ret[k] || 0), 0);
  const body = $('f-body');
  body.innerHTML = `<div class="cards"><form class="box" id="f-p"><h3>Mục tiêu của anh</h3><div class="form">
      <div class="wide"><label for="p-ten">Tên mục tiêu</label><input id="p-ten" value="${esc(P.ten)}"></div>
      <div><label for="p-muc">Số tiền cần (triệu đ, giá hôm nay)</label><input id="p-muc" type="number" inputmode="decimal" value="${P.muc}"></div>
      <div><label for="p-nam">Sau bao nhiêu năm</label><input id="p-nam" type="number" step="0.5" min="0.5" value="${P.nam}"></div>
      <div><label for="p-co">Đang có (triệu đ)</label><input id="p-co" type="number" inputmode="decimal" value="${P.co}"></div>
      <div><label for="p-gop">Góp thêm mỗi tháng (triệu đ)</label><input id="p-gop" type="number" inputmode="decimal" value="${P.gop}"></div>
      <div><label for="p-lp">Lạm phát giả định (%/năm)</label><input id="p-lp" type="number" step="0.1" value="${P.lp}"></div></div>
      <details><summary>Lợi suất giả định từng loại (%/năm) — anh tự chỉnh</summary><div class="form" style="margin-top:8px">${CLS.map(k => `<div><label for="r-${k}">${LOAI[k].ic} ${LOAI[k].t}</label><input id="r-${k}" type="number" step="0.5" value="${P.ret[k]}"></div>`).join('')}</div></details>
      <button type="submit">Lưu kế hoạch</button> <span class="status" id="p-st"></span></form>
    <div class="box" id="p-out"></div></div>`;
  const calc = () => {
    const g = k => +$('p-' + k).value || 0, ret = Object.fromEntries(CLS.map(k => [k, +$('r-' + k).value || 0]));
    const r = CLS.reduce((s, k, i) => s + m[i] / 100 * ret[k], 0), years = g('nam'), goal = g('muc') * 1e6 * (1 + g('lp') / 100) ** years, pv = g('co') * 1e6, pmt = g('gop') * 1e6;
    const sc = [['Thấp', r - 3], ['Cơ sở', r], ['Cao', r + 3]].map(([t, x]) => [t, x, fv(pv, pmt, x, years)]);
    const need = needPmt(goal, pv, r, years), base = sc[1][2];
    const yrs = Math.ceil(years), pts = i => Array.from({ length: yrs + 1 }, (_, y) => ({ l: 'N' + y, v: fv(pv, pmt, i, Math.min(y, years)) / 1e6 }));
    $('p-out').innerHTML = `<h3>Dự phóng</h3><p class="note" style="margin-top:-6px">Theo hồ sơ <b>${esc(lv)}</b>: lợi suất bình quân giả định ${num(r, 1)}%/năm.</p>
      <div class="f-goal ${base >= goal ? 'ok' : 'no'}"><b>${base >= goal ? '✓ Có khả năng đạt' : '⚠ Chưa đủ'}</b> mục tiêu ${ty(goal)} (đã tính lạm phát) — kịch bản cơ sở được ${ty(base)}.</div>
      <table><thead><tr><th>Kịch bản</th><th>Lợi suất</th><th>Sau ${num(years, 1)} năm</th></tr></thead><tbody>${sc.map(([t, x, v]) => `<tr><td>${t}</td><td>${num(x, 1)}%</td><td><b>${ty(v)}</b></td></tr>`).join('')}</tbody></table>
      <p>${need == null ? '' : need <= 0 ? 'Số tiền đang có đã đủ, không cần góp thêm (theo kịch bản cơ sở).' : `Để đạt mục tiêu theo kịch bản cơ sở, cần góp khoảng <b>${ty(need)}/tháng</b>${need > pmt ? ` (nhiều hơn mức hiện tại ${ty(need - pmt)})` : ''}.`}</p>
      <svg class="chart" id="p-ch" style="height:200px"></svg><p class="note">Đường liền: cơ sở; nét đứt: thấp và cao. Lợi suất thực tế dao động mạnh theo từng năm.</p>`;
    chart($('p-ch'), [{ pts: pts(r), color: '#18a058', solid: 1 }, { pts: pts(r - 3), color: '#c96b3c' }, { pts: pts(r + 3), color: '#7aa7ff' }]);
    return { ret };
  };
  calc(); $('f-p').oninput = calc;
  $('f-p').onsubmit = async e => {
    e.preventDefault(); const { ret } = calc(), g = k => +$('p-' + k).value || 0;
    try { PLAN = await saveOne('kehoach', { ...(PLAN || {}), ten: $('p-ten').value, muc: g('muc'), nam: g('nam'), co: g('co'), gop: g('gop'), lp: g('lp'), ret }); persistLocal(); $('p-st').textContent = 'Đã lưu.'; } catch (er) { $('p-st').textContent = 'Chưa lưu được: ' + er.message; }
  };
}

// ---------- 4. Công cụ tính ----------
function rCongCu() {
  $('f-body').innerHTML = `<div class="cards">
   <form class="box" id="c1"><h3>🏦 Gửi tiết kiệm</h3><div class="form">
     <div><label for="c1a">Số tiền (triệu đ)</label><input id="c1a" type="number" value="500"></div>
     <div><label for="c1r">Lãi suất (%/năm)</label><input id="c1r" type="number" step="0.1" value="5.5"></div>
     <div><label for="c1n">Kỳ hạn (tháng)</label><input id="c1n" type="number" value="12"></div>
     <div><label for="c1y">Gửi tiếp bao nhiêu năm</label><input id="c1y" type="number" value="3"></div></div><div id="c1o"></div></form>
   <form class="box" id="c2"><h3>💳 Vay trả góp</h3><div class="form">
     <div><label for="c2a">Số tiền vay (triệu đ)</label><input id="c2a" type="number" value="1000"></div>
     <div><label for="c2r">Lãi suất (%/năm)</label><input id="c2r" type="number" step="0.1" value="9"></div>
     <div><label for="c2n">Thời hạn (tháng)</label><input id="c2n" type="number" value="60"></div>
     <div><label for="c2t">Cách trả</label><select id="c2t"><option value="giam">Gốc đều, lãi giảm dần</option><option value="deu">Trả đều mỗi tháng</option></select></div></div><div id="c2o"></div></form>
   <form class="box" id="c3"><h3>🏠 Lợi suất cho thuê</h3><div class="form">
     <div><label for="c3a">Giá mua (tỷ đ)</label><input id="c3a" type="number" step="0.01" value="3"></div>
     <div><label for="c3b">Chi phí mua, sửa (triệu đ)</label><input id="c3b" type="number" value="150"></div>
     <div><label for="c3c">Tiền thuê (triệu/tháng)</label><input id="c3c" type="number" step="0.5" value="10"></div>
     <div><label for="c3d">Chi phí vận hành, thuế (triệu/năm)</label><input id="c3d" type="number" value="12"></div>
     <div><label for="c3e">Số tháng trống/năm</label><input id="c3e" type="number" value="1"></div></div><div id="c3o"></div></form>
   <form class="box" id="c4"><h3>🥇 Nếu trước đây mua vàng thay vì gửi tiết kiệm</h3><div class="form">
     <div><label for="c4a">Số tiền (triệu đ)</label><input id="c4a" type="number" value="500"></div>
     <div><label for="c4n">Cách đây (tháng)</label><input id="c4n" type="number" min="1" value="6"></div>
     <div><label for="c4r">Lãi tiết kiệm (%/năm)</label><input id="c4r" type="number" step="0.1" value="5.5"></div></div><div id="c4o"></div></form></div>`;
  const v = id => +$(id).value || 0;
  const c1 = () => { const a = v('c1a') * 1e6, r = v('c1r') / 100, n = Math.max(1, v('c1n')), y = v('c1y'); const one = a * r * n / 12, k = Math.floor(y * 12 / n), tot = a * (1 + r * n / 12) ** k;
    $('c1o').innerHTML = `<p>Lãi mỗi kỳ ${n} tháng: <b>${ty(one)}</b> (≈ ${ty(one / n)}/tháng).</p><p>Gửi tiếp ${k} kỳ (lãi nhập gốc): <b>${ty(tot)}</b>, tiền lãi ${ty(tot - a)}.</p>`; };
  const c2 = () => { const a = v('c2a') * 1e6, r = v('c2r') / 1200, n = Math.max(1, v('c2n')); let rows = [], tl = 0, first, last;
    if ($('c2t').value === 'deu') { const p = r ? a * r / (1 - (1 + r) ** -n) : a / n; tl = p * n - a; first = last = p; }
    else { const g = a / n; first = g + a * r; last = g + g * r; for (let i = 0; i < n; i++) tl += (a - g * i) * r; }
    $('c2o').innerHTML = `<p>Tháng đầu trả <b>${ty(first)}</b>${first !== last ? `, tháng cuối ${ty(last)}` : ' mỗi tháng'}.</p><p>Tổng tiền lãi: <b>${ty(tl)}</b> · tổng phải trả ${ty(a + tl)}.</p>`; };
  const c3 = () => { const cost = v('c3a') * 1e9 + v('c3b') * 1e6, rent = v('c3c') * 1e6 * (12 - Math.min(12, v('c3e'))), net = rent - v('c3d') * 1e6;
    $('c3o').innerHTML = `<p>Lợi suất gộp: <b>${num(v('c3c') * 12e6 / cost * 100, 2)}%/năm</b> · lợi suất ròng: <b>${num(net / cost * 100, 2)}%/năm</b>.</p><p>${net > 0 ? `Hoàn vốn bằng tiền thuê sau khoảng <b>${num(cost / net, 1)} năm</b> (chưa tính tăng giá đất).` : 'Tiền thuê chưa đủ bù chi phí.'}</p>`; };
  const c4 = () => { const gh = (A.D?.goldHistory || []).filter(p => p.barSell && p.barBuy), a = v('c4a') * 1e6, mo = Math.max(1, v('c4n'));
    const d0 = addDays(today(), -Math.round(mo * 30.4)), start = gh.find(p => p.d >= d0), end = gh.at(-1);
    if (!start || !end) { $('c4o').innerHTML = '<p class="note">Chưa đủ lịch sử giá vàng cho khoảng này (app có khoảng ' + gh.length + ' ngày).</p>'; return; }
    const luong = a / (start.barSell * 1e6), gold = luong * end.barBuy * 1e6, save = a * (1 + v('c4r') / 100 * mo / 12);
    $('c4o').innerHTML = `<p>Mua ngày ${vnDate(start.d)} giá bán ra ${num(start.barSell, 1)} tr/lượng → ${num(luong, 3)} lượng. Bán lại hôm nay giá mua vào ${num(end.barBuy, 1)} tr: <b>${ty(gold)}</b> (${signed(gold - a)}).</p><p>Gửi tiết kiệm cùng thời gian: <b>${ty(save)}</b> (${signed(save - a)}).</p><p><b>${gold > save ? 'Vàng hơn' : 'Tiết kiệm hơn'} ${ty(Math.abs(gold - save))}</b>. Đã tính chênh lệch giá mua–bán của tiệm vàng.</p>`; };
  const all = [['c1', c1], ['c2', c2], ['c3', c3], ['c4', c4]];
  for (const [id, f] of all) { $(id).oninput = f; $(id).onsubmit = e => e.preventDefault(); f(); }
}

// ---------- 5. Nhật ký đầu tư ----------
function rNhatKy() {
  const body = $('f-body'), td = today();
  const due = J.filter(e => e.xemlai && e.xemlai <= td && !e.ketqua);
  const closed = J.filter(e => e.ketqua), good = closed.filter(e => e.danhgia === 'dung').length;
  body.innerHTML = `<div class="cards"><form class="box" id="nk-f"><h3>Ghi giao dịch / quyết định</h3><div class="form">
      <div><label for="nk-loai">Loại tài sản</label><select id="nk-loai">${Object.entries(LOAI).map(([k, l]) => `<option value="${k}">${l.ic} ${l.t}</option>`).join('')}</select></div>
      <div><label for="nk-hd">Việc làm</label><select id="nk-hd"><option value="mua">Mua / gửi vào</option><option value="ban">Bán / rút ra</option><option value="capnhat">Cập nhật giá trị</option><option value="theodoi">Chỉ theo dõi (chưa làm)</option></select></div>
      <div id="nk-ma-w"><label for="nk-ma">Mã / tên</label><input id="nk-ma" list="nk-mas" placeholder="VD: HPG, BTC, Đất Tràng Cát"><datalist id="nk-mas"></datalist></div>
      <div><label for="nk-d">Ngày</label><input id="nk-d" type="date" value="${td}"></div>
      <div id="nk-sl-w"><label for="nk-sl">Số lượng <span id="nk-slu"></span></label><input id="nk-sl" type="number" step="any" inputmode="decimal"></div>
      <div><label for="nk-gia">Giá <span id="nk-u"></span></label><input id="nk-gia" type="number" step="any" inputmode="decimal"></div>
      <div id="nk-lai-w" hidden><label for="nk-lai">Lãi suất (%/năm)</label><input id="nk-lai" type="number" step="0.1"></div>
      <div><label for="nk-phi">Phí (đ)</label><input id="nk-phi" type="number" step="any" placeholder="0"></div>
      <div class="wide"><label for="nk-ly">Lý do quyết định</label><input id="nk-ly" placeholder="VD: giá về vùng thấp, RSI quá bán, cần giữ tiền cho dự án…"></div>
      <div><label for="nk-kv">Kỳ vọng / điều kiện sai</label><input id="nk-kv" placeholder="VD: lên 28, sai nếu thủng 22"></div>
      <div><label for="nk-xl">Xem lại ngày</label><input id="nk-xl" type="date" value="${addDays(td, 30)}"></div></div>
      <button type="submit">Lưu vào nhật ký</button> <span class="status" id="nk-st"></span></form>
    <div class="box"><h3>Tổng kết</h3><p>${J.length} ghi chép · ${due.length ? `<b class="down">${due.length} quyết định đến hạn xem lại</b>` : 'không có mục nào đến hạn xem lại'}.</p>
      <p>${closed.length ? `Đã đánh giá ${closed.length} quyết định: <b>${good} đúng</b> (${num(good / closed.length * 100, 0)}%).` : 'Khi đến ngày xem lại, ghi kết quả để biết mình quyết định đúng bao nhiêu phần trăm.'}</p>
      <div class="seg" id="nk-flt">${[['all', 'Tất cả'], ['due', 'Đến hạn'], ['open', 'Chưa đánh giá'], ['done', 'Đã đánh giá']].map(([k, t], i) => `<button type="button" class="${i ? 'ghost' : ''} sm" data-k="${k}">${t}</button>`).join('')}</div>
      <ul class="f-list" id="nk-list"></ul></div></div>`;
  const syncForm = () => {
    const l = $('nk-loai').value, L = LOAI[l], hd = $('nk-hd').value;
    $('nk-u').textContent = '(' + L.unit + ')'; $('nk-slu').textContent = L.slu ? '(' + L.slu + ')' : '';
    $('nk-sl-w').hidden = !L.slu; $('nk-lai-w').hidden = l !== 'tiengui' || hd !== 'mua';
    $('nk-mas').innerHTML = l === 'vang' ? L.mas.map(([k, t]) => `<option value="${k}">${t}</option>`).join('') : l === 'cophieu' ? (A.D?.stocks || []).map(s => `<option value="${s.sym}">`).join('') : l === 'tienao' ? (A.D?.coins || []).map(c => `<option value="${c.ma}">${esc(c.ten)}</option>`).join('') : '';
    if (l === 'vang' && !$('nk-ma').value) $('nk-ma').value = 'SJC';
    const ma = $('nk-ma').value.trim().toUpperCase(), p = l === 'tienao' ? (A.D?.coins || []).find(c => c.ma === ma)?.price : (() => { const x = unitPrice(l, ma); return x && L.k ? x / L.k : null; })();
    $('nk-gia').placeholder = p ? 'Hôm nay ≈ ' + num(p, l === 'tienao' ? 2 : 1) : '';
  };
  $('nk-loai').onchange = () => { $('nk-ma').value = ''; syncForm(); }; $('nk-hd').onchange = syncForm; $('nk-ma').onchange = syncForm; syncForm();
  $('nk-f').onsubmit = async e => {
    e.preventDefault();
    const l = $('nk-loai').value, L = LOAI[l], hd = $('nk-hd').value, raw = +$('nk-gia').value;
    let ma = $('nk-ma').value.trim(); if (['vang', 'cophieu', 'tienao'].includes(l)) ma = ma.toUpperCase();
    if (!ma) ma = L.t;
    const sl = L.slu ? +$('nk-sl').value : 1;
    if (hd !== 'theodoi' && (!raw || (L.slu && !sl))) { $('nk-st').textContent = 'Anh nhập đủ số lượng và giá.'; return; }
    const gia = l === 'tienao' ? raw * usd() : raw * L.k;
    const x = { d: $('nk-d').value || td, loai: l, ma, ten: l === 'vang' ? undefined : $('nk-ma').value.trim(), hd, sl, gia: raw ? gia : null, gia_nhap: raw || null, phi: +$('nk-phi').value || 0, lai: l === 'tiengui' ? +$('nk-lai').value || 0 : undefined, lydo: $('nk-ly').value.trim(), kyvong: $('nk-kv').value.trim(), xemlai: $('nk-xl').value || null };
    if (hd === 'ban') { const h = holdings().find(h => h.loai === l && h.ma === ma); if (!h || h.sl + 1e-9 < sl) { $('nk-st').textContent = `Nhật ký chỉ có ${h ? num(h.sl, 4) : 0} ${L.slu || ''} ${ma}, không bán được ${num(sl, 4)}.`; return; } }
    try { J.push(await saveOne('nhatky', x)); persistLocal(); $('nk-st').textContent = 'Đã lưu.'; setTimeout(rNhatKy, 400); } catch (er) { $('nk-st').textContent = 'Chưa lưu được: ' + er.message; }
  };
  let flt = 'all';
  const list = () => {
    const rows = [...J].reverse().filter(e => flt === 'all' || (flt === 'due' ? e.xemlai && e.xemlai <= td && !e.ketqua : flt === 'open' ? !e.ketqua : !!e.ketqua));
    $('nk-list').innerHTML = rows.map(e => {
      const L = LOAI[e.loai] || LOAI.khac, now = e.gia ? unitPrice(e.loai, e.ma) : null, ch = now && e.gia && e.hd !== 'capnhat' && e.loai !== 'tiengui' ? (now / e.gia - 1) * 100 : null, isDue = e.xemlai && e.xemlai <= td && !e.ketqua;
      const hdT = { mua: e.loai === 'tiengui' ? 'Gửi' : 'Mua', ban: e.loai === 'tiengui' ? 'Rút' : 'Bán', capnhat: 'Cập nhật', theodoi: 'Theo dõi' }[e.hd];
      return `<li class="${isDue ? 'f-due' : ''}"><span class="f-ic">${L.ic}</span><span style="flex:1"><b>${hdT} ${esc(e.loai === 'vang' ? (e.ma === 'NHAN' ? 'nhẫn SJC' : 'vàng SJC') : e.ma)}</b> <small class="mut">${vnDate(e.d)}${e.sl && L.slu ? ` · ${num(e.sl, 4)} ${L.slu}` : ''}${e.gia_nhap ? ` · ${num(e.gia_nhap, 2)} ${L.unit}` : ''}</small>
        ${ch != null ? `<br><small>Giá hiện tại so với lúc ${hdT.toLowerCase()}: ${signed(ch, x => num(x, 1) + '%')}${e.hd === 'ban' ? ' (bán rồi: âm là bán đúng lúc)' : ''}</small>` : ''}
        ${e.lydo ? `<br><small>💭 ${esc(e.lydo)}</small>` : ''}${e.kyvong ? `<br><small>🎯 ${esc(e.kyvong)}</small>` : ''}
        ${e.ketqua ? `<br><small>${e.danhgia === 'dung' ? '✅' : e.danhgia === 'sai' ? '❌' : '➖'} ${esc(e.ketqua)}</small>` : e.xemlai ? `<br><small class="${isDue ? 'down' : 'mut'}">${isDue ? '⏰ Đến hạn xem lại' : 'Xem lại ngày ' + vnDate(e.xemlai)}</small>` : ''}</span>
        <span class="f-acts">${e.ketqua ? '' : `<button type="button" class="ghost sm" data-kq="${e.id}">Ghi kết quả</button>`}<button type="button" class="ghost sm" data-del="${e.id}" aria-label="Xóa ghi chép">Xóa</button></span></li>`;
    }).join('') || '<li class="note">Chưa có ghi chép.</li>';
  };
  list();
  $('nk-flt').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; flt = b.dataset.k; for (const x of $('nk-flt').children) x.className = (x === b ? '' : 'ghost') + ' sm'; list(); };
  $('nk-list').onclick = async e => {
    const k = e.target.closest('[data-kq]'), d = e.target.closest('[data-del]');
    if (k) {
      const it = J.find(x => x.id === k.dataset.kq); const li = k.closest('li');
      li.insertAdjacentHTML('beforeend', `<form class="f-kq"><label>Kết quả thế nào?<select name="dg"><option value="dung">✅ Quyết định đúng</option><option value="sai">❌ Quyết định sai</option><option value="hoa">➖ Hòa / chưa rõ</option></select></label><input name="kq" placeholder="Bài học rút ra…" required><button type="submit" class="sm">Lưu</button></form>`);
      k.remove();
      li.querySelector('.f-kq').onsubmit = async ev => { ev.preventDefault(); const f = ev.target; try { Object.assign(it, await saveOne('nhatky', { ...it, ketqua: f.kq.value.trim(), danhgia: f.dg.value })); persistLocal(); rNhatKy(); } catch (er) { alert('Chưa lưu được: ' + er.message); } };
    }
    if (d) { const it = J.find(x => x.id === d.dataset.del); if (!it || !confirm('Xóa ghi chép này? Tài sản sẽ được tính lại.')) return; try { await delOne(it.id); J = J.filter(x => x !== it); persistLocal(); rNhatKy(); } catch (er) { alert(er.message); } }
  };
}

window.finRefresh = () => { try { render(); } catch (e) { console.error(e); } };
window.finReload = () => loadAll().catch(e => console.error(e));
window.finTotals = () => (J.length ? totals() : null);
window.finDue = () => J.filter(e => e.xemlai && e.xemlai <= today() && !e.ketqua).length;
loadAll();
})();
