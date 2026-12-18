'use strict';
{
// ====== Cấu hình ======
const REPO = 'taichinhdautu-vn/taichinhdautu-vn.github.io';
const SUPABASE_URL = 'https://ksxstxsbfjehmuzaoixw.supabase.co';
// Mã Google Programmable Search (cx) để hiện kết quả tìm trên Facebook, Shopee, Chợ Tốt… ngay trong app. Để trống thì app hướng dẫn cách tạo.
const CSE_CX = '60a37e992b1884ddc';
const SUPABASE_KEY = 'sb_publishable_R0rpqgyslcHWj59xseMLdQ_mYRuJbLT';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, d = 2) => v == null || isNaN(v) ? '—' : Number(v).toLocaleString('vi-VN', { maximumFractionDigits: d });
const pct = v => v == null || isNaN(v) ? '<span class="mut">—</span>' : Math.abs(v) < 0.005 ? '<span class="mut">= 0%</span>' : `<span class="${v > 0 ? 'up' : 'down'}">${v > 0 ? '▲ +' : '▼ '}${num(v)}%</span>`;
const sgn = (v, u = '') => v == null || isNaN(v) ? '' : `<span class="${v >= 0 ? 'up' : 'down'}">${v >= 0 ? '+' : ''}${num(v)}${u}</span>`;
const dmy = d => { const [y, m, dd] = String(d).split('-'); return dd && m ? `${dd}/${m}` : String(d); };
const today10 = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

// ====== Chỉ báo kỹ thuật ======
const sma = (a, n) => a.map((_, i) => i + 1 < n ? null : a.slice(i + 1 - n, i + 1).reduce((s, x) => s + x, 0) / n);
function rsi(a, n = 14) {
  if (a.length <= n) return null;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = a[i] - a[i - 1]; d > 0 ? g += d : l -= d; }
  g /= n; l /= n;
  for (let i = n + 1; i < a.length; i++) { const d = a[i] - a[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; }
  return l === 0 ? 100 : 100 - 100 / (1 + g / l);
}
const chgN = (a, n) => a.length > n ? (a.at(-1) / a.at(-1 - n) - 1) * 100 : null;
function signals(series, { unit = '', step = 'phiên' } = {}) {
  const c = series.map(p => p.c).filter(x => x != null);
  if (c.length < 25) return [{ t: 'Chưa đủ dữ liệu để tính tín hiệu.', k: 0 }];
  const last = c.at(-1), m20 = sma(c, 20), m50 = sma(c, 50), r = rsi(c), out = [];
  const a20 = m20.at(-1), a50 = m50.at(-1);
  out.push({ k: last >= a20 ? 1 : -1, t: `Giá ${last >= a20 ? 'trên' : 'dưới'} đường trung bình 20 ${step} (${num(a20)}${unit}): xu hướng ngắn hạn ${last >= a20 ? 'tăng' : 'yếu'}.` });
  if (a50 != null) {
    out.push({ k: last >= a50 ? 1 : -1, t: `Giá ${last >= a50 ? 'trên' : 'dưới'} trung bình 50 ${step} (${num(a50)}${unit}): xu hướng trung hạn ${last >= a50 ? 'tăng' : 'giảm'}.` });
    for (let i = 1; i <= 5 && m50.at(-1 - i) != null; i++) {
      const up = m20.at(-i) > m50.at(-i), was = m20.at(-1 - i) > m50.at(-1 - i);
      if (up !== was) { out.push({ k: up ? 1 : -1, t: `MA20 vừa cắt ${up ? 'lên trên' : 'xuống dưới'} MA50 cách đây ${i} ${step}: thường gặp khi xu hướng ${up ? 'chuyển sang tăng' : 'chuyển sang giảm'}.` }); break; }
    }
  }
  if (r != null) out.push({ k: r > 70 ? -1 : r < 30 ? 1 : 0, t: `RSI 14 = ${num(r, 0)}: ${r > 70 ? 'vùng quá mua, dễ điều chỉnh' : r < 30 ? 'vùng quá bán, dễ hồi lại' : 'trung tính'}.` });
  const w = chgN(c, 5), m = chgN(c, 21), q = chgN(c, 63);
  out.push({ k: 0, t: `Thay đổi: 1 tuần ${w == null ? '—' : (w >= 0 ? '+' : '') + num(w) + '%'}, 1 tháng ${m == null ? '—' : (m >= 0 ? '+' : '') + num(m) + '%'}, 3 tháng ${q == null ? '—' : (q >= 0 ? '+' : '') + num(q) + '%'}.` });
  const hi = Math.max(...c), lo = Math.min(...c);
  out.push({ k: 0, t: `Đang cách đỉnh ${c.length} ${step} gần nhất ${num((last / hi - 1) * 100)}% và cao hơn đáy ${num((last / lo - 1) * 100)}%.` });
  const v = series.map(p => p.v).filter(x => x);
  if (v.length > 21) { const av = v.slice(-21, -1).reduce((s, x) => s + x, 0) / 20, ratio = v.at(-1) / av; if (ratio > 1.5 || ratio < 0.5) out.push({ k: 0, t: `Khối lượng phiên gần nhất bằng ${num(ratio, 1)} lần trung bình 20 phiên: ${ratio > 1.5 ? 'dòng tiền vào mạnh bất thường' : 'giao dịch thưa'}.` }); }
  return out;
}
const sigHTML = a => a.map(s => `<li><i class="${s.k > 0 ? 'up' : s.k < 0 ? 'down' : 'mut'}">${s.k > 0 ? '↑' : s.k < 0 ? '↓' : '•'}</i><span>${esc(s.t)}</span></li>`).join('');

// ====== Biểu đồ SVG ======
const charts = new Map();
function chart(svg, lines) { charts.set(svg, lines); draw(svg); }
function draw(svg) {
  const lines = charts.get(svg); if (!lines || !svg.isConnected) return;
  const W = svg.clientWidth || 600, H = svg.clientHeight || 240, L = 6, R = 64, T = 12, B = 26;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const main = lines[0].pts;
  const all = lines.flatMap(l => l.pts.map(p => p.v)).filter(v => v != null && !isNaN(v));
  if (main.filter(p => p.v != null).length < 2) { svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="currentColor" opacity=".6" font-size="14">Chưa đủ dữ liệu để vẽ</text>`; return; }
  const mn = Math.min(...all), mx = Math.max(...all), sp = mx - mn || 1, N = main.length;
  const x = i => L + i * (W - L - R) / Math.max(1, N - 1), y = v => T + (1 - (v - mn) / sp) * (H - T - B);
  const path = pts => { let d = '', pen = false; pts.forEach((p, i) => { if (p.v == null || isNaN(p.v)) return; d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`; pen = true; }); return d; }; // nối liền qua ngày thiếu số liệu
  const step = Math.max(1, Math.ceil(N / Math.max(2, Math.floor(W / 70))));
  let lab = ''; main.forEach((p, i) => { if (i % step === 0) lab += `<text x="${x(i)}" y="${H - 7}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".6">${esc(p.l)}</text>`; });
  const ticks = [mx, (mx + mn) / 2, mn].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity=".1"/><text x="${W - R + 6}" y="${y(v) + 4}" font-size="11" fill="currentColor" opacity=".6">${esc(num(v, v > 100 ? 0 : 2))}</text>`).join('');
  const lastI = main.map(p => p.v).lastIndexOf(main.filter(p => p.v != null).at(-1).v);
  const d0 = path(main);
  svg.innerHTML = ticks + (lines[0].solid ? '' : `<path d="${d0}L${x(lastI)},${H - B}L${x(main.findIndex(p => p.v != null))},${H - B}Z" fill="${lines[0].color}" opacity=".1"/>`) +
    lines.map((l, j) => `<path d="${path(l.pts)}" fill="none" stroke="${l.color}" stroke-width="${j && !l.solid ? 1.5 : 2.5}" ${j && !l.solid ? 'stroke-dasharray="4 3"' : ''} stroke-linejoin="round"/>`).join('') +
    `<circle cx="${x(lastI)}" cy="${y(main[lastI].v)}" r="4.5" fill="${lines[0].color}"/>` + lab;
}
new ResizeObserver(() => { for (const s of charts.keys()) draw(s); }).observe(document.body);
function withMA(series, range, color, lbl = dmy) {
  const c = series.map(p => p.c), m = sma(c, 20), s = series.slice(-range), mm = m.slice(-range);
  return [{ pts: s.map(p => ({ l: lbl(p.d), v: p.c })), color }, { pts: mm.map((v, i) => ({ l: '', v })), color: 'currentColor' }];
}
function segPick(el, attr, fn) {
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; for (const x of el.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b); fn(b.dataset[attr]); });
}

// ====== Điều hướng ======
const tabs = ['tong-quan', 'tai-chinh', 'vang-bac', 'chung-khoan', 'tien-ao', 'bds', 'xu-huong', 'kinh-doanh', 'van-tai', 'phap-luat'];
function route() {
  const hk = location.hash.slice(1).split('&')[0]; // Google tìm kiếm có thể gắn thêm &gsc... vào sau
  const k = tabs.includes(hk) ? hk : 'tong-quan';
  for (const t of tabs) $('t-' + t).classList.toggle('on', t === k);
  for (const a of $('nav').querySelectorAll('a')) a.getAttribute('href') === '#' + k ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  const mkt = ['vang-bac', 'chung-khoan', 'tien-ao'].includes(k);
  for (const a of document.querySelectorAll('#btm a')) (a.getAttribute('href') === '#' + k || (a.dataset.mk && mkt)) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  for (const a of document.querySelectorAll('.mk a')) a.getAttribute('href') === '#' + k ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  scrollTo({ top: 0 });
  for (const s of charts.keys()) draw(s);
  if (k === 'bds') initMap();
  if (k === 'tai-chinh') window.finRefresh?.();
}
addEventListener('hashchange', route);

// ====== Dữ liệu ======
let D = null;
async function loadData() {
  const urls = [`https://raw.githubusercontent.com/${REPO}/main/data/latest.json?t=${Date.now()}`, `data/latest.json?t=${Date.now()}`];
  for (const u of urls) { try { const r = await fetch(u, { cache: 'no-store' }); if (r.ok) return await r.json(); } catch {} }
  return null;
}

