// Lấy dữ liệu giá cho app Trợ lý đầu tư. Chạy trên GitHub Actions (Node 20+).
// Mỗi nguồn chạy riêng; nguồn nào lỗi thì giữ số cũ và ghi vào status.
import fs from 'node:fs/promises';

const ROOT = new URL('../data/', import.meta.url);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
const LUONG_PER_OZ = 37.5 / 31.1034768; // 1 lượng = 1,20565 ounce
const status = {};

async function get(url, opt = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(url, { ...opt, signal: ctl.signal, headers: { 'user-agent': UA, accept: '*/*', ...(opt.headers || {}) } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r;
  } finally { clearTimeout(timer); }
}
const json = async (u, o) => (await get(u, o)).json();
const text = async (u, o) => (await get(u, o)).text();
async function tryRun(name, fn) {
  try { const v = await fn(); status[name] = 'ok'; return v; }
  catch (e) { status[name] = 'lỗi: ' + (e.message || e); console.error(name, e.message || e); return null; }
}
async function readJSON(name, def) { try { return JSON.parse(await fs.readFile(new URL(name, ROOT), 'utf8')); } catch { return def; } }
async function writeJSON(name, v) { await fs.mkdir(new URL('.', new URL(name, ROOT)), { recursive: true }); await fs.writeFile(new URL(name, ROOT), JSON.stringify(v, null, 1)); }

const vnDate = (ms = Date.now()) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
function n(s) {
  if (typeof s === 'number') return s;
  s = String(s ?? '').trim();
  if (!s) return null;
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, '');
  else s = s.replace(/,/g, '');
  const v = parseFloat(s);
  return isNaN(v) ? null : v;
}
// Đổi giá thô (không rõ đơn vị) sang triệu đồng/lượng, dựa vào giá quy đổi từ thế giới.
function toTrieuLuong(v, ref) {
  if (v == null || !ref) return null;
  const mult = [1e-6, 1e-5, 1e-3, 1e-2, 1, 10];
  let best = null, bd = 9;
  for (const m of mult) { const x = v * m, r = x / ref, d = Math.abs(Math.log(r / 1.08)); if (r > 0.6 && r < 1.7 && d < bd) { bd = d; best = x; } }
  return best == null ? null : Math.round(best * 100) / 100;
}

// ---------- Thế giới (Yahoo Finance) ----------
async function yahoo(sym, range = '6mo') {
  const j = await json(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=1d`);
  const r = j.chart.result[0], q = r.indicators.quote[0];
  const pts = r.timestamp.map((t, i) => ({ d: vnDate(t * 1000), c: q.close[i] })).filter(p => p.c != null);
  const price = r.meta.regularMarketPrice ?? pts.at(-1)?.c;
  const prev = pts.length > 1 ? (pts.at(-1).d === vnDate() ? pts.at(-2).c : pts.at(-1).c) : null;
  return { price, prev, series: pts };
}

// ---------- Vàng trong nước ----------
async function sjc() {
  const body = 'method=GetCurrentGoldPricesByBranch&BranchId=1';
  const j = await json('https://sjc.com.vn/GoldPrice/Services/PriceService.ashx', { method: 'POST', body, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  return (j.data || []).map(r => ({ src: 'SJC', name: r.TypeName, buy: n(r.BuyValue ?? r.Buy), sell: n(r.SellValue ?? r.Sell) }));
}
async function doji() {
  const x = await text('http://giavang.doji.vn/api/giavang/?api_key=258fbd2a72ce8481089d88c678e9fe4f');
  const rows = [];
  for (const m of x.matchAll(/<Row\s+([^>]*?)\/?>/g)) {
    const a = {}; for (const k of m[1].matchAll(/(\w+)="([^"]*)"/g)) a[k[1]] = k[2];
    if (a.Name) rows.push({ src: 'DOJI', name: a.Name, buy: n(a.Buy), sell: n(a.Sell) });
  }
  return rows;
}
async function pnj() {
  const j = await json('https://edge-api.pnj.io/ecom-frontend/v1/get-gold-price?zone=00');
  return (j.data || []).map(r => ({ src: 'PNJ', name: r.tensp, buy: n(r.giamua), sell: n(r.giaban) }));
}
async function btmc() {
  const j = await json('http://api.btmc.vn/api/BTMCAPI/getpricebtmc?key=3kd8ub1llcg9t45hnoh8hmn7t5kc2v');
  return (j.DataList?.Data || []).map(d => {
    const i = d['@row']; return { src: 'Bảo Tín Minh Châu', name: d[`@n_${i}`], buy: n(d[`@pb_${i}`]), sell: n(d[`@ps_${i}`]) };
  }).filter(r => r.name);
}
const isBar = s => /sjc/i.test(s) && !/nhẫn|nhan|nữ trang|trang sức|0[.,]5|2 chỉ|1 chỉ|5 phân/i.test(s);
const isRing = s => /nhẫn|nhan|tròn|trơn/i.test(s) && /999/i.test(s);
const isSilver = s => /bạc|bac|silver/i.test(s);

// ---------- Chứng khoán (VNDirect, dự phòng VPS) ----------
async function hist(sym, days = 200) {
  const to = Math.floor(Date.now() / 1000), from = to - days * 86400;
  const urls = [
    `https://dchart-api.vndirect.com.vn/dchart/history?resolution=D&symbol=${sym}&from=${from}&to=${to}`,
    `https://histdatafeed.vps.com.vn/tradingview/history?resolution=D&symbol=${sym}&from=${from}&to=${to}`,
  ];
  let err;
  for (const u of urls) {
    try {
      const j = await json(u);
      if (!j.t || !j.t.length) throw new Error('rỗng');
      return j.t.map((t, i) => ({ d: vnDate(t * 1000), o: +j.o[i], h: +j.h[i], l: +j.l[i], c: +j.c[i], v: +j.v[i] }));
    } catch (e) { err = e; }
  }
  throw err;
}

