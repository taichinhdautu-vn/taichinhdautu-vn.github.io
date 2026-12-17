// Giá xăng dầu bán lẻ Petrolimex (vùng 1, vùng 2) và lịch sử các kỳ điều chỉnh.
// Nguồn: trang tổng hợp giá công khai giaxanghomnay.com (dẫn lại giá Petrolimex). Lịch sử được cộng dồn qua mỗi lần chạy.
import fs from 'node:fs/promises';

const FILE = new URL('../data/fuel.json', import.meta.url);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
// Khóa sản phẩm → cách nhận ra trong bảng
const PRODUCTS = [
  ['do05', 'Dầu DO 0,05S-II', /DO\s*0[,.]05\s*S/i],
  ['do001', 'Dầu DO 0,001S-V', /DO\s*0[,.]001\s*S/i],
  ['ron95_3', 'Xăng E10 RON 95-III', /RON\s*95[^|]*(M(ứ|u)c\s*3|-\s*III)/i],
  ['ron95_5', 'Xăng E10 RON 95-V', /RON\s*95[^|]*(M(ứ|u)c\s*5|-\s*V\b)/i],
  ['e5', 'Xăng E5 RON 92-II', /E5\s*RON\s*92|RON\s*92/i],
  ['dauhoa', 'Dầu hỏa 2-K', /D(ầ|a)u\s*h(ỏ|o)a/i],
];

