// Danh sách tin cho trang "Đọc báo" (docbao/): chỉ tiêu đề, tóm tắt ngắn, ảnh đại diện, link — lấy từ RSS công khai.
// Nội dung đầy đủ KHÔNG lưu ở đây: trang đọc lấy khi anh bấm đọc, qua hàm "reader" (chỉ cho tài khoản được phép).
import fs from 'node:fs/promises';

const FILE = new URL('../data/docbao.json', import.meta.url);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
const KEEP_HOURS = 72, PER_FEED = 25;
// [chuyên mục, báo, url]
const FEEDS = [
  ['moi', 'VnExpress', 'https://vnexpress.net/rss/tin-moi-nhat.rss'],
  ['thoisu', 'VnExpress', 'https://vnexpress.net/rss/thoi-su.rss'],
  ['kinhte', 'VnExpress', 'https://vnexpress.net/rss/kinh-doanh.rss'],
  ['thegioi', 'VnExpress', 'https://vnexpress.net/rss/the-gioi.rss'],
  ['phapluat', 'VnExpress', 'https://vnexpress.net/rss/phap-luat.rss'],
  ['congnghe', 'VnExpress', 'https://vnexpress.net/rss/so-hoa.rss'],
  ['oto', 'VnExpress', 'https://vnexpress.net/rss/oto-xe-may.rss'],
  ['suckhoe', 'VnExpress', 'https://vnexpress.net/rss/suc-khoe.rss'],
  ['thethao', 'VnExpress', 'https://vnexpress.net/rss/the-thao.rss'],
  ['moi', 'Đọc Nhanh', 'https://docnhanh.vn/rss/trang-chu.rss'],
  ['moi', 'Tuổi Trẻ', 'https://tuoitre.vn/rss/tin-moi-nhat.rss'],
  ['kinhte', 'Tuổi Trẻ', 'https://tuoitre.vn/rss/kinh-doanh.rss'],
  ['thegioi', 'Tuổi Trẻ', 'https://tuoitre.vn/rss/the-gioi.rss'],
  ['moi', 'Thanh Niên', 'https://thanhnien.vn/rss/home.rss'],
  ['kinhte', 'Thanh Niên', 'https://thanhnien.vn/rss/kinh-te.rss'],
  ['moi', 'Dân trí', 'https://dantri.com.vn/rss/home.rss'],
  ['moi', 'VietNamNet', 'https://vietnamnet.vn/rss/tin-moi-nhat.rss'],
  ['kinhte', 'VietNamNet', 'https://vietnamnet.vn/rss/kinh-doanh.rss'],
];
// Gán chuyên mục theo đường dẫn bài khi nguồn là "mới nhất"
const BY_PATH = [['thoisu', /thoi-su|xa-hoi|chinh-tri/], ['kinhte', /kinh-doanh|kinh-te|tai-chinh|bat-dong-san|chung-khoan/], ['thegioi', /the-gioi/], ['phapluat', /phap-luat/], ['congnghe', /so-hoa|cong-nghe|nhip-song-so|suc-manh-so/], ['oto', /oto|xe-may|xe\//], ['suckhoe', /suc-khoe/], ['thethao', /the-thao/], ['giaitri', /giai-tri|van-hoa|sao/]];

async function text(url) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
  try { const r = await fetch(url, { signal: ctl.signal, headers: { 'user-agent': UA, accept: '*/*' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); }
  finally { clearTimeout(t); }
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const dec = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (m, k) => k[0] === '#' ? String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : +k.slice(1)) : ENT[k] ?? m);
const strip = s => dec(dec(s)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function parse(xml) {
  const out = [];
  for (const m of xml.matchAll(/<item\b[\s\S]*?<\/item>/g)) {
    const it = m[0], raw = tag => (it.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`)) || [])[1] || '';
    const title = strip(raw('title')), link = strip(raw('link')), desc = dec(raw('description'));
    if (!title || !/^https?:\/\//.test(link)) continue;
    const img = (it.match(/<enclosure[^>]+url="([^"]+)"/) || desc.match(/<img[^>]+src="([^"]+)"/) || it.match(/<media:(?:content|thumbnail)[^>]+url="([^"]+)"/) || [])[1];
    const t = new Date(strip(raw('pubDate')));
    out.push({ title: title.slice(0, 220), link, sapo: strip(desc).slice(0, 300) || undefined, img: img && /^https:\/\//.test(img) ? img : undefined, t: isNaN(t) ? null : t.toISOString() });
    if (out.length >= PER_FEED) break;
  }
  return out;
}

const old = await (async () => { try { return JSON.parse(await fs.readFile(FILE, 'utf8')); } catch { return { items: [] }; } })();
const status = {}, fresh = [];
for (const [cm, bao, url] of FEEDS) {
  try {
    const got = parse(await text(url)); if (!got.length) throw new Error('rỗng');
    for (const i of got) { const p = new URL(i.link).pathname; fresh.push({ ...i, bao, cm: cm === 'moi' ? (BY_PATH.find(([, re]) => re.test(p))?.[0] || 'thoisu') : cm }); }
    status[bao + ' · ' + cm] = 'ok · ' + got.length;
  } catch (e) { status[bao + ' · ' + cm] = 'lỗi: ' + (e.message || e); }
}
const cut = Date.now() - KEEP_HOURS * 3600e3, seen = new Set(), items = [];
for (const i of [...fresh, ...(old.items || [])]) {
  const tt = i.t ? Date.parse(i.t) : Date.now();
  if (tt < cut || seen.has(i.link)) continue;
  seen.add(i.link); items.push(i);
}
items.sort((a, b) => String(b.t).localeCompare(String(a.t)));
await fs.mkdir(new URL('.', FILE), { recursive: true });
await fs.writeFile(FILE, JSON.stringify({ updated: new Date().toISOString(), status, items: items.slice(0, 1200) }, null, 1));
console.log(status, items.length);