// ---------- Tiền ảo ----------
const COINS = [['BTC', 'bitcoin', 'Bitcoin'], ['ETH', 'ethereum', 'Ethereum'], ['BNB', 'binancecoin', 'BNB'], ['SOL', 'solana', 'Solana'], ['XRP', 'ripple', 'XRP'], ['DOGE', 'dogecoin', 'Dogecoin']];
async function coinsGecko() {
  const j = await json(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${COINS.map(c => c[1]).join(',')}&price_change_percentage=24h,7d`);
  return COINS.map(([ma, id, ten]) => { const c = j.find(x => x.id === id) || {}; return { ma, ten, price: c.current_price, pct24: c.price_change_percentage_24h_in_currency, pct7: c.price_change_percentage_7d_in_currency, cap: c.market_cap }; });
}
async function klines(sym) {
  const j = await json(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}USDT&interval=1d&limit=200`);
  return j.map(k => ({ d: vnDate(k[0]), o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }));
}

// ---------- Chạy ----------
const cfg = await readJSON('config.json', { stocks: ['VCB', 'FPT', 'HPG', 'GMD', 'HAH', 'VSC'] });
const old = await readJSON('latest.json', {});
const out = { updated: new Date().toISOString(), status };

// Thế giới + tỷ giá
const gold = await tryRun('Vàng thế giới (Yahoo)', () => yahoo('GC=F'));
const silver = await tryRun('Bạc thế giới (Yahoo)', () => yahoo('SI=F'));
let usdvnd = (await tryRun('Tỷ giá USD/VND (Yahoo)', () => yahoo('VND=X', '1mo')))?.price;
if (!usdvnd) usdvnd = (await tryRun('Tỷ giá USD/VND (dự phòng)', async () => (await json('https://open.er-api.com/v6/latest/USD')).rates.VND)) || old.world?.usdvnd;
const goldUsd = gold?.price ?? old.world?.gold;
const silverUsd = silver?.price ?? old.world?.silver;
const refGold = goldUsd && usdvnd ? goldUsd * usdvnd * LUONG_PER_OZ / 1e6 : null;
const refSilver = silverUsd && usdvnd ? silverUsd * usdvnd * LUONG_PER_OZ / 1e6 : null;
out.world = {
  gold: goldUsd, goldPct: gold && gold.prev ? (gold.price / gold.prev - 1) * 100 : old.world?.goldPct,
  silver: silverUsd, silverPct: silver && silver.prev ? (silver.price / silver.prev - 1) * 100 : old.world?.silverPct,
  usdvnd, goldVnd: refGold && Math.round(refGold * 100) / 100,
  goldSeries: gold?.series ?? old.world?.goldSeries ?? [], silverSeries: silver?.series ?? old.world?.silverSeries ?? [],
};