async function text(url) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
  try { const r = await fetch(url, { signal: ctl.signal, headers: { 'user-agent': UA } }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); }
  finally { clearTimeout(t); }
}
// HTML → các dòng chữ; ô bảng nối bằng " | "
const lines = html => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<\/t[dh]>/gi, ' | ').replace(/<\/(tr|p|div|li|h\d|table|section|article)>|<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .split('\n').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
// Tách HTML thành chuỗi: tiêu đề (h1–h4) và từng dòng bảng (ô nối bằng " | ")
const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/\s+/g, ' ').trim();
const tokens = html => [...html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').matchAll(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>|Ngày\s*\d{1,2}\/\d{1,2}\/20\d{2}|<tr[\s\S]*?<\/tr>|<table\b|<\/table>/gi)]
  .map(m => /^ngày/i.test(m[0]) ? { h: m[0] } : m[0].startsWith('<tr') ? { tr: [...m[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c => strip(c[1])) } : m[0].startsWith('<h') ? { h: strip(m[0]) } : { t: m[0] });
const prices = s => (s.match(/\b\d{2}[.,]\d{3}\b/g) || []).map(x => +x.replace(/[.,]/, '')).filter(v => v > 8000 && v < 60000);
const isoOf = s => { const m = s.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2})\b/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
const match = row => PRODUCTS.find(([, , re]) => re.test(row));

const old = await (async () => { try { return JSON.parse(await fs.readFile(FILE, 'utf8')); } catch { return { history: [] }; } })();
const status = {};
let current = old.current || null;

// 1. Giá hiện tại (bảng đầu tiên của Petrolimex: cột Giá vùng 1, Giá vùng 2)
try {
  const H0 = await text('https://giaxanghomnay.com/'), T = tokens(H0), cur = {};
  let i1 = -1, i2 = -1, inTab = false, done = false;
  for (const k of T) {
    if (done) break;
    if (k.t) { if (/^<table/i.test(k.t)) { inTab = true; i1 = i2 = -1; } else { if (inTab && Object.keys(cur).length) done = true; inTab = false; } continue; }
    if (!k.tr) continue;
    const head = k.tr.findIndex(c => /vùng 1/i.test(c)); if (head >= 0) { i1 = head; i2 = k.tr.findIndex(c => /vùng 2/i.test(c)); continue; }
    if (i1 < 0) continue;
    const p = match(k.tr[0]); if (!p || cur[p[0]]) continue;
    const v1 = prices(k.tr[i1] || '')[0], v2 = i2 >= 0 ? prices(k.tr[i2] || '')[0] : null;
    if (v1) cur[p[0]] = { ten: p[1], v1, v2: v2 ?? null };
  }
  if (!cur.do05) throw new Error('không thấy giá dầu DO 0,05S');
  const when = isoOf((H0.match(/Petrolimex c(ậ|a)p nh(ậ|a)t\s*(\d{4}-\d{2}-\d{2})/i) || [])[3]?.split('-').reverse().join('/') || '');
  current = { d: when, prices: cur };
  status['Giá hiện tại'] = 'ok';
} catch (e) { status['Giá hiện tại'] = 'lỗi: ' + (e.message || e); console.error(e); }

// 2. Lịch sử các kỳ điều chỉnh (giá vùng 1): tiêu đề "Ngày dd/mm/yyyy" rồi bảng Giá cũ | Giá mới
const hist = new Map((old.history || []).map(h => [h.d, h]));
try {
  const T = [...tokens(await text('https://giaxanghomnay.com/lich-su-gia-xang').catch(() => '')), ...tokens(await text('https://giaxanghomnay.com/').catch(() => ''))];
  let d = null, iNew = -1, iOld = -1, n = 0;
  for (const k of T) {
    if (k.h) { const dd = isoOf(k.h); if (dd) d = dd; continue; }
    if (!k.tr) continue;
    const hn = k.tr.findIndex(c => /giá mới/i.test(c)); if (hn >= 0) { iNew = hn; iOld = k.tr.findIndex(c => /giá cũ/i.test(c)); continue; }
    const p = match(k.tr[0]); if (!d || !p) continue;
    const vNew = prices(k.tr[iNew >= 0 ? iNew : 1] || '')[0]; if (!vNew) continue;
    const h = hist.get(d) || { d }; if (h[p[0]] == null) { h[p[0]] = vNew; n++; } hist.set(d, h);
    if (iOld >= 0) { const vOld = prices(k.tr[iOld] || '')[0]; if (vOld) (h._cu ||= {})[p[0]] = vOld; }
  }
  if (!n) throw new Error('không đọc được bảng lịch sử');
  status['Lịch sử'] = 'ok · ' + hist.size + ' kỳ';
} catch (e) { status['Lịch sử'] = 'lỗi: ' + (e.message || e); console.error(e); }

// Giá hiện tại: chỉ thêm làm mốc mới khi khác kỳ gần nhất (ngày = hôm nay)
const sig = h => PRODUCTS.map(([k]) => h[k] ?? '').join(',');
if (current?.prices?.do05) {
  const cur = Object.fromEntries(Object.entries(current.prices).map(([k, x]) => [k, x.v1]));
  const last = [...hist.values()].sort((a, b) => a.d.localeCompare(b.d)).at(-1);
  const same = last && Object.entries(cur).every(([k, v]) => last[k] == null || last[k] === v);
  if (!same) { const d = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); hist.set(d, { d, ...cur }); }
  if (last) current.d = same ? last.d : current.d;
}
// Bỏ các mốc trùng y hệt mốc trước (do lần chạy cũ thêm nhầm)
{ let prev = null; for (const h of [...hist.values()].sort((a, b) => a.d.localeCompare(b.d))) { const same = prev && !h._cu && PRODUCTS.every(([k]) => h[k] == null || prev[k] == null || h[k] === prev[k]); if (same) hist.delete(h.d); else prev = h; } }
const history = [...hist.values()].sort((a, b) => a.d.localeCompare(b.d)).slice(-400);
await fs.mkdir(new URL('.', FILE), { recursive: true });
await fs.writeFile(FILE, JSON.stringify({ updated: new Date().toISOString(), nguon: 'Giá bán lẻ Petrolimex, tổng hợp từ giaxanghomnay.com', status, current, history }, null, 1));
console.log(status, history.length, 'kỳ', current?.prices?.do05);
