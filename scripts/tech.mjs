// Lấy tin công nghệ thông tin cho trang "Tin CNTT" (cntt/). Chạy trên GitHub Actions (Node 20+).
// Chỉ lấy tiêu đề, link, thời gian, tóm tắt ngắn từ RSS công khai. Nguồn nào lỗi thì giữ tin cũ của nguồn đó.
import fs from 'node:fs/promises';

const FILE = new URL('../data/tech.json', import.meta.url);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
const KEEP_DAYS = 10, PER_FEED = 30;
const gn = q => 'https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=vi&gl=VN&ceid=VN:vi';

// [vùng, tên nguồn, url]
const FEEDS = [
  ['vn', 'VnExpress Số hóa', 'https://vnexpress.net/rss/so-hoa.rss'],
  ['vn', 'Tuổi Trẻ Nhịp sống số', 'https://tuoitre.vn/rss/nhip-song-so.rss'],
  ['vn', 'Thanh Niên Công nghệ', 'https://thanhnien.vn/rss/cong-nghe.rss'],
  ['vn', 'VietNamNet Thông tin – Truyền thông', 'https://vietnamnet.vn/rss/thong-tin-truyen-thong.rss'],
  ['vn', 'Genk', 'https://genk.vn/rss/home.rss'],
  ['vn', 'Google Tin tức: trí tuệ nhân tạo', gn('trí tuệ nhân tạo AI Việt Nam')],
  ['vn', 'Google Tin tức: an ninh mạng', gn('an ninh mạng lừa đảo công nghệ')],
  ['vn', 'Google Tin tức: chuyển đổi số', gn('chuyển đổi số doanh nghiệp')],
  ['vn', 'Google Tin tức: bán dẫn', gn('chip bán dẫn Việt Nam')],
  ['tg', 'Hacker News', 'https://hnrss.org/frontpage?points=100'],
  ['tg', 'TechCrunch', 'https://techcrunch.com/feed/'],
  ['tg', 'The Verge', 'https://www.theverge.com/rss/index.xml'],
  ['tg', 'Ars Technica', 'https://feeds.arstechnica.com/arstechnica/index'],
  ['tg', 'BleepingComputer', 'https://www.bleepingcomputer.com/feed/'],
  ['tg', 'GitHub Blog', 'https://github.blog/feed/'],
];

// Chủ đề gán tự động theo từ khóa trong tiêu đề/tóm tắt
const TOPICS = [
  ['ai', /\b(ai|a\.i\.|gpt|chatgpt|openai|anthropic|claude|gemini|llm|copilot|deepseek|grok|agent|machine learning|deep learning)\b|trí tuệ nhân tạo|học máy|mô hình ngôn ngữ/i],
  ['baomat', /bảo mật|an ninh mạng|tin tặc|hacker|mã độc|lừa đảo|lộ dữ liệu|rò rỉ|ransomware|malware|phishing|vulnerab|exploit|breach|cyber|security|zero-day|cve-|patch/i],
  ['chip', /chip|bán dẫn|semiconductor|nvidia|tsmc|intel|amd|qualcomm|gpu|cpu|vi xử lý|processor|arm\b/i],
  ['dienthoai', /iphone|android|samsung|galaxy|pixel|xiaomi|oppo|điện thoại|smartphone|ipad|laptop|macbook|tablet|đồng hồ thông minh|smartwatch|tai nghe/i],
  ['phanmem', /lập trình|developer|phần mềm|software|github|open source|mã nguồn mở|linux|windows|macos|ios \d|javascript|python|rust|cloud|đám mây|aws|azure|database|api\b/i],
  ['kinhdoanh', /startup|khởi nghiệp|gọi vốn|funding|raises|ipo|thâu tóm|acquire|acquisition|doanh thu|revenue|layoff|sa thải|định giá|valuation|chuyển đổi số|thương mại điện tử|fintech/i],
  ['vienthong', /5g|6g|viễn thông|internet|cáp quang|vệ tinh|starlink|wifi|nhà mạng|viettel|vnpt|mobifone|băng thông/i],
];