// Vàng trong nước
const raw = [];
// SJC, DOJI, Bảo Tín Minh Châu chặn máy chủ GitHub nên chỉ gọi PNJ (có cả giá vàng miếng SJC); giá SJC theo ngày lấy ở phần lịch sử bên dưới
for (const [name, fn] of [['PNJ', pnj]]) {
  const r = await tryRun('Vàng ' + name, fn); if (r) raw.push(...r);
}
const rows = [];
for (const r of raw) {
  const silverRow = isSilver(r.name);
  const ref = silverRow ? refSilver : refGold;
  if (!silverRow && !isBar(r.name) && !isRing(r.name)) continue;
  const buy = toTrieuLuong(r.buy, ref), sell = toTrieuLuong(r.sell, ref);
  if (sell == null && buy == null) continue;
  rows.push({ src: r.src, name: r.name.trim(), kind: silverRow ? 'bac' : isBar(r.name) ? 'mieng' : 'nhan', buy, sell });
}
// bớt trùng: mỗi nguồn tối đa 2 dòng mỗi loại
const seen = {};
out.gold = rows.filter(r => { const k = r.src + r.kind; seen[k] = (seen[k] || 0) + 1; return seen[k] <= 2; });
if (!out.gold.length) out.gold = old.gold || [];
const pick = (kind, src) => out.gold.find(r => r.kind === kind && (!src || r.src === src));
const bar = pick('mieng', 'SJC') || pick('mieng'), ring = pick('nhan');

// Lịch sử vàng trong nước theo ngày (không có API lịch sử miễn phí nên tự tích lũy)
const gh = await readJSON('history/gold.json', []);
const today = vnDate();
const pt = { d: today, barBuy: bar?.buy, barSell: bar?.sell, ringBuy: ring?.buy, ringSell: ring?.sell, world: out.world.goldVnd, silver: silverUsd };
const gi = gh.findIndex(p => p.d === today);
if (bar || ring) { if (gi >= 0) gh[gi] = pt; else gh.push(pt); }
// Lấy bù lịch sử SJC miếng và nhẫn SJC từ trang lịch sử công khai (mỗi lần tối đa 20 ngày, chậm rãi)
const ghMap = new Map(gh.map(p => [p.d, p]));
let filled = 0;
for (let i = 1; i <= 180 && filled < 40; i++) {
  const d = vnDate(Date.now() - i * 864e5);
  const cur = ghMap.get(d);
  if (cur && (cur.barSell != null || cur.noData)) continue;
  const [y, m, dd] = d.split('-');
  const r = await tryRun('Lịch sử vàng ' + d, async () => {
    const t = (await text(`https://tygiausd.org/LichSuGiaVang?date=${dd}-${m}-${y}`)).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
    const grab = label => { const k = t.indexOf(label); if (k < 0) return null; const nums = t.slice(k + label.length, k + label.length + 120).trim().split(' ').map(s => (s.match(/^\d{1,3}(?:,\d{3})+/) || [])[0]).filter(Boolean); return nums && nums.length >= 2 ? [n(nums[0]), n(nums[1])] : null; };
    const bar = grab('SJC HCM 1-10L'), ring = grab('Vàng nhẫn 1c, 2c, 5c');
    return { bar, ring };
  });
  filled++;
  const pt = cur || { d };
  if (r?.bar) { pt.barBuy = toTrieuLuong(r.bar[0], refGold); pt.barSell = toTrieuLuong(r.bar[1], refGold); }
  if (r?.ring) { pt.ringSjcBuy = toTrieuLuong(r.ring[0], refGold); pt.ringSjcSell = toTrieuLuong(r.ring[1], refGold); }
  if (r && !r.bar) pt.noData = true;
  if (r) ghMap.set(d, pt);
  await new Promise(res => setTimeout(res, 1500));
}
for (const k of Object.keys(status)) if (k.startsWith('Lịch sử vàng ') && status[k] === 'ok') delete status[k];
gh.length = 0; gh.push(...[...ghMap.values()].sort((a, b) => a.d < b.d ? -1 : 1));
await writeJSON('history/gold.json', gh.slice(-1500));
out.goldHistory = gh.slice(-180);