// ---- Tổng quan ----
let oRange = 30;
function renderOverview() {
  const w = D.world || {}, vn = (D.indices || []).find(i => i.sym === 'VNINDEX')?.series || [], btc = (D.coins || []).find(c => c.ma === 'BTC')?.series || [];
  const sjc = (D.goldHistory || []).map(p => ({ d: p.d, c: p.barSell })).filter(p => p.c);
  const usd = (D.world?.usdSeries || []);
  const S = [
    { k: 'gold', ten: 'Vàng thế giới', unit: 'USD/oz', s: w.goldSeries || [], color: '#d9a31c', d: 1 },
    { k: 'sjc', ten: 'Vàng SJC bán ra', unit: 'tr/lượng', s: sjc, color: '#b5651d', d: 2 },
    { k: 'vn', ten: 'VN-Index', unit: 'điểm', s: vn, color: '#0a8a4a', d: 2 },
    { k: 'btc', ten: 'Bitcoin', unit: 'USD', s: btc, color: '#f7931a', d: 0 },
    { k: 'silver', ten: 'Bạc thế giới', unit: 'USD/oz', s: w.silverSeries || [], color: '#7d8b96', d: 2 },
  ];
  // các ngày trong kỳ
  const end = new Date(); const days = [];
  for (let i = oRange - 1; i >= 0; i--) { const d = new Date(end - i * 864e5); days.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); }
  const at = (s, d) => { let v = null; for (const p of s) { if (p.d <= d) v = p.c; else break; } return v; };
  for (const x of S) { x.v = days.map(d => at(x.s, d)); x.first = x.v.find(v => v != null); x.last = x.v.at(-1); x.prev = x.s.length > 1 ? x.s.at(-2).c : null; }
  $('o-tiles').innerHTML = S.map(x => { const k = x.first && x.last ? (x.last / x.first - 1) * 100 : null; const sp = x.v.filter(v => v != null); const mn = Math.min(...sp), mx = Math.max(...sp);
    const path = sp.length > 1 ? sp.map((v, i) => `${i ? 'L' : 'M'}${(i / (sp.length - 1) * 100).toFixed(1)},${(28 - (v - mn) / ((mx - mn) || 1) * 26).toFixed(1)}`).join('') : '';
    return `<div class="tile"><small>${esc(x.ten)}</small><b>${num(x.last ?? x.s.at(-1)?.c, x.d)}</b><span>${x.prev && x.s.at(-1) ? pct((x.s.at(-1).c / x.prev - 1) * 100) + ' hôm nay' : ''}</span><small>${esc(x.unit)} · ${oRange} ngày: ${k == null ? '—' : (k >= 0 ? '+' : '') + num(k) + '%'}</small>${path ? `<svg viewBox="0 0 100 30" preserveAspectRatio="none" style="width:100%;height:36px;margin-top:6px"><path d="${path}" fill="none" stroke="${x.color}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>` : '<small>chưa đủ dữ liệu</small>'}</div>`; }).join('');
  const lines = S.filter(x => x.first).map(x => ({ pts: days.map((d, i) => ({ l: dmy(d), v: x.v[i] == null ? null : (x.v[i] / x.first - 1) * 100 })), color: x.color, solid: true }));
  if (lines.length) chart($('o-chart'), lines);
  $('o-legend').innerHTML = S.filter(x => x.first).map(x => `<span><span style="display:inline-block;width:14px;height:4px;border-radius:2px;background:${x.color};vertical-align:middle"></span> ${esc(x.ten)}</span>`).join('');
  const rows = days.slice().reverse().slice(0, Math.min(oRange, 30));
  $('o-table').innerHTML = `<table><thead><tr><th>Ngày</th>${S.map(x => `<th class="n">${esc(x.ten)}</th>`).join('')}</tr></thead><tbody>${rows.map(d => { const i = days.indexOf(d); return `<tr><td>${esc(dmy(d))}</td>${S.map(x => { const v = x.v[i], p = i > 0 ? x.v[i - 1] : null; return `<td class="n">${num(v, x.d)}${v != null && p ? `<br><small class="${v >= p ? 'up' : 'down'}">${v === p ? '0' : (v > p ? '+' : '') + num((v / p - 1) * 100)}%</small>` : ''}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table>`;
}
segPick($('o-range'), 'r', r => { oRange = +r; renderOverview(); });

function zone(series) {
  const s = series.filter(p => p.c != null), c = s.map(p => p.c); if (c.length < 25) return null;
  const last = c.at(-1), hi = Math.max(...c), lo = Math.min(...c), pos = hi > lo ? (last - lo) / (hi - lo) * 100 : 50;
  const m20 = sma(c, 20).at(-1), m50 = c.length >= 50 ? sma(c, 50).at(-1) : null, r = rsi(c);
  const trend = m50 == null ? (last >= m20 ? 1 : -1) : last >= m20 && last >= m50 ? 1 : last < m20 && last < m50 ? -1 : 0;
  const z = pos < 30 ? 'thấp' : pos > 70 ? 'cao' : 'giữa';
  let note;
  if (z === 'thấp' && trend === -1) note = 'Giá rẻ so với giai đoạn nhưng vẫn đang giảm, chưa thấy dấu hiệu tạo đáy.';
  else if (z === 'thấp' && trend >= 0) note = 'Giá ở vùng thấp và đã ngừng giảm: vùng giá hấp dẫn hơn bình thường, cần xác nhận thêm.';
  else if (z === 'giữa' && trend === 1) note = 'Giá ở giữa và đang đi lên: xu hướng thuận, giá chưa quá cao.';
  else if (z === 'giữa' && trend === -1) note = 'Giá ở giữa và đang đi xuống: nên chờ giá ổn định.';
  else if (z === 'giữa') note = 'Giá ở giữa, đi ngang: chưa có tín hiệu rõ.';
  else if (trend === 1) note = 'Giá ở vùng cao và vẫn tăng: xu hướng mạnh nhưng mua lúc này rủi ro điều chỉnh lớn hơn.';
  else note = 'Giá ở vùng cao và đã chững hoặc giảm: rủi ro điều chỉnh cao.';
  if (r != null && r > 70) note += ' RSI quá mua.'; if (r != null && r < 30) note += ' RSI quá bán, dễ có nhịp hồi.';
  return { last, pos, trend, r, z, note, from: s[0].d, n: c.length, m1: chgN(c, 21), w1: chgN(c, 5), hiPct: (last / hi - 1) * 100 };
}
let ZROWS = [], ZPREM = '', ovHist = [], ovCtx = null, ovBusy = false;
const vnToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
function ovContext() {
  return { tai_san: ZROWS.map(x => ({ ten: x.ten, gia: +x.last.toFixed(2), don_vi: x.unit, vi_tri_pct: Math.round(x.pos), xu_huong: x.trend, rsi: x.r == null ? null : Math.round(x.r), tuan_pct: x.w1 == null ? null : +x.w1.toFixed(2), thang_pct: x.m1 == null ? null : +x.m1.toFixed(2), cach_dinh_pct: +x.hiPct.toFixed(1), tu_ngay: x.from })), sjc: ZPREM.trim(), usd_vnd: D?.world?.usdvnd, so_hai_tham_lam: (D?.fearGreed || []).at(-1)?.v };
}
function renderOv(res) {
  const d = res?.data, out = $('ov-out');
  const rep = REPORT?.tong_quan ? `<p class="lead" style="font-size:15px;opacity:.95"><b>Báo cáo sáng ${esc(dmy(REPORT.ngay || ''))}:</b> ${esc(REPORT.tong_quan)}</p>` : '';
  if (!res) { out.innerHTML = rep || '<p class="lead">Chưa có nhận định nào. Bấm “Phân tích lại” để AI đọc toàn bộ số liệu.</p>'; return; }
  if (!d) { out.innerHTML = rep + `<p class="lead" style="white-space:pre-wrap">${esc(res.text || '')}</p>`; return; }
  const ord = { cao: 0, vua: 1, thap: 2 }, col = { cao: '#ffb3a6', vua: '#ffe08a', thap: '#cfe6dc' }, lab = { cao: 'Rất đáng chú ý', vua: 'Đáng chú ý', thap: 'Theo dõi' };
  const pts = (d.diem_nhan || []).slice().sort((a, b) => (ord[a.muc] ?? 3) - (ord[b.muc] ?? 3));
  out.innerHTML = `<p class="lead">${esc(d.tom_tat)}</p>
    <div class="cols">${pts.map(x => `<div class="pt" style="border-left-color:${col[x.muc] || '#cfe6dc'}"><small style="color:${col[x.muc] || '#cfe6dc'}">${esc(lab[x.muc] || 'Theo dõi')}${x.tai_san ? ' · ' + esc(x.tai_san) : ''}</small><div style="font-weight:700">${esc(x.tieu_de)}</div><div>${esc(x.noi_dung)}</div></div>`).join('')}</div>
    ${d.rui_ro_chung ? `<p style="margin:10px 0 0"><b style="color:#ffb3a6">Rủi ro chung:</b> ${esc(d.rui_ro_chung)}</p>` : ''}
    ${(d.can_theo_doi || []).length ? `<p style="margin:10px 0 0;font-weight:700">Cần theo dõi</p><ul class="pts" style="margin-top:2px">${d.can_theo_doi.map(z => `<li>${esc(z)}</li>`).join('')}</ul>` : ''}${rep}`;
}
function ovStamp(t) { $('ov-st').className = 'meta'; $('ov-st').textContent = t ? 'Phân tích lúc ' + new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) + (REPORT?.tong_quan ? ' · có dùng báo cáo sáng' : ' · chỉ dựa trên số liệu giá') : ''; }
async function runOv(auto) {
  if (ovBusy || !ZROWS.length) return; ovBusy = true;
  const b = $('ov-go'); b.disabled = true; const t0 = Date.now();
  if (!store.get('ov_last', null)) $('ov-out').innerHTML = '<div class="skel" style="width:90%"></div><div class="skel" style="width:75%"></div><div class="skel" style="width:60%"></div>';
  const tick = setInterval(() => { $('ov-st').className = 'meta'; $('ov-st').textContent = `AI đang đọc ${ZROWS.length} tài sản… ${Math.round((Date.now() - t0) / 1000)} giây`; }, 1000);
  ovCtx = ovContext();
  try {
    const r = await agCall({ mode: 'overview', context: ovCtx, report: REPORT?.tong_quan || '' });
    const saved = { t: Date.now(), day: vnToday(), data: r.data, text: r.text };
    store.set('ov_last', saved); renderOv(saved); clearInterval(tick); ovStamp(saved.t);
    ovHist = [{ role: 'user', text: 'Phân tích tổng quan' }, { role: 'model', text: (r.text || '').slice(0, 2500) }]; $('ov-chat').hidden = false;
  } catch (e) { clearInterval(tick); $('ov-st').className = 'meta'; $('ov-st').textContent = (auto ? 'Chưa tự phân tích được: ' : '') + e.message; const s = store.get('ov_last', null); renderOv(s); }
  finally { b.disabled = false; ovBusy = false; }
}
function initOv() {
  const s = store.get('ov_last', null);
  renderOv(s); if (s) { ovStamp(s.t); ovCtx = ovContext(); ovHist = [{ role: 'user', text: 'Phân tích tổng quan' }, { role: 'model', text: (s.text || '').slice(0, 2500) }]; $('ov-chat').hidden = !user; }
  if (!user) { $('ov-st').textContent = (s ? $('ov-st').textContent + ' · ' : '') + 'Bấm nút Đăng nhập ở góc trên để AI tự phân tích mỗi ngày.'; return; }
  if (!s || s.day !== vnToday()) runOv(true);
}
$('ov-go').onclick = () => runOv(false);
$('ov-chat').onsubmit = async e => {
  e.preventDefault(); const q = $('ov-q').value.trim(); if (!q) return; $('ov-q').value = '';
  const add = (me, txt) => { const d = document.createElement('div'); d.className = 'msg' + (me ? ' me' : ''); d.textContent = txt; $('ov-msgs').append(d); return d; };
  add(true, q); const w = add(false, 'Đang trả lời…');
  try { const r = await agCall({ mode: 'chat', question: q, context: ovCtx || ovContext(), history: ovHist }); w.textContent = r.text; ovHist.push({ role: 'user', text: q }, { role: 'model', text: r.text }); }
  catch (e2) { w.textContent = e2.message; }
};
function renderZones() {
  const rows = [];
  const add = (ten, series, unit, d = 2) => { const z = zone(series); if (z) rows.push({ ten, unit, d, ...z }); };
  const w = D.world || {};
  add('Vàng thế giới', w.goldSeries || [], 'USD/oz', 1);
  const gh = (D.goldHistory || []).filter(p => p.barSell);
  add('Vàng SJC miếng', gh.map(p => ({ d: p.d, c: p.barSell })), 'tr/lượng', 1);
  add('Bạc thế giới', w.silverSeries || [], 'USD/oz', 2);
  for (const i of (D.indices || []).filter(i => i.sym === 'VNINDEX')) add('VN-Index', i.series, 'điểm', 1);
  for (const s of D.stocks || []) add(s.sym, s.series, 'nghìn đ', 2);
  for (const c of (D.coins || []).slice(0, 3)) add(c.ma, c.series, 'USD', c.price < 10 ? 3 : 0);
  // mức chênh SJC so với thế giới
  const prem = gh.filter(p => p.world).map(p => p.barSell - p.world);
  let premNote = '';
  if (prem.length > 3) { const avg = prem.slice(0, -1).reduce((a, b) => a + b, 0) / (prem.length - 1); premNote = ` Chênh với thế giới ${num(prem.at(-1), 1)} tr/lượng, ${prem.at(-1) > avg * 1.1 ? 'cao hơn' : prem.at(-1) < avg * 0.9 ? 'thấp hơn' : 'gần bằng'} mức bình thường (${num(avg, 1)}).`; }
  else if (gh.length && w.goldVnd) premNote = ` SJC đang cao hơn thế giới ${num(gh.at(-1).barSell - w.goldVnd, 1)} tr/lượng (${num((gh.at(-1).barSell / w.goldVnd - 1) * 100, 0)}%).`;
  ZROWS = rows; ZPREM = premNote;
  const tr = t => t === 1 ? '<span class="up">Đang lên</span>' : t === -1 ? '<span class="down">Đang xuống</span>' : '<span class="mut">Đi ngang</span>';
  const zc = z => z === 'thấp' ? '#0a8a4a' : z === 'cao' ? '#ff6f59' : '#d9a31c';
  $('z-table').innerHTML = `<thead><tr><th>Tài sản</th><th class="n">Giá</th><th>Vị trí giá trong giai đoạn</th><th>Xu hướng</th><th class="n">RSI</th><th>Đánh giá</th></tr></thead><tbody>${rows.map(x => `<tr><td><b>${esc(x.ten)}</b><br><small class="mut">từ ${esc(dmy(x.from))}</small></td><td class="n">${num(x.last, x.d)}<br><small class="mut">${esc(x.unit)}</small></td>
  <td style="min-width:150px"><div style="position:relative;height:10px;border-radius:5px;background:linear-gradient(90deg,#0a8a4a33,#d9a31c33,#ff6f5933);margin:6px 0"><div style="position:absolute;left:calc(${x.pos.toFixed(0)}% - 6px);top:-3px;width:12px;height:16px;border-radius:4px;background:${zc(x.z)}"></div></div><small>Vùng ${esc(x.z)} · ${num(x.pos, 0)}%</small></td>
  <td>${tr(x.trend)}</td><td class="n">${num(x.r, 0)}</td><td style="font-size:14px">${esc(x.note + (x.ten === 'Vàng SJC miếng' ? premNote : ''))}</td></tr>`).join('')}</tbody>`;
}

// ---- Vàng ----
let vWhich = 'bar';
function renderVang() {
  const w = D.world || {}, g = D.gold || [], h = D.goldHistory || [];
  const bar = g.find(r => r.kind === 'mieng' && r.src === 'SJC') || g.find(r => r.kind === 'mieng');
  const ring = g.find(r => r.kind === 'nhan');
  const prev = h.length > 1 ? h.at(-2) : null;
  const gap = bar?.sell && w.goldVnd ? bar.sell - w.goldVnd : null;
  $('v-tiles').innerHTML = `
   <div class="tile"><small>SJC miếng · bán ra</small><b>${num(bar?.sell)}</b>${prev?.barSell && bar?.sell ? sgn(bar.sell - prev.barSell, ' tr') + ' ' : ''}<small>triệu đồng/lượng · mua ${num(bar?.buy)}</small></div>
   <div class="tile"><small>Nhẫn 9999 · bán ra (${esc(ring?.src || '')})</small><b>${num(ring?.sell)}</b>${prev?.ringSell && ring?.sell ? sgn(ring.sell - prev.ringSell, ' tr') + ' ' : ''}<small>triệu đồng/lượng · mua ${num(ring?.buy)}</small></div>
   <div class="tile"><small>Vàng thế giới</small><b>${num(w.gold, 1)}</b>${pct(w.goldPct)}<small>USD/ounce · quy đổi ${num(w.goldVnd)} tr/lượng</small></div>
   <div class="tile"><small>SJC cao hơn thế giới</small><b>${num(gap)}</b><small>triệu đồng/lượng${gap != null && w.goldVnd ? ' · ' + num(gap / w.goldVnd * 100, 1) + '%' : ''}</small></div>
   <div class="tile"><small>Bạc thế giới</small><b>${num(w.silver)}</b>${pct(w.silverPct)}<small>USD/ounce</small></div>
   <div class="tile"><small>Tỷ giá USD/VND</small><b>${num(w.usdvnd, 0)}</b><small>đồng</small></div>`;
  const kinds = { mieng: 'Vàng miếng', nhan: 'Nhẫn 9999', bac: 'Bạc' };
  $('v-table').innerHTML = g.length ? `<table class="stack"><thead><tr><th>Loại</th><th>Nơi</th><th class="n">Mua vào</th><th class="n">Bán ra</th><th class="n">Chênh mua–bán</th></tr></thead><tbody>${g.map(r => `<tr><td>${esc(r.name)}<br><small class="mut">${esc(kinds[r.kind] || '')}</small></td><td>${esc(r.src)}</td><td class="n">${num(r.buy)}</td><td class="n">${num(r.sell)}</td><td class="n">${r.buy && r.sell ? num(r.sell - r.buy) : '—'}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Chưa lấy được giá trong nước.</div>';
  drawVang();
  // tín hiệu: theo giá thế giới + chênh lệch trong nước
  const s = signals(w.goldSeries || [], { unit: ' USD', step: 'phiên' });
  if (gap != null && w.goldVnd) { const p = gap / w.goldVnd * 100; s.unshift({ k: p > 8 ? -1 : 0, t: `SJC đang đắt hơn giá thế giới quy đổi ${num(gap)} triệu/lượng (${num(p, 1)}%). ${p > 8 ? 'Mức chênh cao: nếu Nhà nước tăng cung, giá SJC có thể giảm dù thế giới đứng yên.' : 'Mức chênh vừa phải.'}` }); }
  if (bar?.buy && bar?.sell) s.push({ k: 0, t: `Mua rồi bán lại ngay SJC mất ${num(bar.sell - bar.buy)} triệu/lượng (${num((bar.sell - bar.buy) / bar.sell * 100, 1)}%): cần giá tăng hơn mức này mới có lãi.` });
  $('v-sig').innerHTML = sigHTML(s);
}
function drawVang() {
  const w = D.world || {}, h = D.goldHistory || [];
  let pts, note = '', color = '#d9a31c';
  if (vWhich === 'world') { chart($('v-chart'), withMA(w.goldSeries || [], 999, color)); note = 'USD/ounce, giá đóng cửa hằng ngày.'; }
  else if (vWhich === 'silver') { chart($('v-chart'), withMA(w.silverSeries || [], 999, '#8a9aa6')); note = 'USD/ounce.'; }
  else {
    const hh = h.filter(p => !p.noData).slice(-120);
    if (vWhich === 'bar') {
      chart($('v-chart'), [{ pts: hh.map(p => ({ l: dmy(p.d), v: p.barSell })), color }, { pts: hh.map(p => ({ l: '', v: p.barBuy })), color: '#b5651d', solid: true }, { pts: hh.map(p => ({ l: '', v: p.world })), color: 'currentColor' }]);
      note = 'Triệu đồng/lượng theo ngày. Vàng đậm: SJC bán ra; nâu: SJC mua vào; nét đứt: giá thế giới quy đổi.';
    } else {
      chart($('v-chart'), [{ pts: hh.map(p => ({ l: dmy(p.d), v: p.ringSjcSell ?? null })), color }, { pts: hh.map(p => ({ l: '', v: p.ringSjcBuy ?? null })), color: '#b5651d', solid: true }, { pts: hh.map(p => ({ l: '', v: p.ringSell ?? null })), color: '#7a4fd8', solid: true }]);
      note = 'Triệu đồng/lượng theo ngày. Vàng đậm: nhẫn SJC 9999 bán ra; nâu: mua vào; tím: nhẫn trơn PNJ bán ra (ghi từ 17/12).';
    }
  }
  $('v-cnote').textContent = note;
}
segPick($('v-which'), 'v', v => { vWhich = v; drawVang(); });

// ---- Chứng khoán ----
let cSel = null, cRange = 66;
function renderCK() {
  const ix = D.indices || [];
  $('c-tiles').innerHTML = ix.map(i => { const c = i.series.map(p => p.c); return `<div class="tile" style="cursor:pointer" data-sym="${esc(i.sym)}"><small>${esc(i.ten)}</small><b>${num(c.at(-1))}</b>${sgn(c.at(-1) - c.at(-2))} ${pct(chgN(c, 1))}<small>${i.series.length ? 'phiên ' + esc(dmy(i.series.at(-1).d)) : 'chưa có dữ liệu'}</small></div>`; }).join('');
  const st = D.stocks || [];
  $('c-table').innerHTML = `<table class="stack"><thead><tr><th>Mã</th><th class="n">Giá (nghìn đ)</th><th class="n">Hôm nay</th><th class="n">1 tuần</th><th class="n">1 tháng</th><th class="n">RSI</th><th>Xu hướng</th></tr></thead><tbody>${st.map(s => {
    const c = s.series.map(p => p.c), m20 = sma(c, 20).at(-1), r = rsi(c);
    return `<tr class="pick" data-sym="${esc(s.sym)}" tabindex="0"><td><b>${esc(s.sym)}</b></td><td class="n">${num(c.at(-1))}</td><td class="n">${pct(chgN(c, 1))}</td><td class="n">${pct(chgN(c, 5))}</td><td class="n">${pct(chgN(c, 21))}</td><td class="n ${r > 70 ? 'down' : r < 30 ? 'up' : ''}">${num(r, 0)}</td><td>${m20 == null ? '—' : c.at(-1) >= m20 ? '<span class="up">Trên MA20</span>' : '<span class="down">Dưới MA20</span>'}</td></tr>`; }).join('')}</tbody></table><p class="note">Muốn đổi danh sách mã, sửa tệp data/config.json trong repo (hoặc nhắn Claude).</p>`;
  selCK(cSel || 'VNINDEX');
}
function selCK(sym) {
  cSel = sym;
  const it = (D.indices || []).find(i => i.sym === sym) || (D.stocks || []).find(s => s.sym === sym); if (!it) return;
  $('c-title').textContent = it.ten || sym; $('c-sigt').textContent = 'Tín hiệu · ' + (it.ten || sym);
  chart($('c-chart'), withMA(it.series, cRange, '#0a8a4a'));
  $('c-sig').innerHTML = sigHTML(signals(it.series, { step: 'phiên' }));
  for (const r of $('c-table').querySelectorAll('tr.pick')) r.classList.toggle('sel', r.dataset.sym === sym);
  if (typeof agReset === 'function') try { agReset(); } catch {}
}
for (const id of ['c-tiles', 'c-table']) {
  $(id).addEventListener('click', e => { const t = e.target.closest('[data-sym]'); if (t) { selCK(t.dataset.sym); if (id === 'c-table') $('c-title').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  $(id).addEventListener('keydown', e => { const t = e.target.closest('[data-sym]'); if (t && e.key === 'Enter') selCK(t.dataset.sym); });
}
segPick($('c-range'), 'r', r => { cRange = +r; selCK(cSel); });

// ---- Hội đồng agent ----
let agHist = [], agCtx = null, REPORT = null;
function ctxFor(it) {
  const s = it.series, c = s.map(p => p.c), last = c.at(-1);
  const v = s.map(p => p.v).filter(Boolean);
  return { ma: it.sym, ten: it.ten || it.sym, phien_cuoi: s.at(-1)?.d, gia: last, ma20: sma(c, 20).at(-1), ma50: sma(c, 50).at(-1), rsi14: rsi(c), thay_doi_pct: { '1_phien': chgN(c, 1), '1_tuan': chgN(c, 5), '1_thang': chgN(c, 21), '3_thang': chgN(c, 63) }, cao_nhat: Math.max(...c), thap_nhat: Math.min(...c), kl_so_tb20: v.length > 21 ? v.at(-1) / (v.slice(-21, -1).reduce((a, b) => a + b, 0) / 20) : null, gia_10_phien: c.slice(-10), don_vi: it.ten ? 'điểm' : 'nghìn đồng' };
}
function agReset() {
  agHist = []; $('ag-out').innerHTML = ''; $('ag-msgs').innerHTML = ''; $('ag-chat').hidden = true; $('ag-st').textContent = '';
  $('ag-go').textContent = 'Hỏi các agent về ' + cSel;
  const r = REPORT?.ma?.[cSel];
  $('ag-report').innerHTML = r ? `<div style="background:var(--card);border-radius:10px;padding:10px;margin-bottom:10px"><b>Báo cáo sáng ${esc(dmy(REPORT.ngay || ''))}</b> <span class="note">(Claude viết)</span><p style="margin:6px 0 0;font-size:15px">${esc(r.tom_tat || '')}</p>${(r.theo_doi || []).length ? `<ul class="pts" style="font-size:14px">${r.theo_doi.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${(r.nguon || []).filter(s => /^https:\/\//.test(s.url || '')).slice(0, 4).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener" style="font-size:13px;margin-right:8px">${esc(s.ten || 'Nguồn')}</a>`).join('')}</div>` : '';
}
async function agCall(body) {
  if (!sb) throw new Error('Chưa kết nối máy chủ.');
  if (!user) throw new Error('Cần đăng nhập (nút ở góc trên) để dùng agent.');
  const { data, error } = await sb.functions.invoke('stock-agent', { body });
  if (error) { let m = error.message; try { const j = await error.context.json(); m = j.error || m; } catch {} throw new Error(m === 'missing_key' ? 'Chưa gắn khóa Gemini trên Supabase.' : /429|quota/i.test(m) ? 'Hết lượt miễn phí của Gemini, thử lại sau ít phút.' : m); }
  return data;
}
const DIEM = d => d == null ? '' : `<span class="${d > 0 ? 'up' : d < 0 ? 'down' : 'mut'}" style="font-weight:700">${d > 0 ? '+' : ''}${esc(d)}</span>`;
$('ag-go').onclick = async () => {
  const it = (D.indices || []).find(i => i.sym === cSel) || (D.stocks || []).find(s => s.sym === cSel); if (!it) return;
  agCtx = ctxFor(it); const b = $('ag-go'); b.disabled = true; const t0 = Date.now();
  const tick = setInterval(() => $('ag-st').textContent = `4 agent đang phân tích ${cSel}… ${Math.round((Date.now() - t0) / 1000)} giây`, 1000);
  try {
    const rp = REPORT?.ma?.[cSel]; const r = await agCall({ sym: cSel, mode: 'analyze', context: agCtx, report: rp ? [rp.tom_tat, ...(rp.theo_doi || [])].join(' ') : '' }); const d = r.data;
    $('ag-st').textContent = '';
    if (!d) { $('ag-out').innerHTML = `<p style="white-space:pre-wrap">${esc(r.text)}</p>`; }
    else {
      const k = d.ky_thuat || {}, c = d.co_ban || {}, x = d.rui_ro || {}, t = d.tong_hop || {};
      const card = (ten, body) => `<div style="border-top:1px solid var(--line);padding:10px 0"><b>${ten}</b><div style="font-size:15px;margin-top:4px">${body}</div></div>`;
      $('ag-out').innerHTML = `<div style="padding:10px;border-radius:10px;background:var(--card);margin-bottom:6px"><small class="mut">Agent tổng hợp</small><div style="font:700 22px/1.2 'Inter Tight',sans-serif" class="${/tích cực/i.test(t.xu_huong) ? 'up' : /tiêu cực/i.test(t.xu_huong) ? 'down' : ''}">${esc(t.xu_huong || '—')}</div>${t.vung_gia ? `<small>Vùng giá: ${esc(t.vung_gia)}</small>` : ''}${REPORT?.ma?.[cSel] ? '<br><small class="mut">Có dùng tin tức từ báo cáo sáng.</small>' : '<br><small class="mut">Chưa có tin tức mới cho mã này: agent phân tích theo số liệu giá và hiểu biết chung; báo cáo sáng sẽ bổ sung tin.</small>'}</div>` +
        card(`Agent kỹ thuật ${DIEM(k.diem)}`, esc(k.nhan_dinh)) + card(`Agent tin tức và cơ bản ${DIEM(c.diem)}`, esc(c.nhan_dinh)) +
        card('Agent rủi ro', esc(x.nhan_dinh) + `<div class="note" style="margin-top:4px">Hỗ trợ ${num(x.vung_ho_tro)} · Kháng cự ${num(x.vung_khang_cu)} · Mức cảnh báo ${num(x.muc_canh_bao)}</div>`) +
        card('Kịch bản', `<span class="up">Tăng:</span> ${esc(t.kich_ban_tang)}<br><span class="down">Giảm:</span> ${esc(t.kich_ban_giam)}${(t.theo_doi || []).length ? `<ul class="pts">${t.theo_doi.map(z => `<li>${esc(z)}</li>`).join('')}</ul>` : ''}`) +
        ((r.sources || []).length ? `<div class="note">Nguồn: ${r.sources.filter(s => /^https:\/\//.test(s.url)).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || 'link')}</a>`).join(' · ')}</div>` : '');
    }
    agHist = [{ role: 'user', text: 'Phân tích ' + cSel }, { role: 'model', text: r.text.slice(0, 2500) }]; $('ag-chat').hidden = false;
  } catch (e) { $('ag-st').className = 'status err'; $('ag-st').textContent = e.message; setTimeout(() => $('ag-st').className = 'status', 8000); }
  finally { clearInterval(tick); b.disabled = false; }
};
$('ag-chat').onsubmit = async e => {
  e.preventDefault(); const q = $('ag-q').value.trim(); if (!q) return; $('ag-q').value = '';
  const add = (who, txt) => { const d = document.createElement('div'); d.style.cssText = `padding:8px 10px;border-radius:10px;margin:6px 0;white-space:pre-wrap;font-size:15px;${who === 'user' ? 'background:var(--card);margin-left:20%' : 'border:1px solid var(--line)'}`; d.textContent = txt; $('ag-msgs').append(d); return d; };
  add('user', q); const w = add('model', 'Đang trả lời…');
  try { const r = await agCall({ sym: cSel, mode: 'chat', question: q, context: agCtx, history: agHist }); w.textContent = r.text; agHist.push({ role: 'user', text: q }, { role: 'model', text: r.text }); }
  catch (e2) { w.textContent = e2.message; }
};
fetch(`https://raw.githubusercontent.com/${REPO}/main/data/analysis.json?t=${Date.now()}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => { if (j) { REPORT = j; if (cSel) agReset(); if (!ovBusy && ZROWS.length) renderOv(store.get('ov_last', null)); } }).catch(() => {});

// ---- Tiền ảo ----
let tSel = 'BTC', tRange = 90;
function renderCoin() {
  const cs = D.coins || [], fg = D.fearGreed || [];
  const f = fg.at(-1);
  const viFG = { 'Extreme Fear': 'Cực kỳ sợ hãi', Fear: 'Sợ hãi', Neutral: 'Trung lập', Greed: 'Tham lam', 'Extreme Greed': 'Cực kỳ tham lam' };
  $('t-tiles').innerHTML = cs.slice(0, 4).map(c => `<div class="tile" style="cursor:pointer" data-ma="${esc(c.ma)}"><small>${esc(c.ma)} · ${esc(c.ten)}</small><b>$${num(c.price, c.price < 10 ? 4 : 0)}</b>${pct(c.pct24)}<small>24 giờ</small></div>`).join('') +
    `<div class="tile"><small>Sợ hãi – tham lam</small><b>${num(f?.v, 0)}</b><span>${esc(viFG[f?.label] || f?.label || '')}</span></div>`;
  $('t-table').innerHTML = `<table class="stack"><thead><tr><th>Đồng</th><th class="n">Giá (USD)</th><th class="n">≈ VND</th><th class="n">24 giờ</th><th class="n">7 ngày</th><th class="n">RSI</th></tr></thead><tbody>${cs.map(c => `<tr class="pick" data-ma="${esc(c.ma)}" tabindex="0"><td><b>${esc(c.ma)}</b> ${esc(c.ten)}</td><td class="n">${num(c.price, c.price < 10 ? 4 : 2)}</td><td class="n">${num(c.price * (D.world?.usdvnd || 0), 0)}</td><td class="n">${pct(c.pct24)}</td><td class="n">${pct(c.pct7)}</td><td class="n">${num(rsi(c.series.map(p => p.c)), 0)}</td></tr>`).join('')}</tbody></table>`;
  chart($('t-fg'), [{ pts: fg.map(p => ({ l: dmy(p.d), v: p.v })), color: '#f7931a' }]);
  selCoin(tSel);
}
function selCoin(ma) {
  tSel = ma; const c = (D.coins || []).find(x => x.ma === ma); if (!c) return;
  $('t-title').textContent = c.ten; $('t-sigt').textContent = 'Tín hiệu · ' + c.ma;
  chart($('t-chart'), withMA(c.series, tRange, '#f7931a'));
  $('t-sig').innerHTML = sigHTML(signals(c.series, { unit: ' USD', step: 'ngày' }));
  for (const r of $('t-table').querySelectorAll('tr.pick')) r.classList.toggle('sel', r.dataset.ma === ma);
}
for (const id of ['t-tiles', 't-table']) {
  $(id).addEventListener('click', e => { const t = e.target.closest('[data-ma]'); if (t) selCoin(t.dataset.ma); });
  $(id).addEventListener('keydown', e => { const t = e.target.closest('[data-ma]'); if (t && e.key === 'Enter') selCoin(t.dataset.ma); });
}
segPick($('t-range'), 'r', r => { tRange = +r; selCoin(tSel); });

// ====== Bất động sản ======
let openPlot = -1;
let sb = null, user = null, plots = [], map = null, layer = null, picking = false;
if (window.supabase && !SUPABASE_URL.startsWith('__')) sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const dg = (o, p) => o.don_gia != null && o.don_gia !== '' ? +o.don_gia : (o.gia_ty != null && o.gia_ty !== '' && p.dt ? o.gia_ty * 1000 / p.dt : null);
function coords(s) { const m = String(s || '').match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/); return m ? { lat: +m[1], lng: +m[2] } : null; }
const mapUrl = p => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.lat != null ? `${p.lat},${p.lng}` : p.dia_chi || '');

let gMode = 'in';
const skipKey = 'dt_skip_login';
const skipped = () => { try { return localStorage.getItem(skipKey) === '1'; } catch { return false; } };
function gateMode(m) {
  gMode = m;
  $('g-t-in').setAttribute('aria-selected', m === 'in'); $('g-t-up').setAttribute('aria-selected', m === 'up');
  $('g-pw-w').hidden = m === 'forgot'; $('g-pw2-w').hidden = !(m === 'up' || m === 'reset'); $('g-em').parentElement && ($('g-em').hidden = $('g-em').previousElementSibling.hidden = m === 'reset');
  $('g-pw').autocomplete = m === 'in' ? 'current-password' : 'new-password';
  $('g-go').textContent = { in: 'Đăng nhập', up: 'Tạo tài khoản', forgot: 'Gửi link đặt lại mật khẩu', reset: 'Lưu mật khẩu mới' }[m];
  $('g-sub').textContent = { in: 'Đăng nhập để dữ liệu của bạn được lưu và xem được trên mọi máy.', up: 'Tạo tài khoản bằng email. Sau khi đăng ký, mở email và bấm link xác nhận.', forgot: 'Nhập email đã đăng ký, chúng tôi gửi link để đặt mật khẩu mới.', reset: 'Đặt mật khẩu mới cho tài khoản của bạn.' }[m];
  $('g-forgot').textContent = m === 'in' ? 'Quên mật khẩu?' : '← Quay lại đăng nhập';
  $('g-st').textContent = ''; $('g-st').className = 'status';
}
function showGate(on) { $('gate').hidden = !on; document.body.style.overflow = on ? 'hidden' : ''; if (on) setTimeout(() => (gMode === 'reset' ? $('g-pw') : $('g-em')).focus(), 50); }
function initGate() {
  $('g-t-in').onclick = () => gateMode('in'); $('g-t-up').onclick = () => gateMode('up');
  $('g-forgot').onclick = () => gateMode(gMode === 'in' ? 'forgot' : 'in');
  $('g-eye').onclick = () => { const p = $('g-pw'), sh = p.type === 'password'; p.type = sh ? 'text' : 'password'; $('g-eye').textContent = sh ? 'Ẩn' : 'Hiện'; };
  $('g-f').onsubmit = async e => {
    e.preventDefault();
    const st = $('g-st'), em = $('g-em').value.trim(), pw = $('g-pw').value, say = (t, err) => { st.className = err ? 'status err' : 'status'; st.textContent = t; };
    if (gMode !== 'reset' && !/^\S+@\S+\.\S+$/.test(em)) return say('Email chưa đúng.', 1);
    if (gMode !== 'forgot' && pw.length < 6) return say('Mật khẩu cần ít nhất 6 ký tự.', 1);
    if ((gMode === 'up' || gMode === 'reset') && pw !== $('g-pw2').value) return say('Hai mật khẩu chưa khớp.', 1);
    $('g-go').disabled = true; say('Đang xử lý…');
    try {
      if (gMode === 'in') {
        const { error } = await sb.auth.signInWithPassword({ email: em, password: pw });
        if (error) say(error.message === 'Invalid login credentials' ? 'Sai email hoặc mật khẩu.' : error.message === 'Email not confirmed' ? 'Email chưa xác nhận: mở hộp thư, bấm link xác nhận rồi đăng nhập lại.' : error.message, 1);
      } else if (gMode === 'up') {
        const { data, error } = await sb.auth.signUp({ email: em, password: pw, options: { emailRedirectTo: location.origin + location.pathname } });
        if (error) say(/registered/i.test(error.message) ? 'Email này đã có tài khoản, hãy đăng nhập.' : error.message, 1);
        else if (!data.session) { gateMode('in'); say('Đã tạo tài khoản. Mở email, bấm link xác nhận rồi đăng nhập tại đây.'); }
      } else if (gMode === 'forgot') {
        const { error } = await sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname });
        say(error ? error.message : 'Đã gửi. Mở email và bấm link để đặt mật khẩu mới.', !!error);
      } else {
        const { error } = await sb.auth.updateUser({ password: pw });
        if (error) say(error.message, 1); else { say('Đã đổi mật khẩu.'); setTimeout(() => showGate(false), 800); }
      }
    } finally { $('g-go').disabled = false; }
  };
}
// Nút ⟳ Cập nhật: nhờ GitHub chạy bộ lấy dữ liệu ngay (nếu đã cài GH_TOKEN), chờ có số mới rồi tải lại app
async function refreshAll() {
  const b = $('w-rf'), up = $('upd'), before = D?.updated || '';
  const reload = () => location.replace(location.pathname + '?r=' + Date.now() + location.hash);
  b.disabled = true; b.textContent = '⟳ Đang cập nhật…';
  let started = false;
  if (sb && user) { try { const { data } = await sb.functions.invoke('refresh'); started = !!data?.ok; } catch {} }
  if (!started) { reload(); return; }
  up.textContent = 'Đang lấy giá và tin mới, khoảng 2–4 phút…';
  const t0 = Date.now();
  const poll = async () => {
    try { const j = await (await fetch(`https://raw.githubusercontent.com/${REPO}/main/data/latest.json?t=${Date.now()}`, { cache: 'no-store' })).json(); if (j.updated && j.updated > before) { up.textContent = 'Đã có dữ liệu mới, đang tải lại…'; setTimeout(reload, 1500); return; } } catch {}
    if (Date.now() - t0 > 6 * 60e3) { up.textContent = 'Chưa thấy dữ liệu mới, tải lại app.'; setTimeout(reload, 1500); return; }
    up.textContent = `Đang lấy giá và tin mới… ${Math.round((Date.now() - t0) / 1000)} giây`; setTimeout(poll, 15000);
  };
  setTimeout(poll, 20000);
}
function renderAuth() {
  const a = $('auth'), w = $('who');
  const rf = '<button class="ghost" id="w-rf" title="Lấy dữ liệu mới" aria-label="Cập nhật dữ liệu">⟳ Cập nhật</button>';
  if (!sb) { a.innerHTML = '<p class="note" style="margin:0">Đang lưu trong trình duyệt này.</p>'; w.innerHTML = ''; return; }
  if (user) {
    w.innerHTML = rf + `<span title="${esc(user.email)}">👤 ${esc(user.email.split('@')[0])}</span><button class="ghost" id="w-out">Đăng xuất</button>`; $('w-rf').onclick = refreshAll;
    $('w-out').onclick = () => sb.auth.signOut();
    a.innerHTML = `<p class="note" style="margin:0">Đã đăng nhập <b>${esc(user.email)}</b> · sổ lưu trên mây, xem được ở mọi máy.</p>`;
    if (gMode !== 'reset') showGate(false);
    return;
  }
  w.innerHTML = rf + '<button id="w-in">Đăng nhập</button>'; $('w-rf').onclick = refreshAll; $('w-in').onclick = () => { gateMode('in'); showGate(true); };
  a.innerHTML = '<div class="row" style="justify-content:space-between"><span class="note" style="margin:0">Chưa đăng nhập: sổ chỉ lưu trong trình duyệt này.</span><button class="sm" id="a-in">Đăng nhập / Đăng ký</button></div>';
  $('a-in').onclick = () => { gateMode('in'); showGate(true); };
}
async function loadPlots() {
  if (sb && user) {
    const { data, error } = await sb.from('dt_plots').select('id,data').order('created_at');
    if (!error) {
      plots = data.map(r => ({ ...r.data, id: r.id }));
      const local = store.get('plots', []);
      if (local.length) { for (const p of local) { const { id, ...rest } = p; const { data: ins } = await sb.from('dt_plots').insert({ data: rest }).select('id').single(); if (ins) plots.push({ ...rest, id: ins.id }); } store.set('plots', []); }
    }
  } else plots = store.get('plots', []);
  renderPlots();
  loadPrices();
}
async function savePlot(p) {
  if (sb && user) {
    const { id, ...rest } = p;
    if (id && !String(id).startsWith('l')) await sb.from('dt_plots').update({ data: rest, updated_at: new Date().toISOString() }).eq('id', id);
    else { const { data } = await sb.from('dt_plots').insert({ data: rest }).select('id').single(); if (data) p.id = data.id; }
  } else { if (!p.id) p.id = 'l' + Date.now(); store.set('plots', plots); }
}
async function delPlot(p) { plots = plots.filter(x => x !== p); if (sb && user && !String(p.id).startsWith('l')) await sb.from('dt_plots').delete().eq('id', p.id); else store.set('plots', plots); }

// ====== Bản đồ giá: mỗi lần ghi giá là một điểm lưu riêng, xóa tin/lô đất vẫn còn ======
let prices = [], mapMode = store.get('map_mode', 'so'), priceRange_ = store.get('price_rg', 'all');
async function loadPrices() {
  if (sb && user) { const { data } = await sb.from('dt_price').select('id,data').order('created_at'); prices = (data || []).map(r => ({ ...r.data, id: r.id })); }
  else prices = store.get('prices', []);
  // Lần đầu: lấy các lần ghi giá cũ trong sổ làm điểm giá
  if (!prices.length && plots.some(p => (p.obs || []).length)) for (const p of plots) for (const o of p.obs || []) await addPrice(p, o, true);
  drawPins(); renderPriceAreas();
}
async function addPrice(p, o, quiet) {
  const don = dg(o, p);
  const x = { d: o.d || today10(), lat: p.lat ?? null, lng: p.lng ?? null, gia_ty: o.gia_ty ?? null, don_gia: don != null ? Math.round(don * 10) / 10 : null, dt: p.dt ?? null, loai: p.loai || '', ten: p.ten || '', dia_chi: p.dia_chi || '', nguon: o.nguon || '', url: p.url || '', plot: p.id || null, luc: new Date().toISOString() };
  if (x.don_gia == null && x.gia_ty == null) return;
  if (sb && user) { const { data } = await sb.from('dt_price').insert({ data: x }).select('id').single(); if (data) x.id = data.id; }
  prices.push(x); if (!(sb && user)) store.set('prices', prices);
  if (!quiet) { drawPins(); renderPriceAreas(); }
}
async function movePrices(p) { // chỉ sửa vị trí khi anh chỉnh lại tọa độ của chính lô đó
  for (const x of prices.filter(x => x.plot && x.plot === p.id)) { x.lat = p.lat; x.lng = p.lng; if (sb && user && x.id) { const { id, ...d } = x; await sb.from('dt_price').update({ data: d }).eq('id', id); } }
  if (!(sb && user)) store.set('prices', prices);
}
const areaOf = x => { const a = String(x.dia_chi || '').split(',').map(t => t.trim()).filter(t => t && !/hải phòng|việt nam/i.test(t)); return a.at(-1) || 'Không rõ'; };
const inRange = x => priceRange_ === 'all' || x.d >= new Date(Date.now() - +priceRange_ * 30.4 * 864e5).toISOString().slice(0, 10);
const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length ? (b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2) : null; };
function priceColor(v, lo, hi) { const t = hi > lo ? Math.min(1, Math.max(0, (v - lo) / (hi - lo))) : .5; const h = 130 - t * 130; return `hsl(${h} 75% 42%)`; }
function renderPriceAreas() {
  const el = $('pm-areas'); if (!el) return;
  const pts = prices.filter(x => x.don_gia != null && inRange(x)), g = {};
  for (const x of pts) (g[areaOf(x)] ||= []).push(x);
  const rows = Object.entries(g).map(([k, a]) => ({ k, n: a.length, med: median(a.map(x => x.don_gia)), lo: Math.min(...a.map(x => x.don_gia)), hi: Math.max(...a.map(x => x.don_gia)), last: a.map(x => x.d).sort().at(-1) })).sort((a, b) => b.med - a.med);
  el.innerHTML = rows.length ? `<table><thead><tr><th>Khu vực</th><th class="n">Trung vị tr/m²</th><th class="n">Thấp–cao</th><th class="n">Số điểm</th><th>Gần nhất</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.k)}</td><td class="n"><b>${num(r.med, 1)}</b></td><td class="n">${num(r.lo, 1)}–${num(r.hi, 1)}</td><td class="n">${r.n}</td><td>${esc(dmy(r.last))}</td></tr>`).join('')}</tbody></table>` : '<p class="note">Chưa có điểm giá nào có đơn giá (cần giá và diện tích).</p>';
  $('pm-count').textContent = `${prices.length} điểm giá đã lưu${prices.length ? ' · từ ' + dmy(prices.map(x => x.d).sort()[0]) : ''}`;
}
function drawPriceLayer(fit) {
  const pts = prices.filter(x => x.lat != null && x.don_gia != null && inRange(x));
  const vals = pts.map(x => x.don_gia).sort((a, b) => a - b), lo = vals[Math.floor(vals.length * .1)] ?? 0, hi = vals[Math.floor(vals.length * .9)] ?? 1, b = [];
  for (const x of pts) {
    const m = L.circleMarker([x.lat, x.lng], { radius: 9, color: '#fff', weight: 2, fillColor: priceColor(x.don_gia, lo, hi), fillOpacity: .9 }).addTo(layer);
    const el = document.createElement('div'); el.style.maxWidth = '230px';
    const h = document.createElement('b'); h.textContent = `${num(x.don_gia, 1)} tr/m²`; el.append(h);
    const t = document.createElement('div'); t.textContent = `${x.gia_ty != null ? num(x.gia_ty) + ' tỷ · ' : ''}${x.dt ? num(x.dt, 0) + ' m² · ' : ''}ngày ${dmy(x.d)}/${String(x.d).slice(0, 4)}`; el.append(t);
    const n = document.createElement('div'); n.style.cssText = 'font-size:12px;opacity:.75;margin-top:4px'; n.textContent = [x.ten, x.dia_chi, x.nguon].filter(Boolean).join(' · '); el.append(n);
    if (/^https:\/\//.test(x.url || '')) { const a = document.createElement('a'); a.href = x.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Tin gốc (có thể đã gỡ)'; a.style.display = 'block'; a.style.marginTop = '4px'; el.append(a); }
    m.bindPopup(el); b.push([x.lat, x.lng]);
  }
  $('map-note').innerHTML = pts.length ? `Bản đồ giá: ${pts.length} điểm · màu theo đơn giá <span style="color:hsl(130 75% 42%)">●</span> rẻ ≤ ${num(lo, 0)} → <span style="color:hsl(0 75% 42%)">●</span> đắt ≥ ${num(hi, 0)} tr/m². Điểm giá vẫn giữ khi anh xóa lô đất hoặc tin rao.` : 'Chưa có điểm giá có tọa độ trong khoảng thời gian này.';
  if (b.length && fit) map.fitBounds(b, { padding: [40, 40], maxZoom: 16 });
}

function initMap() {
  if (map || !window.L) return;
  map = L.map('map', { zoomControl: true }).setView([20.84, 106.72], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
  layer = L.layerGroup().addTo(map);
  map.on('click', e => { if (!picking) return; setPick(e.latlng.lat, e.latlng.lng, 'chọn trên bản đồ'); picking = false; $('map').classList.remove('picking'); $('p-form').scrollIntoView({ behavior: 'smooth' }); });
  drawPins();
}
let pickMarker = null;
function setPick(lat, lng, how) {
  $('p-td').value = `${lat.toFixed(6)}, ${lng.toFixed(6)}`; $('g-st').className = 'status'; $('g-st').textContent = 'Đã ghim: ' + how + '.';
  if (map) { pickMarker?.remove(); pickMarker = L.circleMarker([lat, lng], { radius: 10, color: '#b9e57a', weight: 3, fillOpacity: .4 }).addTo(map); }
}
const markers = new Map(); let fitted = false;
const okImg = u => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u || '');
function drawPins(fit) {
  if (!map) return; layer.clearLayers(); markers.clear(); const b = [];
  if (mapMode === 'gia') { drawPriceLayer(fit); return; }
  $('map-note').textContent = 'Chấm xanh: giá tăng so với lần ghi đầu; đỏ: giảm; xám: chưa đủ dữ liệu.';
  for (const p of plots) {
    if (p.lat == null) continue;
    const ob = [...(p.obs || [])].sort((a, z) => a.d < z.d ? -1 : 1).filter(o => dg(o, p) != null);
    const ch = ob.length > 1 ? dg(ob.at(-1), p) / dg(ob[0], p) - 1 : null;
    const col = ch == null ? '#8a9aa6' : ch >= 0 ? '#0a8a4a' : '#ff6f59';
    const img = (p.anh || []).find(okImg);
    const icon = img
      ? L.divIcon({ className: '', iconSize: [52, 52], iconAnchor: [26, 26], popupAnchor: [0, -24], html: `<div style="width:52px;height:52px;border-radius:50%;border:3px solid ${col};background:#fff center/cover no-repeat url('${img}');box-shadow:0 2px 6px rgba(0,0,0,.4)"></div>` })
      : L.divIcon({ className: '', iconSize: [22, 22], iconAnchor: [11, 11], popupAnchor: [0, -10], html: `<div style="width:22px;height:22px;border-radius:50%;border:3px solid #fff;background:${col};box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>` });
    const m = L.marker([p.lat, p.lng], { icon, draggable: true, title: p.ten }).addTo(layer);
    m.on('dragend', async () => { const ll = m.getLatLng(); p.lat = ll.lat; p.lng = ll.lng; p.muc = 'anh chỉnh trên bản đồ'; await savePlot(p); await movePrices(p); renderPlots(false); });
    const el = document.createElement('div'); el.style.maxWidth = '240px';
    const h = document.createElement('b'); h.textContent = p.ten; el.append(h);
    const t = document.createElement('div'); t.textContent = ob.length ? `${num(dg(ob.at(-1), p), 1)} tr/m²${ch != null ? ` (${ch >= 0 ? '+' : ''}${num(ch * 100, 1)}%)` : ''}${ob.at(-1)?.gia_ty ? ' · ' + num(ob.at(-1).gia_ty) + ' tỷ' : ''}` : 'Chưa có giá'; el.append(t);
    for (const u of (p.anh || []).filter(okImg).slice(0, 2)) { const im = document.createElement('img'); im.src = u; im.alt = ''; im.style.cssText = 'width:100%;border-radius:8px;margin-top:6px;display:block'; el.append(im); }
    if (/^https:\/\//.test(p.url || '')) { const a = document.createElement('a'); a.href = p.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Xem tin gốc'; a.style.display = 'block'; a.style.marginTop = '6px'; el.append(a); }
    const hint = document.createElement('div'); hint.style.cssText = 'font-size:12px;opacity:.7;margin-top:4px'; hint.textContent = 'Giữ và kéo điểm ghim để chỉnh vị trí.'; el.append(hint);
    m.bindPopup(el); markers.set(p, m); b.push([p.lat, p.lng]);
  }
  if (b.length && (fit || !fitted)) { map.fitBounds(b, { padding: [40, 40], maxZoom: 16 }); fitted = true; }
}
function focusPlot(p) {
  initMap(); if (!map || p.lat == null) return;
  $('map').scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => { map.invalidateSize(); map.setView([p.lat, p.lng], 17); markers.get(p)?.openPopup(); }, 400);
}
async function shrink(file) {
  const bmp = await createImageBitmap(file); const k = Math.min(1, 720 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.72);
}

$('p-ngay').value = today10();
function syncMapMode() { for (const b of $('pm-mode').children) b.setAttribute('aria-pressed', b.dataset.m === mapMode); $('pm-rg').hidden = mapMode !== 'gia'; $('pm-rg').value = priceRange_; }
$('pm-mode').onclick = e => { const b = e.target.closest('[data-m]'); if (!b) return; mapMode = b.dataset.m; store.set('map_mode', mapMode); syncMapMode(); initMap(); drawPins(true); };
$('pm-rg').onchange = () => { priceRange_ = $('pm-rg').value; store.set('price_rg', priceRange_); drawPins(true); renderPriceAreas(); };
syncMapMode();
$('p-add').onclick = () => { $('p-form').hidden = false; $('p-ten').focus(); };
$('p-cancel').onclick = () => { $('p-form').hidden = true; pickMarker?.remove(); };
$('g-map').onclick = () => { initMap(); picking = true; $('map').classList.add('picking'); $('g-st').textContent = 'Bấm vào đúng vị trí trên bản đồ phía trên.'; $('map').scrollIntoView({ behavior: 'smooth' }); };
$('g-me').onclick = () => { if (!navigator.geolocation) return; $('g-st').textContent = 'Đang lấy vị trí…'; navigator.geolocation.getCurrentPosition(p => { setPick(p.coords.latitude, p.coords.longitude, 'vị trí hiện tại (sai số ~' + Math.round(p.coords.accuracy) + ' m)'); map?.setView([p.coords.latitude, p.coords.longitude], 17); }, e => { $('g-st').className = 'status err'; $('g-st').textContent = 'Không lấy được vị trí: ' + e.message; }, { enableHighAccuracy: true, timeout: 15000 }); };
async function geocode(q) {
  const tries = [q, q.replace(/^(số\s*)?\d+[^,]*,\s*/i, ''), q.split(',').slice(-3).join(',')];
  for (const t of tries) {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=vn&accept-language=vi&q=' + encodeURIComponent(t));
    const j = await r.json(); if (j[0]) return { lat: +j[0].lat, lng: +j[0].lon, how: t === q ? 'theo địa chỉ' : 'gần đúng theo “' + t.trim() + '”', name: j[0].display_name };
    await new Promise(r => setTimeout(r, 1100));
  }
  return null;
}
$('g-addr').onclick = async () => {
  const q = $('p-dc').value.trim(); if (!q) { $('p-dc').focus(); return; }
  $('g-st').className = 'status'; $('g-st').textContent = 'Đang tìm…';
  try { const g = await geocode(q); if (!g) throw new Error('không thấy địa chỉ'); setPick(g.lat, g.lng, g.how); map?.setView([g.lat, g.lng], 16); }
  catch (e) { $('g-st').className = 'status err'; $('g-st').textContent = 'Không tìm được (' + e.message + '). Thử “Chọn trên bản đồ”.'; }
};
$('p-form').onsubmit = async e => {
  e.preventDefault();
  let c = coords($('p-td').value);
  if (!c) { try { const g = await geocode($('p-dc').value.trim()); if (g) c = g; } catch {} }
  const g = parseFloat($('p-gia').value);
  const p = { ten: $('p-ten').value.trim(), dia_chi: $('p-dc').value.trim(), lat: c?.lat ?? null, lng: c?.lng ?? null, dt: parseFloat($('p-dt').value) || null, loai: $('p-loai').value, obs: [] };
  if (!isNaN(g)) p.obs.push({ d: $('p-ngay').value || today10(), gia_ty: g, don_gia: null, nguon: $('p-ng').value.trim() });
  plots.push(p); await savePlot(p); if (p.obs[0]) await addPrice(p, p.obs[0]);
  $('p-form').reset(); $('p-ngay').value = today10(); $('p-form').hidden = true; $('g-st').textContent = ''; pickMarker?.remove();
  renderPlots();
};
// Giấy tờ lô đất: kho riêng tư theo tài khoản (thư mục <user>/<lô>/)
async function loadFiles(p) {
  const el = document.querySelector(`.hs-files[data-files="${CSS.escape(String(p?.id || ''))}"]`); if (!el || !sb || !user || !p.id || String(p.id).startsWith('l')) return;
  const dir = `${user.id}/${p.id}`;
  const { data, error } = await sb.storage.from('hoso').list(dir, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });
  if (error) { el.innerHTML = `<span class="note">Không tải được danh sách: ${esc(error.message)}</span>`; return; }
  const files = (data || []).filter(f => f.name && f.id);
  if (!files.length) { el.innerHTML = '<span class="note">Chưa có giấy tờ. Bấm “+ Tải lên” để thêm ảnh sổ, hợp đồng, biên nhận cọc (ảnh hoặc PDF).</span>'; return; }
  const urls = await sb.storage.from('hoso').createSignedUrls(files.map(f => `${dir}/${f.name}`), 600);
  el.innerHTML = files.map((f, k) => { const u = urls.data?.[k]?.signedUrl || '', isImg = /^image\//.test(f.metadata?.mimetype || '') || /\.(jpe?g|png|webp|heic)$/i.test(f.name), nm = f.name.replace(/^\d+-/, '');
    return `<div class="hs-file">${isImg && u ? `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="${esc(nm)}"></a>` : `<a class="hs-pdf" href="${esc(u)}" target="_blank" rel="noopener">📄</a>`}<small title="${esc(nm)}">${esc(nm)}</small><button class="ghost sm" data-del-file="${esc(dir + '/' + f.name)}" aria-label="Xóa ${esc(nm)}">Xóa</button></div>`; }).join('');
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-del-file]'); if (!b) return;
  if (!b.dataset.c) { b.dataset.c = 1; b.textContent = 'Chắc chắn?'; return; }
  b.disabled = true; const { error } = await sb.storage.from('hoso').remove([b.dataset.delFile]);
  if (error) { alert('Chưa xóa được: ' + error.message); b.disabled = false; return; }
  b.closest('.hs-file').remove();
});
function renderPlots(fit = true) {
  const o = $('o-plot'); drawPins(fit);
  if (!plots.length) { o.innerHTML = '<div class="empty">Chưa có vị trí nào. Bấm “+ Thêm vị trí”: nhập địa chỉ rồi ghim bằng địa chỉ, bằng bản đồ hoặc bằng vị trí anh đang đứng.</div>'; return; }
  const rows = plots.map(p => { const ob = [...(p.obs || [])].sort((a, z) => a.d < z.d ? -1 : 1).filter(x => dg(x, p) != null); const f = ob[0], l = ob.at(-1); return { p, f, l, ch: f && l && f !== l ? (dg(l, p) / dg(f, p) - 1) * 100 : null }; });
  const sorted = rows.map((r, i) => ({ ...r, i })).sort((a, b) => (b.ch ?? -1e9) - (a.ch ?? -1e9));
  o.innerHTML = `<div class="box" style="padding:8px 12px"><div class="row" style="justify-content:space-between;padding:6px 0"><b>${plots.length} lô đang theo dõi</b><span class="note">Bấm “Chi tiết” để xem biểu đồ, lịch sử giá, thêm ảnh</span></div>
  ${sorted.map(({ p, f, l, ch, i }) => { const open = openPlot === i; const img = (p.anh || []).find(okImg); const ob = [...(p.obs || [])].sort((a, z) => a.d < z.d ? -1 : 1);
   return `<div class="prow" data-i="${i}" style="border-top:1px solid var(--line);padding:8px 0">
   <div style="display:grid;grid-template-columns:${img ? '44px ' : ''}minmax(0,1fr) auto;gap:10px;align-items:center">
    ${img ? `<img src="${img}" alt="" style="width:44px;height:44px;object-fit:cover;border-radius:8px">` : ''}
    <div><div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.ten)}</div>
     <div class="note" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${l ? `<b style="color:var(--acc)">${num(dg(l, p), 1)} tr/m²</b>` : 'chưa có giá'}${ch != null ? ' · ' + pct(ch) : ''}${p.dt ? ' · ' + num(p.dt, 0) + ' m²' : ''} · ${(p.obs || []).length} lần ghi${p.lat == null ? ' · <span class="down">chưa ghim</span>' : ''}</div></div>
    <div class="row" style="flex-wrap:nowrap"><button class="ghost sm" data-a="see" >Bản đồ</button><button class="ghost sm" data-a="open">${open ? 'Thu gọn' : 'Chi tiết'}</button></div>
   </div>
   ${open ? `<div style="margin-top:8px">
    <div class="m">${esc(p.dia_chi)}${p.loai ? ' · ' + esc(p.loai) : ''}${p.lat != null ? ` · <a href="${esc(mapUrl(p))}" target="_blank" rel="noopener">Google Maps</a>` : ''}${/^https:\/\//.test(p.url || '') ? ` · <a href="${esc(p.url)}" target="_blank" rel="noopener">Tin gốc</a>` : ''}</div>
    ${(p.anh || []).filter(okImg).length ? `<div class="row" style="margin-top:6px">${p.anh.filter(okImg).map(u => `<img src="${u}" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:8px">`).join('')}</div>` : ''}
    ${ob.filter(x => dg(x, p) != null).length > 1 ? `<svg class="chart" id="pc-${i}" style="height:140px"></svg>` : ''}
    <table style="margin-top:6px"><thead><tr><th>Ngày</th><th class="n">Giá (tỷ)</th><th class="n">tr/m²</th><th>Nguồn</th></tr></thead><tbody>${ob.map(x => `<tr><td>${esc(dmy(x.d))}/${esc(String(x.d).slice(2, 4))}</td><td class="n">${num(x.gia_ty)}</td><td class="n">${num(dg(x, p), 1)}</td><td>${esc(x.nguon)}</td></tr>`).join('')}</tbody></table>
    <form class="obsf form" hidden style="margin-top:8px"><div><label>Ngày</label><input name="d" type="date" value="${today10()}"></div><div><label>Giá (tỷ)</label><input name="g" type="number" step="0.01" inputmode="decimal"></div><div><label>Hoặc tr/m²</label><input name="u" type="number" step="0.1" inputmode="decimal"></div><div class="wide"><label>Nguồn</label><input name="n"></div><div class="wide"><button type="submit">Ghi giá</button></div></form>
    <form class="geof" hidden style="margin-top:8px"><label>Tọa độ hoặc link Google Maps đầy đủ</label><div class="row"><input name="td" style="flex:1"><button type="submit">Lưu</button></div></form>
    <div class="hs">
     <div class="row" style="margin:10px 0 4px"><b style="flex:1">🗺️ Quy hoạch & vị trí</b></div>
     <div class="row">${p.lat != null ? `<button class="ghost sm" data-a="qh">Xem quy hoạch (Guland)</button><a class="btnl" href="https://www.google.com/maps/@?api=1&map_action=map&center=${p.lat},${p.lng}&zoom=19&basemap=satellite" target="_blank" rel="noopener">Ảnh vệ tinh</a>` : '<span class="note">Ghim tọa độ trước để xem quy hoạch.</span>'}</div>
     <div class="row" style="margin:12px 0 4px"><b style="flex:1">📞 Liên hệ (${(p.lienhe || []).length})</b><button class="ghost sm" data-a="lh">+ Thêm</button></div>
     ${(p.lienhe || []).map((c, k) => `<div class="hs-it"><span style="flex:1"><b>${esc(c.ten)}</b> <small class="mut">${esc(c.vt || '')}</small>${c.ghi ? `<br><small>${esc(c.ghi)}</small>` : ''}</span>${c.sdt ? `<a class="btnl" href="tel:${esc(c.sdt.replace(/[^\d+]/g, ''))}">📞 ${esc(c.sdt)}</a><a class="btnl" href="https://zalo.me/${esc(c.sdt.replace(/\D/g, ''))}" target="_blank" rel="noopener">Zalo</a>` : ''}<button class="ghost sm" data-a="lhx" data-k="${k}" aria-label="Xóa liên hệ">✕</button></div>`).join('')}
     <form class="lhf form" hidden><div><label>Tên</label><input name="ten" required></div><div><label>Vai trò</label><select name="vt"><option>Chủ đất</option><option>Môi giới</option><option>Hàng xóm</option><option>Công chứng</option><option>Khác</option></select></div><div><label>Số điện thoại</label><input name="sdt" type="tel" inputmode="tel"></div><div class="wide"><label>Ghi chú</label><input name="ghi" placeholder="Giá chào, thái độ, giờ liên lạc…"></div><div class="wide"><button type="submit">Lưu liên hệ</button></div></form>
     <div class="row" style="margin:12px 0 4px"><b style="flex:1">🚶 Các lần đi xem (${(p.dixem || []).length})</b><button class="ghost sm" data-a="dx">+ Ghi lần xem</button></div>
     ${[...(p.dixem || [])].map((v, k) => ({ v, k })).sort((a, b) => b.v.d.localeCompare(a.v.d)).map(({ v, k }) => `<div class="hs-it"><span style="flex:1"><b>${esc(v.d.split('-').reverse().join('/'))}</b> ${'★'.repeat(+v.sao || 0)}${'☆'.repeat(5 - (+v.sao || 0))}<br><small>${esc(v.ghi)}</small></span><button class="ghost sm" data-a="dxx" data-k="${k}" aria-label="Xóa lần xem">✕</button></div>`).join('')}
     <form class="dxf form" hidden><div><label>Ngày</label><input name="d" type="date" value="${today10()}"></div><div><label>Đánh giá</label><select name="sao"><option value="5">★★★★★ Rất ưng</option><option value="4">★★★★ Ưng</option><option value="3" selected>★★★ Bình thường</option><option value="2">★★ Chưa ưng</option><option value="1">★ Không hợp</option></select></div><div class="wide"><label>Nhận xét</label><input name="ghi" placeholder="Đường vào, hướng, hàng xóm, ngập nước, tiếng ồn…" required></div><div class="wide"><button type="submit">Lưu</button></div></form>
     <div class="row" style="margin:12px 0 4px"><b style="flex:1">📁 Giấy tờ</b>${sb && user ? '<button class="ghost sm" data-a="up">+ Tải lên</button>' : ''}</div>
     <div class="hs-files" data-files="${esc(p.id || '')}">${sb && user ? '<span class="note">Đang tải danh sách…</span>' : '<span class="note">Đăng nhập để lưu ảnh sổ, hợp đồng đặt cọc (lưu riêng tư, chỉ anh xem được).</span>'}</div>
    </div>
    <div class="row" style="margin-top:8px"><button class="ghost sm" data-a="obs">Thêm giá</button><button class="ghost sm" data-a="img">Thêm ảnh</button>${(p.anh || []).length ? '<button class="ghost sm" data-a="noimg">Xóa ảnh</button>' : ''}<button class="ghost sm" data-a="pin">Ghim theo địa chỉ</button><button class="ghost sm" data-a="fix">Sửa tọa độ</button><button class="ghost sm" data-a="del">Xóa lô</button></div>
   </div>` : ''}
   <p class="status" style="margin:0"></p></div>`; }).join('')}</div>`;
  if (openPlot >= 0) loadFiles(plots[openPlot]);
  if (openPlot >= 0 && $('pc-' + openPlot)) { const p = plots[openPlot]; chart($('pc-' + openPlot), [{ pts: [...(p.obs || [])].sort((a, z) => a.d < z.d ? -1 : 1).map(x => ({ l: dmy(x.d), v: dg(x, p) })), color: '#00897b' }]); }
}
$('o-plot').addEventListener('click', async e => {
  const b = e.target.closest('button[data-a]'); if (!b) return; const card = b.closest('[data-i]'); const p = plots[+card.dataset.i]; if (!p) return;
  const st = card.querySelector('.status');
  if (b.dataset.a === 'open') { openPlot = openPlot === +card.dataset.i ? -1 : +card.dataset.i; renderPlots(false); return; }
  if (b.dataset.a === 'obs') { const f = card.querySelector('.obsf'); f.hidden = !f.hidden; return; }
  if (b.dataset.a === 'see') { if (p.lat == null) { st.className = 'status err'; st.textContent = 'Chưa ghim tọa độ: bấm “Ghim theo địa chỉ” hoặc “Sửa tọa độ”.'; } else focusPlot(p); return; }
  if (b.dataset.a === 'noimg') { if (b.dataset.c) { p.anh = []; await savePlot(p); renderPlots(false); } else { b.dataset.c = 1; b.textContent = 'Bấm lần nữa để xóa ảnh'; } return; }
  if (b.dataset.a === 'img') {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
    inp.onchange = async () => {
      st.className = 'status'; st.textContent = 'Đang xử lý ảnh…';
      try { for (const f of [...inp.files].slice(0, 4)) { (p.anh ||= []).push(await shrink(f)); } p.anh = p.anh.slice(-4); await savePlot(p); renderPlots(false); if (p.lat != null) focusPlot(p); }
      catch (e) { st.className = 'status err'; st.textContent = 'Không đọc được ảnh: ' + e.message; }
    };
    inp.click(); return;
  }
  if (b.dataset.a === 'fix') { const f = card.querySelector('.geof'); f.hidden = !f.hidden; return; }
  if (b.dataset.a === 'lh') { const f = card.querySelector('.lhf'); f.hidden = !f.hidden; if (!f.hidden) f.ten.focus(); return; }
  if (b.dataset.a === 'dx') { const f = card.querySelector('.dxf'); f.hidden = !f.hidden; return; }
  if (b.dataset.a === 'lhx' || b.dataset.a === 'dxx') { const key = b.dataset.a === 'lhx' ? 'lienhe' : 'dixem'; if (!b.dataset.c) { b.dataset.c = 1; b.textContent = 'Xóa?'; return; } p[key].splice(+b.dataset.k, 1); await savePlot(p); renderPlots(false); return; }
  if (b.dataset.a === 'qh') {
    const t = `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;
    try { await navigator.clipboard.writeText(t); st.className = 'status'; st.textContent = `Đã chép tọa độ ${t}. Trên Guland bấm thẻ “Địa điểm” rồi dán vào ô tìm.`; } catch { st.className = 'status'; st.textContent = `Tọa độ: ${t} — trên Guland bấm “Địa điểm” rồi nhập tọa độ này.`; }
    window.open('https://guland.vn/soi-quy-hoach/hai-phong', '_blank', 'noopener'); return;
  }
  if (b.dataset.a === 'up') {
    if (!p.id || String(p.id).startsWith('l')) { st.className = 'status err'; st.textContent = 'Lô này chưa lưu lên mây, đăng nhập rồi thử lại.'; return; }
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.multiple = true;
    inp.onchange = async () => {
      st.className = 'status'; st.textContent = 'Đang tải lên…';
      try {
        for (const f of [...inp.files].slice(0, 10)) {
          if (f.size > 15 * 1024 * 1024) throw new Error(f.name + ' lớn hơn 15 MB');
          const safeName = f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^\w.-]+/g, '_').slice(-80);
          const { error } = await sb.storage.from('hoso').upload(`${user.id}/${p.id}/${Date.now()}-${safeName}`, f, { contentType: f.type || undefined, upsert: false });
          if (error) throw error;
        }
        st.textContent = 'Đã tải lên.'; loadFiles(p);
      } catch (er) { st.className = 'status err'; st.textContent = 'Chưa tải lên được: ' + (er.message || er); }
    };
    inp.click(); return;
  }
  if (b.dataset.a === 'del') { if (b.dataset.c) { await delPlot(p); openPlot = -1; renderPlots(); } else { b.dataset.c = 1; b.textContent = 'Bấm lần nữa để xóa'; } return; }
  if (b.dataset.a === 'pin') { b.disabled = true; st.textContent = 'Đang tìm…'; try { const g = await geocode(p.dia_chi); if (!g) throw 0; p.lat = g.lat; p.lng = g.lng; await savePlot(p); await movePrices(p); renderPlots(); } catch { st.className = 'status err'; st.textContent = 'Không tìm được địa chỉ. Dùng “Sửa tọa độ”.'; b.disabled = false; } }
});
$('o-plot').addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target; const p = plots[+f.closest('[data-i]').dataset.i]; if (!p) return;
  if (f.classList.contains('lhf')) { (p.lienhe ||= []).push({ ten: f.ten.value.trim(), vt: f.vt.value, sdt: f.sdt.value.trim(), ghi: f.ghi.value.trim() }); await savePlot(p); renderPlots(false); return; }
  if (f.classList.contains('dxf')) { (p.dixem ||= []).push({ d: f.d.value || today10(), sao: +f.sao.value, ghi: f.ghi.value.trim() }); await savePlot(p); renderPlots(false); return; }
  if (f.classList.contains('geof')) { const c = coords(f.td.value); if (!c) { f.td.value = ''; f.td.placeholder = 'Không đọc được tọa độ'; return; } p.lat = c.lat; p.lng = c.lng; }
  else { const g = parseFloat(f.g.value), u = parseFloat(f.u.value); if (isNaN(g) && isNaN(u)) return; (p.obs ||= []).push({ d: f.d.value || today10(), gia_ty: isNaN(g) ? null : g, don_gia: isNaN(u) ? null : u, nguon: f.n.value.trim() }); }
  await savePlot(p);
  if (f.classList.contains('geof')) await movePrices(p); else await addPrice(p, p.obs.at(-1));
  renderPlots();
});

// ====== Theo dõi tin rao tự động (Chợ Tốt Nhà) ======
let WT = [], WTR = [], wtEdit = null, wtF = 'all';
const wtSeen = () => store.get('wt_seen', '');
const LOAI_T = { dat: 'Đất', nha: 'Nhà', canho: 'Căn hộ', all: 'Tất cả' };
async function loadWatch() {
  if (!$('wt-box')) return;
  if (!(sb && user)) { $('wt-list').innerHTML = '<p class="note">Đăng nhập để dùng theo dõi tự động.</p>'; $('wt-res').innerHTML = ''; $('wt-flt').innerHTML = ''; return; }
  const [{ data: w }, { data: r }] = await Promise.all([
    sb.from('dt_fin').select('id,data').eq('kind', 'theodoi').order('created_at'),
    sb.from('dt_listing').select('id,ext_id,watch_id,data,gia,gia_truoc,ha_gia_luc,first_seen,last_seen,an').eq('an', false).order('first_seen', { ascending: false }).limit(200),
  ]);
  WT = (w || []).map(x => ({ ...x.data, id: x.id })); WTR = r || [];
  renderWatch(); renderBrief();
}
function wtSum(w) { return [w.khu || 'Mọi khu', LOAI_T[w.loai] || 'Đất', (w.gia_min || w.gia_max) ? `${w.gia_min || 0}–${w.gia_max || '∞'} tỷ` : '', (w.dt_min || w.dt_max) ? `${w.dt_min || 0}–${w.dt_max || '∞'} m²` : '', w.tu_khoa ? '“' + w.tu_khoa + '”' : ''].filter(Boolean).join(' · '); }
function renderWatch() {
  const seen = wtSeen();
  $('wt-list').innerHTML = WT.length ? WT.map(w => `<div class="wt-c"><span style="flex:1"><b>${esc(w.ten)}</b>${w.on === false ? ' <small class="mut">(tạm dừng)</small>' : ''}<br><small class="mut">${esc(wtSum(w))}</small></span><button class="ghost sm" data-wt="on" data-id="${w.id}">${w.on === false ? 'Bật' : 'Tạm dừng'}</button><button class="ghost sm" data-wt="ed" data-id="${w.id}">Sửa</button><button class="ghost sm" data-wt="del" data-id="${w.id}">Xóa</button></div>`).join('') : '<p class="note">Chưa có tiêu chí. Bấm “+ Tiêu chí”.</p>';
  const recentDrop = x => x.ha_gia_luc && Date.now() - Date.parse(x.ha_gia_luc) < 14 * 864e5;
  const nNew = WTR.filter(x => x.first_seen > seen).length, nDrop = WTR.filter(recentDrop).length;
  $('wt-flt').innerHTML = [['all', `Tất cả (${WTR.length})`], ['new', `Mới (${nNew})`], ['drop', `Hạ giá (${nDrop})`], ...WT.map(w => [w.id, w.ten])].map(([k, t]) => `<button type="button" class="${k === wtF ? '' : 'ghost'} sm" data-f="${esc(k)}">${esc(t)}</button>`).join('');
  const rows = WTR.filter(x => wtF === 'all' || (wtF === 'new' ? x.first_seen > seen : wtF === 'drop' ? recentDrop(x) : x.watch_id === wtF));
  const tCnt = WTR.length ? `Lần quét gần nhất: ${new Date(WTR.map(x => x.last_seen).sort().at(-1)).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}.` : '';
  $('wt-info').textContent = `App tự quét Chợ Tốt Nhà (Hải Phòng) 2 giờ một lần theo tiêu chí của anh. ${tCnt}`;
  $('wt-res').innerHTML = rows.map(x => { const d = x.data || {}, isNew = x.first_seen > seen, drop = recentDrop(x) && x.gia_truoc, dg = d.dt && x.gia ? x.gia / 1e6 / d.dt : null;
    return `<div class="wt-r">${/^https:\/\//.test(d.img || '') ? `<img src="${esc(d.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span></span>'}<div>
      <div class="t">${isNew ? '<span class="tagb new">MỚI</span>' : ''}${drop ? `<span class="tagb down">↓ ${num((1 - x.gia / x.gia_truoc) * 100, 1)}%</span>` : ''}${esc(d.title)}</div>
      <div><span class="p">${x.gia ? num(x.gia / 1e9, 2) + ' tỷ' : 'Thỏa thuận'}</span>${drop ? ` <s class="mut">${num(x.gia_truoc / 1e9, 2)} tỷ</s>` : ''} <small class="mut">${d.dt ? num(d.dt, 0) + ' m²' : ''}${dg ? ' · ' + num(dg, 1) + ' tr/m²' : ''}</small></div>
      <small class="mut">${esc([d.phuong, d.khu].filter(Boolean).join(', '))} · thấy lần đầu ${new Date(x.first_seen).toLocaleDateString('vi-VN')}</small>
      <div class="row" style="margin-top:6px"><a class="btnl" href="${esc(/^https:\/\//.test(d.url || '') ? d.url : '#')}" target="_blank" rel="noopener">Xem tin</a><button class="ghost sm" data-wr="pin" data-id="${x.id}">Ghim</button><button class="ghost sm" data-wr="hide" data-id="${x.id}">Ẩn</button></div></div></div>`; }).join('') || `<p class="note">${WT.length ? 'Chưa có tin khớp. App sẽ tự quét tiếp; anh có thể nới khoảng giá/diện tích.' : ''}</p>`;
}
$('wt-flt').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; wtF = b.dataset.f; renderWatch(); if (wtF === 'all') store.set('wt_seen', new Date().toISOString()); });
$('wt-add').onclick = () => { wtEdit = null; $('wt-f').reset(); $('wt-f').hidden = false; $('wt-ten').focus(); };
$('wt-cancel').onclick = () => { $('wt-f').hidden = true; };
$('wt-f').onsubmit = async e => {
  e.preventDefault(); if (!(sb && user)) return;
  const n = id => { const v = parseFloat($(id).value); return isNaN(v) ? null : v; };
  const d = { ten: $('wt-ten').value.trim(), khu: $('wt-khu').value.trim(), loai: $('wt-loai').value, gia_min: n('wt-g1'), gia_max: n('wt-g2'), dt_min: n('wt-d1'), dt_max: n('wt-d2'), tu_khoa: $('wt-kw').value.trim(), on: true };
  const st = $('wt-st'); st.textContent = 'Đang lưu…';
  const { error } = wtEdit ? await sb.from('dt_fin').update({ data: { ...WT.find(w => w.id === wtEdit), ...d, id: undefined } }).eq('id', wtEdit) : await sb.from('dt_fin').insert({ kind: 'theodoi', data: d });
  if (error) { st.textContent = 'Chưa lưu được: ' + error.message; return; }
  st.textContent = ''; $('wt-f').hidden = true; await loadWatch(); $('wt-scan').click();
};
$('wt-list').addEventListener('click', async e => {
  const b = e.target.closest('[data-wt]'); if (!b) return; const w = WT.find(x => x.id === b.dataset.id); if (!w) return;
  if (b.dataset.wt === 'ed') { wtEdit = w.id; $('wt-f').hidden = false; $('wt-ten').value = w.ten || ''; $('wt-khu').value = w.khu || ''; $('wt-loai').value = w.loai || 'dat'; $('wt-g1').value = w.gia_min ?? ''; $('wt-g2').value = w.gia_max ?? ''; $('wt-d1').value = w.dt_min ?? ''; $('wt-d2').value = w.dt_max ?? ''; $('wt-kw').value = w.tu_khoa || ''; return; }
  if (b.dataset.wt === 'on') { const { id, ...d } = w; d.on = w.on === false; await sb.from('dt_fin').update({ data: d }).eq('id', id); loadWatch(); return; }
  if (b.dataset.wt === 'del') { if (!b.dataset.c) { b.dataset.c = 1; b.textContent = 'Xóa?'; return; } await sb.from('dt_fin').delete().eq('id', w.id); loadWatch(); }
});
$('wt-res').addEventListener('click', async e => {
  const b = e.target.closest('[data-wr]'); if (!b) return; const x = WTR.find(r => r.id === b.dataset.id); if (!x) return;
  if (b.dataset.wr === 'hide') { await sb.from('dt_listing').update({ an: true }).eq('id', x.id); WTR = WTR.filter(r => r !== x); renderWatch(); return; }
  if (b.dataset.wr === 'pin') {
    const d = x.data || {}, had = plots.find(p => p.url && p.url === d.url); if (had) { focusPlot(had); return; }
    b.disabled = true; b.textContent = 'Đang ghim…';
    const p = { ten: d.title, dia_chi: [d.duong, d.phuong, d.khu, 'Hải Phòng'].filter(Boolean).join(', '), url: d.url, lat: d.lat ?? null, lng: d.lng ?? null, dt: d.dt, loai: LOAI_T[(WT.find(w => w.id === x.watch_id) || {}).loai] === 'Nhà' ? 'Nhà riêng' : 'Đất nền / thổ cư', muc: d.lat ? 'theo tin rao' : undefined, obs: [{ d: (d.dang || x.first_seen).slice(0, 10), gia_ty: x.gia ? x.gia / 1e9 : null, don_gia: null, nguon: 'Tin Chợ Tốt Nhà' }] };
    if (p.lat == null) { try { const g = await geocode(p.dia_chi); if (g) { p.lat = g.lat; p.lng = g.lng; p.muc = g.how; } } catch {} }
    plots.push(p); await savePlot(p); await addPrice(p, p.obs[0]); renderPlots(false); b.textContent = 'Đã ghim'; if (p.lat != null) focusPlot(p);
  }
});
$('wt-scan').onclick = async () => {
  if (!(sb && user)) return; const b = $('wt-scan'); b.disabled = true; b.textContent = 'Đang quét…';
  try { const { data, error } = await sb.functions.invoke('bds-watch'); if (error) throw error; const k = data?.ket_qua || {}; $('wt-info').textContent = `Đã quét ${k.quet ?? 0} tin: ${k.khop ?? 0} khớp, ${k.moi ?? 0} mới, ${k.ha_gia ?? 0} hạ giá.`; await loadWatch(); }
  catch (er) { $('wt-info').textContent = 'Chưa quét được: ' + (er.message || er); }
  finally { b.disabled = false; b.textContent = 'Quét ngay'; }
};

// Tìm nhanh
function priceRange() {
  const s = String($('q-gia')?.value || '').replace(/,/g, '.').toLowerCase();
  const n = (s.match(/\d+(\.\d+)?/g) || []).map(Number); if (!n.length) return null;
  const k = /triệu|tr\b/.test(s) && !/tỷ|ty/.test(s) ? 1e-3 : 1;
  return n.length >= 2 ? [Math.min(n[0], n[1]) * k, Math.max(n[0], n[1]) * k] : /dưới|<|tối đa/.test(s) ? [0, n[0] * k] : /trên|>|từ/.test(s) ? [n[0] * k, 1e9] : [n[0] * k * 0.85, n[0] * k * 1.15];
}
let qTimer = null;
async function qSearch() {
  const q = `${$('q-loai').value} ${$('q-kv').value} ${$('q-gia').value}`.replace(/[,;]+/g, ' ').replace(/\s+/g, ' ').trim();
  const box = $('q-res');
  if (!box.querySelector('#cse-bds')) box.innerHTML = '<p class="note" id="q-st"></p><div id="cse-bds"></div>';
  $('q-st').textContent = 'Kết quả cho “' + q + '” trên Batdongsan, Chợ Tốt, Nhà Tốt, Muaban, Facebook (mới nhất lên đầu nếu chọn “Sắp xếp theo ngày”):';
  if (!CSE_CX) return;
  await loadCSE(); const g = window.google?.search?.cse?.element; if (!g) { $('q-st').textContent = 'Không tải được công cụ tìm kiếm.'; return; }
  if (!g.getElement('bds')) g.render({ div: 'cse-bds', tag: 'searchresults-only', gname: 'bds', attributes: { linkTarget: '_blank', enableOrderBy: true } });
  g.getElement('bds').execute(q);
}
$('q-form').addEventListener('submit', e => { e.preventDefault(); qSearch(); });
function qLinks() {
  const q = `${$('q-loai').value} ${$('q-kv').value} ${$('q-gia').value}`.replace(/[,;]+/g, ' ').replace(/\s+/g, ' ').trim();
  const fq = `${$('q-loai').value} ${$('q-kv').value}`.replace(/[,;]+/g, ' ').replace(/\s+/g, ' ').trim();
  const L = [['Facebook', 'https://www.facebook.com/search/top?q=' + encodeURIComponent(fq)], ['Facebook Marketplace', 'https://www.facebook.com/marketplace/search/?query=' + encodeURIComponent(fq)], ['Bài Facebook (qua Google)', 'https://www.google.com/search?q=' + encodeURIComponent('site:facebook.com ' + q)], ['Batdongsan (qua Google)', 'https://www.google.com/search?q=' + encodeURIComponent('site:batdongsan.com.vn ' + q)], ['Chợ Tốt', 'https://www.google.com/search?q=' + encodeURIComponent('site:nhatot.com ' + q)], ['Alonhadat', 'https://www.google.com/search?q=' + encodeURIComponent('site:alonhadat.com.vn ' + q)]];
  $('q-links').innerHTML = L.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" style="padding:10px 14px;border:1px solid var(--line);border-radius:10px;text-decoration:none;font-weight:600">${esc(t)}</a>`).join('');
  store.set('q', { kv: $('q-kv').value, loai: $('q-loai').value, gia: $('q-gia').value });
}
{ const q = store.get('q', null); if (q) { $('q-kv').value = q.kv; $('q-loai').value = q.loai; $('q-gia').value = q.gia; } }
for (const id of ['q-kv', 'q-loai', 'q-gia']) $(id).addEventListener('input', () => { qLinks(); renderListings(); clearTimeout(qTimer); if ($('q-res').innerHTML) qTimer = setTimeout(qSearch, 900); });
qLinks();

// ====== Tin rao tổng hợp ======
let LT = null, lSrc = 'all';
const SRC = { batdongsan: 'Batdongsan', nhatot: 'Chợ Tốt', muaban: 'Muaban', alonhadat: 'Alonhadat', facebook: 'Facebook' };
function scoreTin(t, med) {
  let s = 3; const why = [];
  const dg = t.gia_ty && t.dt ? t.gia_ty * 1000 / t.dt : null;
  if (dg && med) { const r = dg / med - 1; if (r < -0.15) { s += r < -0.3 ? 1.5 : 1; why.push(`rẻ hơn mặt bằng ${num(-r * 100, 0)}%`); } else if (r > 0.15) { s -= r > 0.3 ? 2 : 1; why.push(`đắt hơn mặt bằng ${num(r * 100, 0)}%`); } }
  if (t.so === false) { s -= 3; why.push('không có sổ'); } else if (t.xac_thuc || t.so) { s += 1; why.push(t.xac_thuc ? 'tin xác thực, có sổ' : 'đã có sổ'); }
  if (t.mat_duong) { s += 0.5; why.push('mặt đường'); }
  if (t.chinh_chu) { s += 0.5; why.push('chính chủ'); }
  const age = t.ngay ? (Date.now() - new Date(t.ngay + 'T12:00:00+07:00')) / 864e5 : null;
  if (age != null) { if (age <= 7) why.push('mới đăng'); else if (age > 21) { s -= 1; why.push(`đăng ${Math.round(age)} ngày trước`); } }
  if (t.luu_y) s -= 0.5;
  return { stars: Math.max(1, Math.min(5, Math.round(s))), why, dg };
}
function renderListings() {
  if (!LT) return;
  const tin = LT.tin || [];
  const dgs = tin.filter(t => t.so !== false && t.gia_ty && t.dt).map(t => t.gia_ty * 1000 / t.dt).sort((a, b) => a - b);
  const med = dgs.length ? dgs[dgs.length >> 1] : null;
  const srcs = [...new Set(tin.map(t => t.src))];
  $('l-src').innerHTML = [['all', 'Tất cả (' + tin.length + ')'], ...srcs.map(s => [s, (SRC[s] || s) + ' (' + tin.filter(t => t.src === s).length + ')'])].map(([k, l]) => `<button data-s="${esc(k)}" aria-pressed="${k === lSrc}">${esc(l)}</button>`).join('');
  $('l-info').textContent = `${LT.tieu_chi || ''} · tổng hợp lúc ${new Date(LT.updated).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })} · giá trung bình ${num(med, 1)} tr/m².`;
  const gr = priceRange();
  let rows = tin.filter(t => (lSrc === 'all' || t.src === lSrc) && (!gr || (t.gia_ty >= gr[0] && t.gia_ty <= gr[1]))).map(t => ({ t, ...scoreTin(t, med) }));
  $('l-info').textContent += gr ? ` Đang lọc giá ${num(gr[0])}–${num(gr[1])} tỷ: ${rows.length}/${tin.length} tin.` : '';
  const so = $('l-sort').value;
  rows.sort(so === 'dg' ? (a, b) => (a.dg ?? 1e9) - (b.dg ?? 1e9) : so === 'moi' ? (a, b) => String(b.t.ngay).localeCompare(String(a.t.ngay)) : (a, b) => b.stars - a.stars || (a.dg ?? 1e9) - (b.dg ?? 1e9));
  $('l-list').innerHTML = rows.map(({ t, stars, why, dg }, i) => `<div class="lst"><div style="color:#d9a31c;font-size:20px;letter-spacing:2px" aria-label="${stars} sao">${'★'.repeat(stars)}<span style="opacity:.25">${'★'.repeat(5 - stars)}</span></div>
    <h4>${esc(t.tieu_de)}</h4><div class="p">${num(t.gia_ty)} tỷ</div>
    <div class="m">${num(t.dt, 1)} m² · ${num(dg, 1)} tr/m² · ${esc(t.phuong)} · ${esc(SRC[t.src] || t.src)} · ${esc(dmy(t.ngay))}</div>
    <div style="font-size:14px">${esc(why.join(' · '))}</div>
    ${t.luu_y ? `<div style="font-size:14px"><span class="down">!</span> ${esc(t.luu_y)}</div>` : ''}
    <div class="row" style="margin-top:auto">${/^https:\/\//.test(t.url || '') ? `<a href="${esc(t.url)}" target="_blank" rel="noopener">Xem tin gốc</a>` : ''}${plots.some(p => p.url && p.url === t.url) ? `<button class="sm" data-track="${i}">Đã ghim · xem</button>` : `<button class="sm" data-track="${i}">Ghim lên bản đồ</button>`}</div></div>`).join('') || '<div class="empty">Không có tin.</div>';
  $('l-list').onclick = async e => {
    const b = e.target.closest('[data-track]'); if (!b) return; const { t } = rows[+b.dataset.track];
    const had = plots.find(p => p.url && p.url === t.url); if (had) { focusPlot(had); return; }
    b.disabled = true; b.textContent = 'Đang ghim…';
    const p = { ten: t.tieu_de, dia_chi: `${t.dia_chi ? t.dia_chi + ', ' : ''}${t.phuong}, Hải Phòng`, url: t.url, lat: t.lat ?? null, lng: t.lng ?? null, dt: t.dt, loai: 'Đất nền / thổ cư', obs: [{ d: t.ngay || today10(), gia_ty: t.gia_ty, don_gia: null, nguon: 'Tin ' + (SRC[t.src] || t.src) }] };
    if (p.lat == null) { try { const g = await geocode(p.dia_chi); if (g) { p.lat = g.lat; p.lng = g.lng; p.muc = g.how; } } catch {} }
    if (p.lat == null) { try { const g = await geocode(`${t.phuong}, Hải Phòng`); if (g) { p.lat = g.lat; p.lng = g.lng; p.muc = 'trung tâm phường'; } } catch {} }
    plots.push(p); await savePlot(p); await addPrice(p, p.obs[0]); renderPlots(false); renderListings();
    if (p.lat != null) focusPlot(p); else { b.textContent = 'Đã thêm vào sổ (chưa có tọa độ)'; }
  };
}
$('l-src').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { lSrc = b.dataset.s; renderListings(); } });
$('l-sort').addEventListener('change', renderListings);
fetch(`https://raw.githubusercontent.com/${REPO}/main/data/listings.json?t=${Date.now()}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : fetch('data/listings.json').then(r => r.json())).then(j => { LT = j; renderListings(); }).catch(() => { $('l-info').textContent = 'Chưa có tin tổng hợp.'; });

// ====== Xu hướng ======
let NEWS = null;
const ago = t => { if (!t) return ''; const m = (Date.now() - new Date(t)) / 6e4; return m < 60 ? Math.max(1, Math.round(m)) + ' phút' : m < 1440 ? Math.round(m / 60) + ' giờ' : Math.round(m / 1440) + ' ngày'; };
function renderNews() {
  if (!NEWS) return;
  const q = $('n-q').value.trim().toLowerCase();
  const it = NEWS.items.filter(i => !q || i.title.toLowerCase().includes(q));
  $('n-info').textContent = 'Cập nhật ' + ago(NEWS.updated) + ' trước · nguồn: Google Trends, VnExpress, Tuổi Trẻ, Hacker News, TechCrunch.';
  $('n-trends').innerHTML = it.filter(i => i.cat === 'trends').map(i => `<span style="display:inline-flex;border:1px solid var(--line);border-radius:999px;overflow:hidden"><a href="https://trends.google.com/explore?geo=VN&q=${encodeURIComponent(i.title)}" target="_blank" rel="noopener" style="padding:8px 12px;text-decoration:none;font-weight:600">${esc(i.title)}${i.traffic ? ` <small class="mut">${esc(i.traffic)}</small>` : ''}</a><button class="ghost sm" data-add="${esc(i.title)}" style="border-radius:0;border:0;border-left:1px solid var(--line)" aria-label="Thêm ${esc(i.title)} vào mặt hàng">＋</button></span>`).join('') || '<span class="note">Không có từ khóa khớp.</span>';
  for (const c of ['kinhdoanh', 'congnghe', 'thegioi']) $('n-' + c).innerHTML = it.filter(i => i.cat === c).sort((a, b) => String(b.t).localeCompare(String(a.t))).slice(0, 15).map(i => `<li><i class="mut">•</i><span><a href="${/^https?:\/\//.test(i.link) ? esc(i.link) : '#'}" target="_blank" rel="noopener" style="color:var(--ink);text-decoration:none;font-weight:500">${esc(i.title)}</a><br><small class="mut">${esc(i.src)} · ${esc(ago(i.t))} trước</small></span>${saveBtn(i)}</li>`).join('') || '<li class="note">Không có tin khớp.</li>';
}
$('n-q').addEventListener('input', renderNews);
$('n-trends').addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) { addItem({ ten: b.dataset.add }); b.textContent = '✓'; } });
fetch(`https://raw.githubusercontent.com/${REPO}/main/data/news.json?t=${Date.now()}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null).then(j => j || fetch('data/news.json?t=' + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null)).then(j => { if (j) { NEWS = j; renderNews(); renderVT(); renderPLNews(); renderBrief(); } else $('n-info').textContent = 'Bộ cập nhật chưa lấy tin lần nào.'; }).catch(() => {});

// ====== Vận tải ======
const KW0 = ['Hải Phòng', 'container', 'Đình Vũ', 'Lạch Huyện', 'xăng dầu', 'diesel', 'BOT', 'cao tốc', 'tải trọng', 'đăng kiểm', 'cước', 'khu công nghiệp', 'xe tải', 'logistics'];
let kws = store.get('vt_kw', KW0.map(k => ({ k, on: true })));
const linkOk = l => /^https?:\/\//.test(l) ? l : '#';
const savedLinks = () => new Set(docs.map(d => d.url).filter(Boolean));
const saveBtn = i => { const on = savedLinks().has(i.link); return `<button type="button" class="ghost sm svn" data-svn="${esc(i.link)}" aria-pressed="${on}" aria-label="${on ? 'Đã lưu' : 'Lưu để tìm lại'}" title="${on ? 'Đã lưu' : 'Lưu để tìm lại'}">${on ? '📌' : '☆'}</button>`; };
const newsLi = i => `<li><i class="mut">${i.hot ? '★' : '•'}</i><span style="flex:1"><a href="${esc(linkOk(i.link))}" target="_blank" rel="noopener" style="color:var(--ink);text-decoration:none;font-weight:${i.hot ? 700 : 500}">${esc(i.title)}</a><br><small class="mut">${esc(i.bao || i.src)} · ${esc(ago(i.t))} trước${i.hit ? ' · ' + esc(i.hit) : ''}</small></span>${saveBtn(i)}</li>`;
function uniq(arr) { const seen = new Set(); return arr.filter(i => { const k = i.title.toLowerCase().replace(/\W+/g, ' ').slice(0, 80); if (seen.has(k)) return false; seen.add(k); return true; }); }
function renderVT() {
  $('v-kw').innerHTML = kws.map((x, n) => `<button class="${x.on ? '' : 'ghost'} sm" data-kw="${n}" aria-pressed="${x.on}">${esc(x.k)}</button>`).join('');
  if (!NEWS) return;
  const q = $('v-q').value.trim().toLowerCase(), on = kws.filter(x => x.on).map(x => x.k);
  const cut = Date.now() - 14 * 864e5;
  const it = uniq(NEWS.items.filter(i => i.cat === 'vantai' && (!i.t || Date.parse(i.t) > cut) && (!q || i.title.toLowerCase().includes(q))).sort((a, b) => String(b.t).localeCompare(String(a.t))))
    .map(i => { const hit = on.filter(k => i.title.toLowerCase().includes(k.toLowerCase())); return { ...i, hot: hit.length > 0, hit: hit.join(', '), sc: hit.length }; });
  const srcs = [...new Set(NEWS.items.filter(i => i.cat === 'vantai').map(i => i.src))];
  $('v-info').textContent = `Cập nhật ${ago(NEWS.updated)} trước · ${it.length} tin trong 14 ngày · tổng hợp từ Google Tin tức theo chủ đề: ${srcs.join(', ')}.`;
  const hot = it.filter(i => i.hot).sort((a, b) => b.sc - a.sc || String(b.t).localeCompare(String(a.t))).slice(0, 12);
  $('v-hot').innerHTML = hot.map(newsLi).join('') || '<li class="note">Chưa có tin khớp từ khóa.</li>';
  const A = /container|cảng|cước|hàng hải|tàu|biển|xuất nhập khẩu/i;
  $('v-a').innerHTML = it.filter(i => A.test(i.title) || /container|cảng|biển/.test(i.src)).slice(0, 15).map(newsLi).join('') || '<li class="note">Không có tin.</li>';
  $('v-b').innerHTML = it.filter(i => !(A.test(i.title) || /container|cảng|biển/.test(i.src))).slice(0, 15).map(newsLi).join('') || '<li class="note">Không có tin.</li>';
}
$('v-q').addEventListener('input', renderVT);
$('v-kw').addEventListener('click', e => { const b = e.target.closest('[data-kw]'); if (!b) return; kws[+b.dataset.kw].on = !kws[+b.dataset.kw].on; store.set('vt_kw', kws); renderVT(); });
$('v-kw-f').onsubmit = e => { e.preventDefault(); const k = $('v-kw-in').value.trim(); if (k && !kws.some(x => x.k.toLowerCase() === k.toLowerCase())) { kws.push({ k, on: true }); store.set('vt_kw', kws); } $('v-kw-in').value = ''; renderVT(); };
renderVT();

// ====== Giá dầu diesel ======
let FUEL = null, fuP = store.get('fu_p', 'do05');
const FUN = { do05: 'DO 0,05S-II', do001: 'DO 0,001S-V', ron95_3: 'RON 95-III', e5: 'E5 RON 92' };
function renderFuel() {
  if (!FUEL) return;
  const cur = FUEL.current?.prices || {}, H = (FUEL.history || []).filter(h => h[fuP] != null);
  const last = H.at(-1), prev = H.at(-2);
  $('fu-info').textContent = `${FUEL.nguon}. Giá hiện hành${H.length ? ' áp dụng từ kỳ ' + H.at(-1).d.split('-').reverse().join('/') : ''} · ${H.length} kỳ điều chỉnh đã lưu.`;
  $('fu-tiles').innerHTML = Object.entries(FUN).filter(([k]) => cur[k]).map(([k, t]) => { const hs = (FUEL.history || []).filter(h => h[k] != null), a = hs.at(-1)?.[k], b = hs.at(-2)?.[k], ch = a && b ? a - b : null;
    return `<div class="tile" data-fu="${k}" style="cursor:pointer;${k === fuP ? 'border-color:var(--acc)' : ''}"><span class="note">${esc(t)}</span><b>${num(cur[k].v1, 0)}</b><span class="note">đ/lít · vùng 2: ${num(cur[k].v2, 0)}</span><br>${ch == null ? '' : `<span class="${ch > 0 ? 'down' : ch < 0 ? 'up' : 'mut'}">${ch > 0 ? '▲ +' : ch < 0 ? '▼ ' : '= '}${num(ch, 0)} đ so với kỳ trước</span>`}</div>`; }).join('');
  $('fu-p').innerHTML = `<span class="note">Biểu đồ: <b>${esc(FUN[fuP])}</b>, giá vùng 1 qua các kỳ điều chỉnh.</span>`;
  chart($('fu-ch'), [{ pts: H.map(h => ({ l: dmy(h.d), v: h[fuP] })), color: '#c96b3c', solid: 1 }]);
}
$('fu-tiles').onclick = e => { const t = e.target.closest('[data-fu]'); if (t) { fuP = t.dataset.fu; store.set('fu_p', fuP); renderFuel(); } };
fetch(`https://raw.githubusercontent.com/${REPO}/main/data/fuel.json?t=${Date.now()}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null)
  .then(j => j || fetch('data/fuel.json?t=' + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null))
  .then(j => { if (j) { FUEL = j; renderFuel(); window.extraRefresh?.(); renderBrief(); } else $('fu-info').textContent = 'Chưa có dữ liệu giá dầu: bộ cập nhật chưa chạy.'; });


// ====== Bản tin hôm nay (đầu trang Tổng quan) ======
let TECH = null;
fetch(`https://raw.githubusercontent.com/${REPO}/main/data/tech.json?t=${Date.now()}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null)
  .then(j => j || fetch('data/tech.json').then(r => r.ok ? r.json() : null).catch(() => null)).then(j => { TECH = j; renderBrief(); });
function renderBrief() {
  const el = $('br-body'); if (!el) return;
  $('br-d').textContent = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' });
  const tiles = [], chg = (a, b) => a != null && b ? (a / b - 1) * 100 : null;
  if (D) {
    const gh = (D.goldHistory || []).filter(p => p.barSell), vn = (D.indices || []).find(i => i.sym === 'VNINDEX')?.series || [], btc = (D.coins || []).find(c => c.ma === 'BTC');
    tiles.push(['#vang-bac', 'Vàng SJC bán', num(gh.at(-1)?.barSell, 1) + ' tr', chg(gh.at(-1)?.barSell, gh.at(-2)?.barSell)]);
    tiles.push(['#vang-bac', 'Vàng thế giới', num(D.world?.gold, 0) + ' $', D.world?.goldPct]);
    tiles.push(['#chung-khoan', 'VN-Index', num(vn.at(-1)?.c, 1), chg(vn.at(-1)?.c, vn.at(-2)?.c)]);
    tiles.push(['#tien-ao', 'Bitcoin', num(btc?.price, 0) + ' $', btc?.pct24]);
  }
  if (FUEL?.current?.prices?.do05) { const H = (FUEL.history || []).filter(h => h.do05); tiles.push(['#van-tai', 'Dầu DO 0,05S', num(FUEL.current.prices.do05.v1, 0) + ' đ', chg(H.at(-1)?.do05, H.at(-2)?.do05), 'kỳ ' + (H.at(-1)?.d || '').split('-').reverse().slice(0, 2).join('/')]); }
  const T = window.finTotals?.(); if (T) tiles.push(['#tai-chinh', 'Tài sản của anh', (T.tong / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' tỷ', T.von ? (T.tong / T.von - 1) * 100 : null, 'so với vốn']);
  const li = (i, extra = '') => `<li><a href="${esc(linkOk(i.link))}" target="_blank" rel="noopener">${esc(i.title)}</a> <small class="mut">${esc(i.bao || i.src)}${extra}</small></li>`;
  const day = Date.now() - 36 * 3600e3, fresh = i => !i.t || Date.parse(i.t) > day;
  const kw = (store.get('vt_kw', null) || []).filter(x => x.on).map(x => x.k.toLowerCase());
  const keys = kw.length ? kw : ['hải phòng', 'container', 'xăng dầu', 'diesel', 'cước', 'bot', 'tải trọng', 'đăng kiểm'];
  const vt = uniq((NEWS?.items || []).filter(i => i.cat === 'vantai' && fresh(i)).map(i => ({ ...i, sc: keys.filter(k => i.title.toLowerCase().includes(k)).length })).sort((a, b) => b.sc - a.sc || String(b.t).localeCompare(String(a.t)))).slice(0, 3);
  const pl = uniq((NEWS?.items || []).filter(i => i.cat === 'phapluat' && fresh(i)).sort((a, b) => String(b.t).localeCompare(String(a.t)))).slice(0, 3);
  const tc = (TECH?.items || []).filter(i => i.vung === 'vn' && fresh(i) && (i.chude || []).some(c => ['ai', 'baomat'].includes(c))).slice(0, 2).concat((TECH?.items || []).filter(i => i.vung === 'tg' && fresh(i) && (i.chude || []).includes('ai')).slice(0, 1));
  const due = window.finDue?.() || 0;
  const wtNew = (typeof WTR !== 'undefined' ? WTR : []).filter(x => x.first_seen > wtSeen()).length, wtDrop = (typeof WTR !== 'undefined' ? WTR : []).filter(x => x.ha_gia_luc && Date.now() - Date.parse(x.ha_gia_luc) < 2 * 864e5).length;
  el.innerHTML = `<div class="br-g">${tiles.map(([h, t, v, c, sub]) => `<a href="${h}"><small>${esc(t)}</small><b>${esc(v)}</b><small>${c == null ? (sub ? esc(sub) : '&nbsp;') : pct(c)}${sub && c != null ? ' ' + esc(sub) : ''}</small></a>`).join('')}</div>
    ${wtNew || wtDrop ? `<p style="margin:6px 0">🔔 <a href="#bds">Nhà đất: ${wtNew} tin mới khớp tiêu chí${wtDrop ? `, ${wtDrop} tin vừa hạ giá` : ''}</a></p>` : ''}
    ${due ? `<p style="margin:6px 0">⏰ <a href="#tai-chinh">${due} quyết định trong Nhật ký đến hạn xem lại</a></p>` : ''}
    ${vt.length ? `<h4>🚛 Vận tải cần chú ý</h4><ul>${vt.map(i => li(i)).join('')}</ul>` : ''}
    ${pl.length ? `<h4>⚖️ Quy định mới</h4><ul>${pl.map(i => li(i)).join('')}</ul>` : ''}
    ${tc.length ? `<h4>💻 Công nghệ</h4><ul>${tc.map(i => li(i, i.vung === 'tg' ? ' · EN' : '')).join('')}</ul>` : ''}
    ${window.extraBrief?.() || ''}
    <p class="note" style="margin:8px 0 0">Tự tổng hợp từ dữ liệu trong app. Bấm từng ô để xem chi tiết.</p>`;
}
// ====== Pháp luật ======
const PL_SRC = [
  ['vbpl', 'CSDL quốc gia (vbpl.vn)', 'vbpl.vn'],
  ['cp', 'Cổng Chính phủ', 'chinhphu.vn'],
  ['tvpl', 'Thư viện Pháp luật', 'thuvienphapluat.vn'],
];
let plSrc = 'vbpl';
const plUrl = (q, site) => 'https://www.google.com/search?q=' + encodeURIComponent(`${q} site:${site}`);
const PL_CAT = [
  ['🏢 Doanh nghiệp & thương mại', ['Luật Doanh nghiệp', 'Luật Đầu tư', 'Luật Thương mại', 'Bộ luật Dân sự', 'Hợp đồng kinh tế', 'Đăng ký doanh nghiệp']],
  ['🧾 Thuế, kế toán, hóa đơn', ['Luật Quản lý thuế', 'Luật Thuế thu nhập doanh nghiệp', 'Luật Thuế giá trị gia tăng', 'Luật Thuế thu nhập cá nhân', 'Luật Kế toán', 'Hóa đơn điện tử chứng từ', 'Chi phí được trừ khi tính thuế']],
  ['👷 Lao động & bảo hiểm', ['Bộ luật Lao động', 'Luật Bảo hiểm xã hội', 'Lương tối thiểu vùng', 'Hợp đồng lao động lái xe', 'Thời giờ làm việc lái xe']],
  ['🚛 Vận tải & giao thông', ['Luật Đường bộ', 'Luật Trật tự an toàn giao thông đường bộ', 'Kinh doanh vận tải bằng xe ô tô', 'Tải trọng trục xe', 'Đăng kiểm xe cơ giới', 'Thiết bị giám sát hành trình', 'Xử phạt vi phạm giao thông đường bộ', 'Phí sử dụng đường bộ']],
  ['⚓ Cảng, hải quan, xuất nhập khẩu', ['Luật Hải quan', 'Bộ luật Hàng hải', 'Kinh doanh dịch vụ logistics', 'Thủ tục hải quan hàng container']],
  ['🏠 Đất đai & bất động sản', ['Luật Đất đai', 'Luật Kinh doanh bất động sản', 'Luật Nhà ở', 'Luật Công chứng', 'Thuế chuyển nhượng bất động sản']],
  ['📈 Tài chính, chứng khoán, vàng', ['Luật Chứng khoán', 'Luật Các tổ chức tín dụng', 'Quản lý kinh doanh vàng', 'Tài sản mã hóa', 'Quản lý ngoại hối']],
];
function renderPL() {
  $('pl-src').innerHTML = PL_SRC.map(([k, t]) => `<button type="button" class="${k === plSrc ? '' : 'ghost'} sm" data-src="${k}" aria-pressed="${k === plSrc}">${esc(t)}</button>`).join('');
  const site = PL_SRC.find(x => x[0] === plSrc)[2];
  $('pl-cat').innerHTML = PL_CAT.map(([h, list]) => `<div class="box" style="margin:0"><h3 style="margin-top:0">${esc(h)}</h3><ul class="sig">${list.map(t => `<li><i class="mut">§</i><a href="${esc(plUrl(t, site))}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul></div>`).join('');
}
$('pl-src').addEventListener('click', e => { const b = e.target.closest('[data-src]'); if (b) { plSrc = b.dataset.src; renderPL(); } });
$('pl-f').onsubmit = e => { e.preventDefault(); const q = $('pl-q').value.trim(); if (q) open(plUrl(q, PL_SRC.find(x => x[0] === plSrc)[2]), '_blank', 'noopener'); };
function renderPLNews() {
  if (!NEWS) return;
  const cut = Date.now() - 30 * 864e5;
  const it = uniq(NEWS.items.filter(i => i.cat === 'phapluat' && (!i.t || Date.parse(i.t) > cut)).sort((a, b) => String(b.t).localeCompare(String(a.t))));
  $('pl-info').textContent = `Cập nhật ${ago(NEWS.updated)} trước · tin báo chí về văn bản mới trong 30 ngày (Google Tin tức). Đọc văn bản gốc trước khi áp dụng.`;
  $('pl-news').innerHTML = it.slice(0, 20).map(newsLi).join('') || '<li class="note">Chưa có tin.</li>';
}
renderPL();
let docs = [];
async function loadDocs() {
  if (sb && user) { const { data } = await sb.from('dt_docs').select('id,data').order('created_at', { ascending: false }); docs = (data || []).map(r => ({ ...r.data, id: r.id })); }
  else docs = store.get('docs', []);
  renderDocs();
}
const NHOM = { phapluat: '⚖️ Pháp luật', vantai: '🚛 Vận tải', kinhdoanh: '💼 Kinh doanh', congnghe: '💻 Công nghệ', khac: '📄 Khác' };
let docF = 'all';
function renderDocs() {
  const q = ($('d-q')?.value || '').trim().toLowerCase();
  const cnt = {}; for (const d of docs) cnt[d.nhom || 'phapluat'] = (cnt[d.nhom || 'phapluat'] || 0) + 1;
  if ($('d-flt')) $('d-flt').innerHTML = [['all', 'Tất cả', docs.length], ...Object.entries(NHOM).filter(([k]) => cnt[k]).map(([k, t]) => [k, t, cnt[k]])].map(([k, t, n]) => `<button type="button" class="${k === docF ? '' : 'ghost'} sm" data-f="${k}">${t} (${n})</button>`).join('');
  const rows = docs.map((d, n) => ({ d, n })).filter(({ d }) => (docF === 'all' || (d.nhom || 'phapluat') === docF) && (!q || [d.ten, d.so, d.ghi].join(' ').toLowerCase().includes(q)));
  $('d-list').innerHTML = rows.map(({ d, n }) => `<li><i class="mut">${(NHOM[d.nhom || 'phapluat'] || '📄').split(' ')[0]}</i><span style="flex:1">${d.url ? `<a href="${esc(linkOk(d.url))}" target="_blank" rel="noopener" style="font-weight:600">${esc(d.ten)}</a>` : `<b>${esc(d.ten)}</b>`}${d.so ? ` <small class="mut">· ${esc(d.so)}</small>` : ''}${d.hl ? ` <small class="mut">· hiệu lực ${esc(d.hl.split('-').reverse().join('/'))}</small>` : ''}${d.ghi ? `<br><small>${esc(d.ghi)}</small>` : ''}${d.luc ? `<br><small class="mut">Lưu ngày ${esc(d.luc.slice(0, 10).split('-').reverse().join('/'))}</small>` : ''}</span><button class="ghost sm" data-del="${n}" aria-label="Xóa ${esc(d.ten)}">Xóa</button></li>`).join('') || `<li class="note">${docs.length ? 'Không có mục khớp.' : 'Chưa lưu gì. Bấm ☆ cạnh tin ở các mục Pháp luật, Vận tải, Xu hướng để lưu vào đây.'}</li>`;
  if ($('v-saved')) { const vs = docs.filter(d => d.nhom === 'vantai'); $('v-saved').innerHTML = vs.length ? vs.slice(0, 8).map(d => `<li><i class="mut">📌</i><span><a href="${esc(linkOk(d.url))}" target="_blank" rel="noopener">${esc(d.ten)}</a><br><small class="mut">${esc(d.ghi || '')}</small></span></li>`).join('') + (vs.length > 8 ? `<li class="note">Xem đủ ${vs.length} tin ở mục Pháp luật → Đã lưu.</li>` : '') : '<li class="note">Bấm ☆ cạnh một tin để lưu lại.</li>'; }
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-svn]'); if (!b) return;
  const link = b.dataset.svn, have = docs.find(d => d.url === link);
  b.disabled = true;
  try {
    if (have) {
      if (sb && user && have.id) { const { error } = await sb.from('dt_docs').delete().eq('id', have.id); if (error) throw error; }
      docs = docs.filter(d => d !== have);
    } else {
      const it = (NEWS?.items || []).find(i => i.link === link); if (!it) return;
      const x = { ten: it.title, so: '', hl: '', url: link, ghi: `${it.bao || it.src}${it.t ? ' · ' + new Date(it.t).toLocaleDateString('vi-VN') : ''}`, nhom: it.cat === 'phapluat' || it.cat === 'vantai' ? it.cat : it.cat === 'kinhdoanh' ? 'kinhdoanh' : it.cat === 'congnghe' || it.cat === 'thegioi' ? 'congnghe' : 'khac', luc: new Date().toISOString() };
      if (sb && user) { const { data, error } = await sb.from('dt_docs').insert({ data: x }).select('id').single(); if (error) throw error; x.id = data.id; }
      docs.unshift(x);
    }
    if (!(sb && user)) store.set('docs', docs);
    renderDocs(); renderVT(); renderPLNews(); renderNews();
  } catch (er) { alert('Chưa lưu được: ' + (er.message || er)); } finally { b.disabled = false; }
});
$('d-f').onsubmit = async e => {
  e.preventDefault();
  const x = { ten: $('d-ten').value.trim(), so: $('d-so').value.trim(), hl: $('d-hl').value, url: $('d-url').value.trim(), ghi: $('d-ghi').value.trim(), nhom: 'phapluat', luc: new Date().toISOString() };
  if (!x.ten) return;
  if (sb && user) { const { data, error } = await sb.from('dt_docs').insert({ data: x }).select('id').single(); if (error) return alert('Chưa lưu được: ' + error.message); x.id = data.id; docs.unshift(x); }
  else { docs.unshift(x); store.set('docs', docs); }
  $('d-f').reset(); renderDocs();
};
$('d-flt')?.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) { docF = b.dataset.f; renderDocs(); } });
$('d-q')?.addEventListener('input', renderDocs);
$('d-list').addEventListener('click', async e => {
  const b = e.target.closest('[data-del]'); if (!b) return; const d = docs[+b.dataset.del];
  if (!confirm(`Xóa "${d.ten}" khỏi danh sách?`)) return;
  if (sb && user && d.id) { const { error } = await sb.from('dt_docs').delete().eq('id', d.id); if (error) return alert(error.message); }
  docs.splice(+b.dataset.del, 1); if (!(sb && user)) store.set('docs', docs); renderDocs();
});