async function text(url) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
  try { const r = await fetch(url, { signal: ctl.signal, headers: { 'user-agent': UA, accept: '*/*' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.text(); }
  finally { clearTimeout(t); }
}
const ENT = {"AElig": 198, "Aacute": 193, "Acirc": 194, "Agrave": 192, "Aring": 197, "Atilde": 195, "Auml": 196, "Ccedil": 199, "ETH": 208, "Eacute": 201, "Ecirc": 202, "Egrave": 200, "Euml": 203, "Iacute": 205, "Icirc": 206, "Igrave": 204, "Iuml": 207, "Ntilde": 209, "Oacute": 211, "Ocirc": 212, "Ograve": 210, "Oslash": 216, "Otilde": 213, "Ouml": 214, "THORN": 222, "Uacute": 218, "Ucirc": 219, "Ugrave": 217, "Uuml": 220, "Yacute": 221, "aacute": 225, "acirc": 226, "acute": 180, "aelig": 230, "agrave": 224, "aring": 229, "atilde": 227, "auml": 228, "brvbar": 166, "ccedil": 231, "cedil": 184, "cent": 162, "copy": 169, "curren": 164, "deg": 176, "divide": 247, "eacute": 233, "ecirc": 234, "egrave": 232, "eth": 240, "euml": 235, "frac12": 189, "frac14": 188, "frac34": 190, "iacute": 237, "icirc": 238, "iexcl": 161, "igrave": 236, "iquest": 191, "iuml": 239, "laquo": 171, "macr": 175, "micro": 181, "middot": 183, "nbsp": 160, "not": 172, "ntilde": 241, "oacute": 243, "ocirc": 244, "ograve": 242, "ordf": 170, "ordm": 186, "oslash": 248, "otilde": 245, "ouml": 246, "para": 182, "plusmn": 177, "pound": 163, "raquo": 187, "reg": 174, "sect": 167, "shy": 173, "sup1": 185, "sup2": 178, "sup3": 179, "szlig": 223, "thorn": 254, "times": 215, "uacute": 250, "ucirc": 251, "ugrave": 249, "uml": 168, "uuml": 252, "yacute": 253, "yen": 165, "yuml": 255};
const unx = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;|&#8217;/g, "'").replace(/&#8220;|&#8221;/g, '"').replace(/&#8211;|&#8212;/g, '–').replace(/&nbsp;|&#160;/g, ' ').replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&([a-zA-Z]+);/g, (m, k) => ENT[k] ? String.fromCodePoint(ENT[k]) : m).replace(/\s+/g, ' ').trim();

function parse(xml) {
  const out = [];
  const isAtom = !/<item\b/.test(xml) && /<entry\b/.test(xml);
  const re = isAtom ? /<entry\b[\s\S]*?<\/entry>/g : /<item\b[\s\S]*?<\/item>/g;
  for (const m of xml.matchAll(re)) {
    const it = m[0], g = tag => unx((it.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`)) || [])[1]);
    let link = g('link');
    if (isAtom || !link) link = (it.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/) || it.match(/<link[^>]*href="([^"]+)"/) || [])[1] || link;
    const title = g('title'), date = g('pubDate') || g('published') || g('updated') || g('dc:date');
    if (!title || !/^https?:\/\//.test(link)) continue;
    const bao = g('source');
    const t = bao && title.endsWith(' - ' + bao) ? title.slice(0, -bao.length - 3) : title;
    const desc = (g('description') || g('summary') || g('content')).replace(/^(?:Article URL|Comments URL|Points|# Comments):.*$/gm, '');
    const ts = date ? new Date(date) : null;
    out.push({ title: t.slice(0, 220), link: link.replace(/&amp;/g, '&'), t: ts && !isNaN(ts) ? ts.toISOString() : null, bao: bao || undefined, mo: desc && desc !== t && !desc.startsWith(t) ? desc.slice(0, 260) : undefined });
    if (out.length >= PER_FEED) break;
  }
  return out;
}

const old = await (async () => { try { return JSON.parse(await fs.readFile(FILE, 'utf8')); } catch { return { items: [] }; } })();
const status = {}, fresh = [];
for (const [vung, src, url] of FEEDS) {
  if (url.includes('news.google.com')) await new Promise(r => setTimeout(r, 2500));
  try {
    const got = parse(await text(url));
    if (!got.length) throw new Error('rỗng');
    fresh.push(...got.map(i => ({ ...i, vung, src })));
    status[src] = 'ok · ' + got.length;
  } catch (e) { status[src] = 'lỗi: ' + (e.message || e); console.error(src, e.message || e); }
}

// Gộp tin mới với tin cũ (giữ KEEP_DAYS ngày), bỏ trùng theo link và theo tiêu đề
const cut = Date.now() - KEEP_DAYS * 864e5, seen = new Set(), items = [];
const key = i => i.title.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 90);
for (const i of [...fresh, ...(old.items || [])]) {
  const tt = i.t ? Date.parse(i.t) : Date.now();
  if (tt < cut || tt > Date.now() + 864e5) continue;
  if (seen.has(i.link) || seen.has(key(i))) continue;
  seen.add(i.link); seen.add(key(i));
  i.title = unx(i.title); if (i.mo) { i.mo = unx(i.mo); if (i.mo.startsWith(i.title)) delete i.mo; }
  const s = i.title + ' ' + (i.mo || '');
  i.chude = TOPICS.filter(([, re]) => re.test(s)).map(([k]) => k);
  i.first = i.first || new Date().toISOString();
  items.push(i);
}
items.sort((a, b) => String(b.t || b.first).localeCompare(String(a.t || a.first)));
await fs.mkdir(new URL('.', FILE), { recursive: true });
await fs.writeFile(FILE, JSON.stringify({ updated: new Date().toISOString(), status, items: items.slice(0, 900) }, null, 1));
console.log(JSON.stringify(status, null, 1), items.length, 'tin');