// Chứng khoán
const IDX = [['VNINDEX', 'VN-Index'], ['VN30', 'VN30'], ['HNX', 'HNX-Index'], ['UPCOM', 'UPCoM']];
out.indices = [];
for (const [sym, ten] of IDX) {
  const s = await tryRun('Chỉ số ' + ten, () => hist(sym));
  const o = old.indices?.find(x => x.sym === sym);
  out.indices.push(s ? { sym, ten, series: s.map(p => ({ d: p.d, c: p.c, v: p.v })) } : o || { sym, ten, series: [] });
}
out.stocks = [];
for (const sym of cfg.stocks) {
  const s = await tryRun('Mã ' + sym, () => hist(sym));
  const o = old.stocks?.find(x => x.sym === sym);
  out.stocks.push(s ? { sym, series: s.map(p => ({ d: p.d, c: p.c, h: p.h, l: p.l, v: p.v })) } : o || { sym, series: [] });
}

// Tiền ảo
const cg = await tryRun('Tiền ảo (CoinGecko)', coinsGecko);
out.coins = [];
for (const [ma, , ten] of COINS) {
  const k = await tryRun('Lịch sử ' + ma + ' (Binance)', () => klines(ma));
  const o = old.coins?.find(x => x.ma === ma) || {};
  const g = cg?.find(x => x.ma === ma) || {};
  const series = k ? k.map(p => ({ d: p.d, c: p.c, v: p.v })) : o.series || [];
  const last = series.at(-1)?.c, prev = series.at(-2)?.c, wk = series.at(-8)?.c;
  out.coins.push({
    ma, ten, price: g.price ?? last ?? o.price,
    pct24: g.pct24 ?? (last && prev ? (last / prev - 1) * 100 : o.pct24),
    pct7: g.pct7 ?? (last && wk ? (last / wk - 1) * 100 : o.pct7),
    cap: g.cap ?? o.cap, series,
  });
}
out.fearGreed = await tryRun('Chỉ số sợ hãi – tham lam', async () => (await json('https://api.alternative.me/fng/?limit=60')).data.map(d => ({ d: vnDate(d.timestamp * 1000), v: +d.value, label: d.value_classification })).reverse()) ?? old.fearGreed ?? [];

await writeJSON('latest.json', out);
console.log(JSON.stringify(status, null, 1));