// ====== Kinh doanh ======
let items = [], openItem = -1;
const vnd = v => v ? Number(v).toLocaleString('vi-VN') + ' đ' : '—';
const GOIY = ['Phụ tùng xe tải', 'Lốp xe tải cũ', 'Pallet gỗ', 'Thùng carton', 'Đồ gia dụng', 'Máy lọc không khí', 'Đồ ăn vặt', 'Mỹ phẩm', 'Phụ kiện điện thoại', 'Quần áo trẻ em', 'Cây cảnh bonsai', 'Nông sản sạch', 'Thiết bị camera', 'Đồ cũ thanh lý văn phòng'];
async function loadItems() {
  if (sb && user) { const { data } = await sb.from('dt_items').select('id,data').order('created_at'); if (data) { items = data.map(r => ({ ...r.data, id: r.id })); const loc = store.get('items', []); for (const x of loc) await addItem(x, true); store.set('items', []); } }
  else items = store.get('items', []);
  renderItems();
}
async function addItem(x, silent) {
  x = { ten: String(x.ten).trim(), nhap: x.nhap || null, ban: x.ban || null, ghi: x.ghi || '', d: x.d || today10() };
  if (!x.ten || items.some(i => i.ten.toLowerCase() === x.ten.toLowerCase())) return;
  if (sb && user) { const { data } = await sb.from('dt_items').insert({ data: x }).select('id').single(); if (data) x.id = data.id; }
  items.push(x); if (!(sb && user)) store.set('items', items);
  if (!silent) renderItems();
}
async function delItem(x) { items = items.filter(i => i !== x); if (sb && user && x.id) await sb.from('dt_items').delete().eq('id', x.id); else store.set('items', items); renderItems(); }
function renderItems() {
  const links = t => [['Facebook', 'https://www.facebook.com/search/top?q=' + encodeURIComponent(t)], ['Marketplace', 'https://www.facebook.com/marketplace/search/?query=' + encodeURIComponent(t)], ['Nhóm Facebook', 'https://www.facebook.com/search/groups?q=' + encodeURIComponent(t)], ['Bài FB (qua Google)', 'https://www.google.com/search?q=' + encodeURIComponent('site:facebook.com ' + t)], ['Shopee', 'https://shopee.vn/search?keyword=' + encodeURIComponent(t)], ['Google Trends', 'https://trends.google.com/explore?geo=VN&date=today%2012-m&q=' + encodeURIComponent(t)], ['Giá sỉ 1688', 'https://www.google.com/search?q=' + encodeURIComponent('1688 ' + t)]];
  $('k-list').innerHTML = items.map((x, i) => { const lai = x.nhap && x.ban ? x.ban - x.nhap : null;
    return `<div class="lst" data-i="${i}"${openItem === i ? ' style="grid-column:1/-1"' : ''}><h4>${esc(x.ten)}</h4><div class="m">Nhập ${vnd(x.nhap)} · Bán ${vnd(x.ban)}${lai != null ? ` · <b class="${lai >= 0 ? 'up' : 'down'}">lãi ${vnd(lai)} (${num(lai / x.nhap * 100, 0)}%)</b>` : ''}</div>${x.ghi ? `<div class="m">${esc(x.ghi)}</div>` : ''}
    <div class="row">${links(x.ten).map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" style="padding:7px 10px;border:1px solid var(--line);border-radius:8px;text-decoration:none;font-size:14px;font-weight:600">${esc(t)}</a>`).join('')}</div>
    <div class="row"><button class="sm" data-open="${i}">${openItem === i ? 'Đóng' : 'Tìm trong app'}</button><button class="ghost sm" data-del="${i}">Xóa</button><span class="note">thêm ${esc(dmy(x.d))}</span></div>
    ${openItem === i ? `<div class="kpanel" data-k="${i}"></div>` : ''}</div>`; }).join('') || '<div class="empty">Chưa có mặt hàng nào. Nhập ở trên, chọn từ gợi ý bên dưới, hoặc bấm ＋ trên từ khóa ở tab Xu hướng.</div>';
  $('k-goiy').innerHTML = GOIY.filter(g => !items.some(i => i.ten === g)).map(g => `<button class="ghost sm" data-g="${esc(g)}">＋ ${esc(g)}</button>`).join('');
}
function trendsFrame(kind, kw) {
  const req = { comparisonItem: [{ keyword: kw, geo: 'VN', time: 'today 12-m' }], category: 0, property: '' };
  const eq = `q=${encodeURIComponent(kw)}&geo=VN&date=today 12-m`;
  const f = document.createElement('iframe');
  f.src = `https://trends.google.com/trends/embed/explore/${kind}?req=${encodeURIComponent(JSON.stringify(req))}&tz=-420&eq=${encodeURIComponent(eq)}&hl=vi`;
  f.style.cssText = 'width:100%;height:' + (kind === 'TIMESERIES' ? 360 : 420) + 'px;border:0;border-radius:10px;background:#fff'; f.loading = 'lazy'; f.title = 'Google Trends: ' + kw; return f;
}
let cseReady = null;
function loadCSE() {
  if (cseReady) return cseReady;
  cseReady = new Promise(res => { window.__gcse = { parsetags: 'explicit', callback: res }; const s = document.createElement('script'); s.src = 'https://cse.google.com/cse.js?cx=' + encodeURIComponent(CSE_CX); s.async = true; document.head.append(s); });
  return cseReady;
}
async function openPanel(i) {
  const x = items[i], el = document.querySelector(`.kpanel[data-k="${i}"]`); if (!x || !el) return;
  el.innerHTML = `<div class="seg" style="margin-top:6px"><button data-pt="ket" aria-pressed="true">Tin rao, sản phẩm</button><button data-pt="xh" aria-pressed="false">Mức quan tâm</button></div><div class="kbody"></div>`;
  const body = el.querySelector('.kbody');
  const show = async t => {
    for (const b of el.querySelectorAll('[data-pt]')) b.setAttribute('aria-pressed', b.dataset.pt === t);
    body.innerHTML = '';
    if (t === 'xh') { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'Mức độ người Việt tìm “' + x.ten + '” trên Google 12 tháng qua (100 = cao nhất), và các từ khóa liên quan đang tăng.'; const fb = document.createElement('p'); fb.className = 'note'; const al = document.createElement('a'); al.href = 'https://trends.google.com/explore?geo=VN&date=today%2012-m&q=' + encodeURIComponent(x.ten); al.target = '_blank'; al.rel = 'noopener'; al.textContent = 'Khung không hiện? Mở trên Google Trends'; fb.append(al); body.append(p, trendsFrame('TIMESERIES', x.ten), trendsFrame('RELATED_QUERIES', x.ten), fb); return; }
    if (!CSE_CX) { body.innerHTML = '<div class="empty" style="font-size:14px">Để hiện kết quả từ Facebook, Shopee, Lazada, Chợ Tốt ngay tại đây, cần một mã tìm kiếm Google miễn phí (làm một lần). Nhắn Claude “tạo mã tìm kiếm Google cho app” khi đang mở Chrome có khung Claude. Trong lúc chờ, dùng các nút tìm nhanh ở trên hoặc tab “Mức quan tâm”.</div>'; return; }
    const box = document.createElement('div'); box.id = 'cse-' + i; body.append(box);
    await loadCSE();
    const g = window.google?.search?.cse?.element; if (!g) { box.textContent = 'Không tải được công cụ tìm kiếm.'; return; }
    g.render({ div: box.id, tag: 'searchresults-only', gname: 'g' + i, attributes: { linkTarget: '_blank' } });
    g.getElement('g' + i).execute(x.ten + ' giá bán');
  };
  el.querySelector('.seg').onclick = e => { const b = e.target.closest('[data-pt]'); if (b) show(b.dataset.pt); };
  show(CSE_CX ? 'ket' : 'xh');
}
$('k-list').addEventListener('click', e => { const o = e.target.closest('[data-open]'); if (o) { const i = +o.dataset.open; openItem = openItem === i ? -1 : i; renderItems(); if (openItem === i) { openPanel(i); document.querySelector(`.kpanel[data-k="${i}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; } });
$('k-list').addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (!b) return; if (b.dataset.c) delItem(items[+b.dataset.del]); else { b.dataset.c = 1; b.textContent = 'Bấm lần nữa để xóa'; } });
$('k-goiy').addEventListener('click', async e => { const b = e.target.closest('[data-g]'); if (!b) return; await addItem({ ten: b.dataset.g }); const i = items.findIndex(x => x.ten === b.dataset.g); if (i >= 0) { openItem = i; renderItems(); openPanel(i); document.querySelector(`.kpanel[data-k="${i}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
$('k-form').onsubmit = async e => { e.preventDefault(); await addItem({ ten: $('k-ten').value, nhap: +$('k-nhap').value || null, ban: +$('k-ban').value || null, ghi: $('k-ghi').value }); $('k-form').reset(); };
renderItems();

// ====== Khởi động ======
let dataReady = false, sessionReady = !sb, ovStarted = false;
function tryInitOv() { if (dataReady && sessionReady && !ovStarted) { ovStarted = true; try { initOv(); } catch (e) { console.error(e); } } }
function fixHeader() { const hd = $('hdr'); if (hd) hd.style.top = '0px'; }
// Cuộn xuống thì thu gọn đầu trang (ẩn dải giá), vẫn giữ nút menu ☰ luôn nhìn thấy
let compact = false;
addEventListener('scroll', () => { const c = scrollY > 120 ? true : scrollY < 40 ? false : compact; if (c !== compact) { compact = c; document.body.classList.toggle('compact', c); } }, { passive: true });
// Menu chức năng bên trái: máy tính thì thu nhỏ/mở rộng, điện thoại thì trượt ra khi bấm ☰
const wide = () => matchMedia('(min-width:1000px)').matches;
function sideOpen(on) { document.body.classList.toggle('side-open', on); $('side-bg').hidden = !on; $('menu').setAttribute('aria-expanded', on); }
function sideMini(on) { document.body.classList.toggle('side-mini', on); store.set('side_mini', on); $('menu').setAttribute('aria-expanded', !on); setTimeout(() => { for (const s of charts.keys()) draw(s); }, 260); }
// Giao diện tối / sáng / tự động
function applyTheme(t) {
  try { localStorage.setItem('theme', t); } catch {}
  const r = t === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : t;
  document.documentElement.dataset.theme = r;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', r === 'light' ? '#ffffff' : '#14161b');
  for (const b of $('th-seg').children) b.setAttribute('aria-pressed', b.dataset.t === t);
  setTimeout(() => { for (const s of charts.keys()) draw(s); }, 50);
}
$('th-seg').onclick = e => { const b = e.target.closest('[data-t]'); if (b) applyTheme(b.dataset.t); };
applyTheme((() => { try { return localStorage.getItem('theme') || 'dark'; } catch { return 'dark'; } })());
$('btm-more').onclick = () => sideOpen(true);
// Lời chào trang chủ
function hello() {
  const h = new Date().getHours(), n = store.get('ten', '');
  $('hello-d').textContent = new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
  $('hello-n').textContent = (h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối') + (n ? ', ' + n : '') + ' 👋';
}
$('hello-n').onclick = () => { const n = prompt('Tên hiển thị trong lời chào:', store.get('ten', '')); if (n != null) { store.set('ten', n.trim().slice(0, 30)); hello(); } };
hello();
$('menu').onclick = () => wide() ? sideMini(!document.body.classList.contains('side-mini')) : sideOpen(!document.body.classList.contains('side-open'));
$('side-x').onclick = () => wide() ? sideMini(!document.body.classList.contains('side-mini')) : sideOpen(false);
$('side-bg').onclick = () => sideOpen(false);
$('nav').addEventListener('click', e => { if (e.target.closest('a') && !wide()) sideOpen(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('side-open')) sideOpen(false); });
if (store.get('side_mini', false)) document.body.classList.add('side-mini');
addEventListener('resize', fixHeader);
function renderTicker() {
  const w = D.world || {}, gh = (D.goldHistory || []).filter(p => p.barSell), vn = (D.indices || []).find(i => i.sym === 'VNINDEX')?.series || [], btc = (D.coins || []).find(c => c.ma === 'BTC');
  const ch = (a, b) => a != null && b ? (a / b - 1) * 100 : null;
  const items = [
    ['Vàng SJC', num(gh.at(-1)?.barSell, 1) + ' tr', ch(gh.at(-1)?.barSell, gh.at(-2)?.barSell), '#vang-bac'],
    ['Vàng TG', num(w.gold, 0) + ' $', w.goldPct, '#vang-bac'],
    ['VN-Index', num(vn.at(-1)?.c, 1), ch(vn.at(-1)?.c, vn.at(-2)?.c), '#chung-khoan'],
    ['Bitcoin', num(btc?.price, 0) + ' $', btc?.pct24, '#tien-ao'],
    ['Bạc TG', num(w.silver, 2) + ' $', w.silverPct, '#vang-bac'],
    ['USD/VND', num(w.usdvnd, 0), null, '#tong-quan'],
  ];
  $('tick').innerHTML = items.map(([t, v, c, href]) => `<a href="${href}"><span style="opacity:.8">${esc(t)}</span><b>${esc(v)}</b>${c == null ? '<span>&nbsp;</span>' : Math.abs(c) < 0.005 ? '<span style="opacity:.7">= 0%</span>' : `<span class="${c > 0 ? 'u' : 'd'}">${c > 0 ? '▲' : '▼'} ${num(Math.abs(c), 2)}%</span>`}</a>`).join('');
  fixHeader();
}
route(); fixHeader();
initGate(); renderAuth(); loadPlots(); loadItems(); loadDocs();
if (sb) {
  sb.auth.getSession().then(({ data }) => { user = data.session?.user || null; renderAuth(); loadPlots(); loadItems(); loadDocs(); window.finReload?.(); window.extraReload?.(); loadWatch(); sessionReady = true; tryInitOv(); if (!user) showGate(true); });
  sb.auth.onAuthStateChange((_e, s) => { if (_e === 'PASSWORD_RECOVERY') { gateMode('reset'); showGate(true); } if (_e === 'SIGNED_OUT') { gateMode('in'); showGate(true); } const u = s?.user || null; if (u?.id !== user?.id) { user = u; renderAuth(); loadPlots(); loadItems(); loadDocs(); window.finReload?.(); window.extraReload?.(); loadWatch(); if (u && dataReady) { ovStarted = false; tryInitOv(); } } });
}
loadData().then(d => {
  if (!d) { $('upd').textContent = 'Chưa có dữ liệu: bộ cập nhật trên GitHub chưa chạy lần nào.'; return; }
  D = d;
  setTimeout(() => { window.finRefresh?.(); window.extraRefresh?.(); renderBrief(); }, 0);
  $('upd').textContent = 'Cập nhật ' + new Date(d.updated).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  const bad = Object.entries(d.status || {}).filter(([, v]) => v !== 'ok').map(([k]) => k);
  $('src-st').textContent = bad.length ? 'Lần cập nhật gần nhất chưa lấy được: ' + bad.join(', ') + ' (đang hiện số cũ).' : '';
  for (const f of [renderTicker, renderOverview, renderZones, renderVang, renderCK, renderCoin]) { try { f(); } catch (e) { console.error(e); } }
  dataReady = true; tryInitOv();
});

// ====== Hỏi nhanh bằng giọng nói ======
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recOn = false;
const nrm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const nv = (v, d = 1) => v == null || isNaN(v) ? 'chưa có số' : Number(v).toLocaleString('vi-VN', { maximumFractionDigits: d });
const chgTxt = (a, b, u = '') => a != null && b ? (a === b ? 'không đổi so với hôm trước' : `${a > b ? 'tăng' : 'giảm'} ${nv(Math.abs(a - b), 2)}${u} (${nv(Math.abs(a / b - 1) * 100, 2)}%) so với hôm trước`) : '';
function quickAnswer(q) {
  const t = nrm(q); if (!D) return null;
  const gh = (D.goldHistory || []).filter(p => p.barSell), g = gh.at(-1), g0 = gh.at(-2);
  const out = [];
  if (/vang|sjc|nhan/.test(t)) {
    out.push(`Vàng miếng SJC: mua vào ${nv(g?.barBuy)} triệu, bán ra ${nv(g?.barSell)} triệu đồng một lượng, ${chgTxt(g?.barSell, g0?.barSell, ' triệu')}.`);
    if (g?.ringSjcSell || gh.findLast?.(p => p.ringSjcSell)) { const r = g?.ringSjcSell ? g : gh.findLast(p => p.ringSjcSell); out.push(`Nhẫn SJC bán ra ${nv(r.ringSjcSell)} triệu một lượng.`); }
    if (false) out.push(`Nhẫn SJC bán ra ${nv(g.ringSjcSell)} triệu một lượng.`);
    { const gp = D.world?.goldPct || 0; out.push(`Vàng thế giới ${nv(D.world?.gold, 0)} đô la một ounce, ${Math.abs(gp) < 0.01 ? 'đi ngang' : (gp > 0 ? 'tăng ' : 'giảm ') + nv(Math.abs(gp), 2) + '%'} trong ngày.`); }
  }
  if (/\bbac\b/.test(t)) out.push(`Bạc thế giới ${nv(D.world?.silver, 2)} đô la một ounce.`);
  if (/vn.?index|chung khoan|thi truong|co phieu/.test(t)) { const v = (D.indices || []).find(i => i.sym === 'VNINDEX')?.series || []; out.push(`VN-Index phiên ${dmy(v.at(-1)?.d)} đạt ${nv(v.at(-1)?.c, 2)} điểm, ${chgTxt(v.at(-1)?.c, v.at(-2)?.c, ' điểm').replace('hôm trước', 'phiên trước')}.`); }
  for (const st of D.stocks || []) if (new RegExp('\\b' + st.sym.toLowerCase() + '\\b').test(t)) { const v = st.series; out.push(`Mã ${st.sym}: ${nv(v.at(-1)?.c, 2)} nghìn đồng, ${chgTxt(v.at(-1)?.c, v.at(-2)?.c, ' nghìn').replace('hôm trước', 'phiên trước')}.`); }
  for (const c of D.coins || []) if (new RegExp('\\b(' + c.ma.toLowerCase() + '|' + nrm(c.ten) + ')\\b').test(t)) out.push(`${c.ten}: ${nv(c.price, c.price > 100 ? 0 : 2)} đô la, 24 giờ qua ${c.pct24 >= 0 ? 'tăng' : 'giảm'} ${nv(Math.abs(c.pct24), 2)}%.`);
  if (/dau|xang|diesel/.test(t) && FUEL?.current?.prices) { const P = FUEL.current.prices, H = (FUEL.history || []).filter(h => h.do05); out.push(`Dầu DO 0,05S ${nv(P.do05?.v1, 0)} đồng một lít${H.length > 1 ? `, kỳ ${dmy(H.at(-1).d)} ${H.at(-1).do05 < H.at(-2).do05 ? 'giảm' : 'tăng'} ${nv(Math.abs(H.at(-1).do05 - H.at(-2).do05), 0)} đồng` : ''}. Xăng RON 95-III ${nv(P.ron95_3?.v1, 0)}, E5 RON 92 ${nv(P.e5?.v1, 0)} đồng một lít.`); }
  if (/usd|ty gia|do la|dola|do my/.test(t)) out.push(`Tỷ giá đô la Mỹ khoảng ${nv(D.world?.usdvnd, 0)} đồng.`);
  if (/tai san|cua toi|danh muc/.test(t)) { const T = window.finTotals?.(); out.push(T ? `Tổng tài sản ghi trong nhật ký là ${nv(T.tong / 1e9, 2)} tỷ đồng, ${T.tong >= T.von ? 'lãi' : 'lỗ'} ${nv(Math.abs(T.tong - T.von) / 1e6, 1)} triệu so với vốn.` : 'Anh chưa ghi tài sản nào trong mục Tài chính, Nhật ký.'); }
  if (/tin|ban tin|van tai|cang|phap luat|quy dinh/.test(t) && NEWS) {
    const cat = /phap luat|quy dinh|luat/.test(t) ? 'phapluat' : 'vantai';
    const it = uniq(NEWS.items.filter(i => i.cat === cat).sort((a, b) => String(b.t).localeCompare(String(a.t)))).slice(0, 3);
    if (it.length) out.push((cat === 'vantai' ? 'Tin vận tải mới: ' : 'Quy định mới: ') + it.map((i, k) => `${k + 1}. ${i.title}.`).join(' '));
  }
  if (/nha dat|tin rao|bat dong san/.test(t) && typeof WTR !== 'undefined') { const n = WTR.filter(x => x.first_seen > wtSeen()).length; out.push(`Có ${n} tin rao mới khớp tiêu chí theo dõi.`); }
  return out.length ? out.join('\n') : null;
}
function speak(txt) {
  if (!$('vc-tts').checked || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(txt.replace(/\n/g, '. ')); u.lang = 'vi-VN'; u.rate = 1.02;
  const v = speechSynthesis.getVoices().find(x => /^vi/i.test(x.lang)); if (v) u.voice = v;
  speechSynthesis.speak(u);
}
async function askVoice(q) {
  q = q.trim(); if (!q) return;
  $('vc-q').textContent = '“' + q + '”'; const a = $('vc-a');
  const local = quickAnswer(q);
  if (local) { a.textContent = local; speak(local); return; }
  if (!(sb && user)) { a.textContent = 'Câu này cần hỏi AI. Anh đăng nhập để dùng.'; return; }
  a.textContent = 'Đang hỏi AI…';
  try { const r = await agCall({ mode: 'chat', question: q + ' (Trả lời ngắn gọn 2-4 câu, dễ nghe khi đọc to.)', context: ovContext(), history: [] }); a.textContent = r.text; speak(r.text); }
  catch (e) { a.textContent = 'AI chưa trả lời được: ' + e.message; }
}
function openVoice(auto) { $('vc').hidden = false; $('vc-a').textContent = ''; $('vc-q').textContent = ''; if (!SR) $('vc-st').textContent = 'Trình duyệt này chưa hỗ trợ nhận giọng nói, anh gõ câu hỏi bên dưới.'; else if (auto) listen(); }
function closeVoice() { $('vc').hidden = true; try { rec?.abort(); } catch {} window.speechSynthesis?.cancel(); }
function listen() {
  if (!SR) return; if (recOn) { rec.stop(); return; }
  rec = new SR(); rec.lang = 'vi-VN'; rec.interimResults = true; rec.maxAlternatives = 1;
  let finalT = '';
  rec.onstart = () => { recOn = true; $('vc-mic').classList.add('on'); $('vc-st').textContent = 'Đang nghe… nói xong sẽ tự trả lời.'; window.speechSynthesis?.cancel(); };
  rec.onresult = e => { let it = ''; for (const r of e.results) (r.isFinal ? (finalT = r[0].transcript) : (it += r[0].transcript)); $('vc-q').textContent = '“' + (finalT || it) + '”'; };
  rec.onerror = e => { $('vc-st').textContent = e.error === 'not-allowed' ? 'Chưa cho phép dùng micro: vào Cài đặt trình duyệt để cho phép.' : 'Không nghe rõ, anh thử lại.'; };
  rec.onend = () => { recOn = false; $('vc-mic').classList.remove('on'); $('vc-st').textContent = 'Bấm micro để hỏi tiếp.'; if (finalT) askVoice(finalT); };
  rec.start();
}
$('mic').onclick = () => openVoice(true);
$('vc-mic').onclick = listen;
$('vc-x').onclick = closeVoice;
$('vc').addEventListener('click', e => { if (e.target.id === 'vc') closeVoice(); });
$('vc-f').onsubmit = e => { e.preventDefault(); askVoice($('vc-in').value); $('vc-in').value = ''; };
$('vc-sug').onclick = e => { const b = e.target.closest('button'); if (b) askVoice(b.textContent); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('vc').hidden) closeVoice(); });

// Cầu nối cho fin.js
window.APP = { brief: () => renderBrief(), get FUEL() { return FUEL; }, get D() { return D; }, get sb() { return sb; }, get user() { return user; }, $, esc, num, store, chart };
}
