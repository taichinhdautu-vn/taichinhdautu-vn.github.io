// Chế độ đọc riêng: lấy bài báo khi bấm đọc, bóc phần nội dung chính, bỏ quảng cáo.
// Không lưu bài. Chỉ trả cho người đã đăng nhập (và nằm trong secret ALLOWED_EMAILS nếu có đặt). Chỉ nhận link các báo trong danh sách.
import { DOMParser, Element } from 'https://deno.land/x/deno_dom@v0.1.45/deno-dom-wasm.ts';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
function claims(req: Request) { try { const t = (req.headers.get('authorization') || '').split(' ')[1]; return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { return {}; } }

const HOSTS = ['vnexpress.net', 'docnhanh.vn', 'tuoitre.vn', 'thanhnien.vn', 'dantri.com.vn', 'vietnamnet.vn'];
const RULES: Record<string, { t: string; s: string; b: string }> = {
  'vnexpress.net': { t: 'h1.title-detail', s: 'p.description', b: 'article.fck_detail' },
  'tuoitre.vn': { t: 'h1.detail-title', s: 'h2.detail-sapo', b: '[data-role="content"], .detail-content' },
  'thanhnien.vn': { t: 'h1.detail-title', s: 'h2.detail-sapo', b: '[data-role="content"], .detail-cmain' },
  'dantri.com.vn': { t: 'h1.title-page, h1.e-magazine__title', s: 'h2.singular-sapo, .singular-sapo', b: '.singular-content, .e-magazine__body' },
  'vietnamnet.vn': { t: 'h1.content-detail-title', s: 'h2.content-detail-sapo', b: '.maincontent, #maincontent' },
  'docnhanh.vn': { t: 'h1', s: '.sapo, .description, .detail-sapo', b: '.detail-content, .content-detail, .article-content, article' },
};
const JUNK = 'script,style,noscript,iframe,form,button,ins,.ads,.ad,[class*="banner"],[class*="adv"],[class*="related"],[class*="relate"],[class*="tinlienquan"],[class*="box-tin"],[class*="social"],[class*="share"],[class*="comment"],[type="RelatedNews"],[type="RelatedNewsBox"],[data-type="RelatedNews"]';

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
function pickImg(el: Element) {
  const s = el.getAttribute('data-src') || el.getAttribute('data-original') || el.getAttribute('src') || '';
  return /^https:\/\//.test(s) ? s : null;
}
function blocks(root: Element) {
  root.querySelectorAll(JUNK).forEach(n => (n as Element).remove());
  const out: any[] = []; let chars = 0;
  const walk = (el: Element) => {
    for (const c of Array.from(el.children) as Element[]) {
      const tag = c.tagName;
      if (tag === 'FIGURE' || (tag === 'DIV' && /VCSortableInPreviewMode|tplCaption|PhotoCMS/i.test(c.getAttribute('class') || '') && c.querySelector('img'))) {
        const im = c.querySelector('img') as Element | null, src = im && pickImg(im);
        const cap = clean((c.querySelector('figcaption, .PhotoCMS_Caption, .caption, p') as Element | null)?.textContent || '');
        if (src) out.push({ k: 'img', src, cap: cap.slice(0, 300) || undefined });
        continue;
      }
      if (tag === 'IMG') { const src = pickImg(c); if (src) out.push({ k: 'img', src }); continue; }
      if (/^H[2-4]$/.test(tag)) { const t = clean(c.textContent); if (t) out.push({ k: 'h', t }); continue; }
      if (tag === 'P' || tag === 'BLOCKQUOTE' || tag === 'LI') {
        const im = c.querySelector('img') as Element | null; if (im && !clean(c.textContent)) { const src = pickImg(im); if (src) out.push({ k: 'img', src }); continue; }
        const t = clean(c.textContent); if (t) { out.push({ k: tag === 'BLOCKQUOTE' ? 'q' : tag === 'LI' ? 'li' : 'p', t }); chars += t.length; }
        continue;
      }
      if (tag === 'TABLE') { const rows = (Array.from(c.querySelectorAll('tr')) as Element[]).map(r => (Array.from(r.querySelectorAll('td,th')) as Element[]).map(x => clean(x.textContent))); if (rows.length) out.push({ k: 'table', rows: rows.slice(0, 60) }); continue; }
      walk(c);
      if (chars > 60000) return;
    }
  };
  walk(root);
  return out;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const c = claims(req);
  const allow = (Deno.env.get('ALLOWED_EMAILS') || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  if (c.role !== 'authenticated' || (allow.length && !allow.includes(String(c.email || '').toLowerCase()))) return json({ error: 'Tài khoản này chưa được dùng chế độ đọc.' }, 403);
  let url: URL; try { url = new URL((await req.json()).url); } catch { return json({ error: 'Link không hợp lệ' }, 400); }
  const host = url.hostname.replace(/^www\./, '').replace(/^[a-z0-9-]+\.(?=(vnexpress\.net|dantri\.com\.vn|vietnamnet\.vn)$)/, '');
  if (url.protocol !== 'https:' || !HOSTS.includes(host)) return json({ error: 'Chỉ đọc được bài của các báo trong danh sách.' }, 400);
  let html: string;
  try {
    const r = await fetch(url.href, { headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', 'accept-language': 'vi' }, redirect: 'follow' });
    if (!r.ok) return json({ error: 'Báo trả lỗi ' + r.status }, 502);
    const fin = new URL(r.url).hostname.replace(/^www\./, '');
    if (!HOSTS.some(h => fin === h || fin.endsWith('.' + h))) return json({ error: 'Bài chuyển sang trang khác' }, 400);
    html = await r.text();
  } catch (e) { return json({ error: 'Không tải được bài: ' + (e as Error).message }, 502); }
  const doc = new DOMParser().parseFromString(html, 'text/html'); if (!doc) return json({ error: 'Không đọc được trang' }, 502);
  const meta = (p: string) => (doc.querySelector(`meta[property="${p}"], meta[name="${p}"]`) as Element | null)?.getAttribute('content') || '';
  const R = RULES[host] || RULES['docnhanh.vn'];
  const title = clean((doc.querySelector(R.t) as Element | null)?.textContent || meta('og:title'));
  const sapo = clean((doc.querySelector(R.s) as Element | null)?.textContent || meta('og:description'));
  let body = doc.querySelector(R.b) as Element | null;
  if (!body) { // dự phòng: khối có nhiều chữ trong thẻ <p> nhất
    let best: Element | null = null, max = 0;
    for (const el of Array.from(doc.querySelectorAll('article, main, div')) as Element[]) { const n = (Array.from(el.children) as Element[]).filter(x => x.tagName === 'P').reduce((s, p) => s + p.textContent.length, 0); if (n > max) { max = n; best = el; } }
    body = best;
  }
  const b = body ? blocks(body).filter((x, i, a) => !(x.k === 'p' && x.t === sapo) && !(x.k === 'img' && a.findIndex(y => y.src === x.src) !== i)) : [];
  if (!b.some(x => x.k === 'p')) return json({ error: 'Không bóc được nội dung bài này (có thể là bài video/ảnh).', title, sapo }, 422);
  const author = clean((doc.querySelector('p.author_mail, .author, .author-info .name, .dt-news__author') as Element | null)?.textContent || '').slice(0, 80);
  return json({ title, sapo, author: author || undefined, time: meta('article:published_time') || undefined, image: meta('og:image') || undefined, blocks: b, src: url.href });
});