// ---------- Tin tức & xu hướng (RSS công khai: chỉ lấy tiêu đề, link, thời gian) ----------
const FEEDS = [
  ['trends', 'Google Trends VN', 'https://trends.google.com/trending/rss?geo=VN'],
  ['kinhdoanh', 'VnExpress Kinh doanh', 'https://vnexpress.net/rss/kinh-doanh.rss'],
  ['kinhdoanh', 'VnExpress Bất động sản', 'https://vnexpress.net/rss/bat-dong-san.rss'],
  ['kinhdoanh', 'Tuổi Trẻ Kinh doanh', 'https://tuoitre.vn/rss/kinh-doanh.rss'],
  ['congnghe', 'VnExpress Số hóa', 'https://vnexpress.net/rss/so-hoa.rss'],
  ['congnghe', 'Tuổi Trẻ Công nghệ', 'https://tuoitre.vn/rss/nhip-song-so.rss'],
  ['thegioi', 'Hacker News', 'https://hnrss.org/frontpage'],
  ['thegioi', 'TechCrunch', 'https://techcrunch.com/feed/'],
  // Google News theo chủ đề (tiêu đề có dạng "Tiêu đề - Tên báo")
  ['vantai', 'vận tải container', 'https://news.google.com/rss/search?q=v%E1%BA%ADn%20t%E1%BA%A3i%20container&hl=vi&gl=VN&ceid=VN:vi'],
  ['vantai', 'cảng Hải Phòng', 'https://news.google.com/rss/search?q=c%E1%BA%A3ng%20H%E1%BA%A3i%20Ph%C3%B2ng&hl=vi&gl=VN&ceid=VN:vi'],
  ['vantai', 'giá xăng dầu', 'https://news.google.com/rss/search?q=gi%C3%A1%20x%C4%83ng%20d%E1%BA%A7u%20%C4%91i%E1%BB%81u%20ch%E1%BB%89nh&hl=vi&gl=VN&ceid=VN:vi'],
  ['vantai', 'logistics Việt Nam', 'https://news.google.com/rss/search?q=logistics%20Vi%E1%BB%87t%20Nam&hl=vi&gl=VN&ceid=VN:vi'],
  ['vantai', 'cước vận tải biển', 'https://news.google.com/rss/search?q=c%C6%B0%E1%BB%9Bc%20v%E1%BA%ADn%20t%E1%BA%A3i%20bi%E1%BB%83n%20container&hl=vi&gl=VN&ceid=VN:vi'],
  ['vantai', 'phí BOT cao tốc', 'https://news.google.com/rss/search?q=ph%C3%AD%20BOT%20cao%20t%E1%BB%91c&hl=vi&gl=VN&ceid=VN:vi'],
  ['phapluat', 'văn bản mới có hiệu lực', 'https://news.google.com/rss/search?q=ngh%E1%BB%8B%20%C4%91%E1%BB%8Bnh%20th%C3%B4ng%20t%C6%B0%20c%C3%B3%20hi%E1%BB%87u%20l%E1%BB%B1c%20t%E1%BB%AB&hl=vi&gl=VN&ceid=VN:vi'],
  ['phapluat', 'quy định thuế doanh nghiệp', 'https://news.google.com/rss/search?q=quy%20%C4%91%E1%BB%8Bnh%20m%E1%BB%9Bi%20thu%E1%BA%BF%20doanh%20nghi%E1%BB%87p&hl=vi&gl=VN&ceid=VN:vi'],
  ['phapluat', 'hóa đơn điện tử', 'https://news.google.com/rss/search?q=quy%20%C4%91%E1%BB%8Bnh%20h%C3%B3a%20%C4%91%C6%A1n%20%C4%91i%E1%BB%87n%20t%E1%BB%AD&hl=vi&gl=VN&ceid=VN:vi'],
  ['phapluat', 'quy định vận tải đường bộ', 'https://news.google.com/rss/search?q=quy%20%C4%91%E1%BB%8Bnh%20m%E1%BB%9Bi%20kinh%20doanh%20v%E1%BA%ADn%20t%E1%BA%A3i%20%C4%91%C6%B0%E1%BB%9Dng%20b%E1%BB%99&hl=vi&gl=VN&ceid=VN:vi'],
  ['phapluat', 'luật lao động bảo hiểm', 'https://news.google.com/rss/search?q=quy%20%C4%91%E1%BB%8Bnh%20m%E1%BB%9Bi%20lao%20%C4%91%E1%BB%99ng%20b%E1%BA%A3o%20hi%E1%BB%83m%20x%C3%A3%20h%E1%BB%99i&hl=vi&gl=VN&ceid=VN:vi'],
];
const unx = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ').trim();
const news = { updated: new Date().toISOString(), items: [] };
const oldNews = await readJSON('news.json', { items: [] });
for (const [cat, src, url] of FEEDS) {
  if (url.includes('news.google.com')) await new Promise(r => setTimeout(r, 2500)); // giãn nhịp để không bị chặn 429
  const got = await tryRun('Tin: ' + src, async () => {
    const x = await text(url);
    const out = [];
    for (const m of x.matchAll(/<item\b[\s\S]*?<\/item>/g)) {
      const it = m[0], g = t => unx((it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1]);
      const title = g('title'), link = g('link'), date = g('pubDate');
      if (!title || !/^https?:\/\//.test(link)) continue;
      const gsrc = g('source'); const tt = gsrc && title.endsWith(' - ' + gsrc) ? title.slice(0, -gsrc.length - 3) : title;
      out.push({ cat, src, bao: gsrc || undefined, title: tt.slice(0, 200), link, t: date ? new Date(date).toISOString() : null, traffic: g('ht:approx_traffic') || undefined });
      if (out.length >= 25) break;
    }
    if (!out.length) throw new Error('rỗng');
    return out;
  });
  news.items.push(...(got || oldNews.items.filter(i => i.src === src)));
}
news.status = Object.fromEntries(Object.entries(status).filter(([k]) => k.startsWith('Tin: ')));
await writeJSON('news.json', news);
