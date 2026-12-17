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
const prices = s => (s.match(/\b\d{2}[.,]\d{3}\b/g) || []).map(x => +x.replace(/[.,]/, '')).filter(v => v > 8000 && v < 60000);
const isoOf = s => { const m = s.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2})\b/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null; };
const match = row => PRODUCTS.find(([, , re]) => re.test(row));

const old = await (async () => { try { return JSON.parse(await fs.readFile(FILE, 'utf8')); } catch { return { history: [] }; } })();
const status = {};
let current = old.current || null;

// 1. Giá hiện tại (vùng 1, vùng 2)
try {
  const H0 = await text('https://giaxanghomnay.com/'), L = lines(H0), cur = {};
  status._len = H0.length; status._mau = L.filter(l => /DO|RON|vùng/i.test(l)).slice(0, 6).join(' ## ').slice(0, 600) || L.slice(0, 15).join(' ## ').slice(0, 600);
  let when = null;
  for (const row of L) {
    if (!when && /c(ậ|a)p nh(ậ|a)t|hi(ệ|e)u l(ự|u)c|(á|a)p d(ụ|u)ng/i.test(row)) when = isoOf(row) || when;
    const p = match(row), v = prices(row);
    if (p && v.length && !cur[p[0]]) cur[p[0]] = { ten: p[1], v1: v[0], v2: v[1] ?? null };
  }
  if (!cur.do05) throw new Error('không thấy giá dầu DO 0,05S');
  current = { d: when, prices: cur };
  status['Giá hiện tại'] = 'ok';
} catch (e) { status['Giá hiện tại'] = 'lỗi: ' + (e.message || e); console.error(e); }

// 2. Lịch sử các kỳ điều chỉnh (giá vùng 1)
const hist = new Map((old.history || []).map(h => [h.d, h]));
try {
  const L = lines(await text('https://giaxanghomnay.com/lich-su-gia-xang'));
  let d = null, n = 0;
  for (const row of L) {
    const dd = isoOf(row); if (dd && !match(row)) { d = dd; continue; }
    const p = match(row), v = prices(row);
    if (d && p && v.length) { const h = hist.get(d) || { d }; if (h[p[0]] == null) { h[p[0]] = v[0]; n++; } hist.set(d, h); }
  }
  if (!n) throw new Error('không đọc được bảng lịch sử');
  status['Lịch sử'] = 'ok · ' + hist.size + ' kỳ';
} catch (e) { status['Lịch sử'] = 'lỗi: ' + (e.message || e); console.error(e); }

// Giá hiện tại cũng là một mốc lịch sử
if (current?.prices?.do05) {
  const d = current.d || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10), h = hist.get(d) || { d };
  for (const [k, x] of Object.entries(current.prices)) h[k] ??= x.v1;
  const prev = [...hist.values()].filter(x => x.d < d).sort((a, b) => a.d.localeCompare(b.d)).at(-1);
  if (!prev || prev.do05 !== h.do05 || hist.has(d)) hist.set(d, h);
}
const history = [...hist.values()].sort((a, b) => a.d.localeCompare(b.d)).slice(-400);
await fs.mkdir(new URL('.', FILE), { recursive: true });
await fs.writeFile(FILE, JSON.stringify({ updated: new Date().toISOString(), nguon: 'Giá bán lẻ Petrolimex, tổng hợp từ giaxanghomnay.com', status, current, history }, null, 1));
console.log(status, history.length, 'kỳ', current?.prices?.do05);
