// Theo dõi tin rao nhà đất tự động (nguồn: API công khai của Chợ Tốt Nhà – nhatot.com).
// Gọi bằng tài khoản đã đăng nhập: quét theo tiêu chí của chính người đó.
// Gọi từ lịch tự động (pg_cron, 2 giờ một lần) kèm header x-cron-key = khóa trong bảng riêng private_cfg: quét cho mọi người có tiêu chí.
// Lưu vào bảng dt_listing: tin mới (first_seen) và tin hạ giá (gia_truoc, ha_gia_luc). Không lưu nội dung bài, chỉ tóm tắt.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-key', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const REGION = 4019; // Hải Phòng
const norm = (s: string) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();

type Ad = { ext_id: string; title: string; gia: number | null; dt: number | null; khu: string; phuong: string; duong: string; loai: string; lat: number | null; lng: number | null; img: string | null; url: string; dang: string | null; ban: boolean };
const toAd = (a: any): Ad => ({
  ext_id: String(a.list_id || a.ad_id), title: String(a.subject || '').slice(0, 200), gia: a.price ? Number(a.price) : null, dt: a.size ? Number(a.size) : null,
  khu: a.area_name || '', phuong: a.ward_name_v3 || a.ward_name || '', duong: a.street_name || '', loai: a.category_name || '',
  lat: a.latitude ?? null, lng: a.longitude ?? null, img: a.image || a.thumbnail_image || null,
  url: `https://www.nhatot.com/${a.list_id}.htm`, dang: a.list_time ? new Date(Number(a.list_time)).toISOString() : null, ban: a.type ? a.type === 's' : true,
});
// Lấy tin theo từng tiêu chí: lọc sẵn loại, khoảng giá, diện tích ngay trên API rồi mới lọc khu vực theo chữ
async function fetchFor(w: any, pages = 4): Promise<Ad[]> {
  const cg = ({ dat: 1040, nha: 1020, canho: 1010 } as Record<string, number>)[w.loai] || 1000;
  const q = new URLSearchParams({ region_v2: String(REGION), cg: String(cg), limit: '50' });
  if (w.gia_min || w.gia_max) q.set('price', `${w.gia_min ? Math.round(w.gia_min * 1e9) : 0}-${w.gia_max ? Math.round(w.gia_max * 1e9) : ''}`);
  if (w.dt_min || w.dt_max) q.set('size', `${w.dt_min || 0}-${w.dt_max || ''}`);
  const out: Ad[] = [];
  for (let p = 0; p < pages; p++) {
    q.set('o', String(p * 50));
    const r = await fetch('https://gateway.chotot.com/v1/public/ad-listing?' + q, { headers: { 'user-agent': 'Mozilla/5.0 (tt-dautu theo doi tin)' } });
    if (!r.ok) break;
    const ads = (await r.json()).ads || []; if (!ads.length) break;
    out.push(...ads.map(toAd));
    if (ads.length < 50) break;
  }
  return out;
}
function matches(a: Ad, w: any) {
  if (!a.ban) return false; // bỏ tin cho thuê
  const hay = norm(`${a.title} ${a.khu} ${a.phuong} ${a.duong}`);
  const khu = String(w.khu || '').split(',').map(norm).filter(Boolean);
  if (khu.length && !khu.some(k => hay.includes(k))) return false;
  const kw = String(w.tu_khoa || '').split(',').map(norm).filter(Boolean);
  if (kw.length && !kw.some(k => hay.includes(k))) return false;
  const gt = a.gia != null ? a.gia / 1e9 : null;
  if (w.gia_min && (gt == null || gt < +w.gia_min)) return false;
  if (w.gia_max && (gt == null || gt > +w.gia_max)) return false;
  if (w.dt_min && (a.dt == null || a.dt < +w.dt_min)) return false;
  if (w.dt_max && (a.dt == null || a.dt > +w.dt_max)) return false;
  if (w.loai && w.loai !== 'all') {
    const l = norm(a.loai);
    if (w.loai === 'dat' && !l.includes('dat')) return false;
    if (w.loai === 'nha' && !(l.includes('nha') && !l.includes('can ho'))) return false;
    if (w.loai === 'canho' && !l.includes('can ho')) return false;
  }
  return true;
}
async function scanUser(uid: string) {
  const { data: ws } = await admin.from('dt_fin').select('id,data').eq('user_id', uid).eq('kind', 'theodoi');
  const watches = (ws || []).filter(w => w.data?.on !== false);
  if (!watches.length) return { tieu_chi: 0, moi: 0, ha_gia: 0 };
  const hits = new Map<string, { a: Ad; wid: string }>(); let scanned = 0;
  for (const w of watches) { const ads = await fetchFor(w.data); scanned += ads.length; for (const a of ads) if (matches(a, w.data) && !hits.has(a.ext_id)) hits.set(a.ext_id, { a, wid: w.id }); }
  if (!hits.size) return { tieu_chi: watches.length, quet: scanned, moi: 0, ha_gia: 0 };
  const ids = [...hits.keys()];
  const { data: old } = await admin.from('dt_listing').select('ext_id,gia').eq('user_id', uid).eq('src', 'nhatot').in('ext_id', ids);
  const oldMap = new Map((old || []).map(o => [o.ext_id, o.gia]));
  const now = new Date().toISOString(); let moi = 0, ha = 0;
  for (const [id, { a, wid }] of hits) {
    const { ext_id, ...d } = a;
    if (!oldMap.has(id)) { moi++; await admin.from('dt_listing').insert({ user_id: uid, src: 'nhatot', ext_id, watch_id: wid, data: d, gia: a.gia, first_seen: now, last_seen: now }); }
    else {
      const prev = oldMap.get(id) as number | null, patch: any = { data: d, gia: a.gia, last_seen: now, watch_id: wid };
      if (prev && a.gia && a.gia < prev) { patch.gia_truoc = prev; patch.ha_gia_luc = now; ha++; }
      await admin.from('dt_listing').update(patch).eq('user_id', uid).eq('src', 'nhatot').eq('ext_id', id);
    }
  }
  return { tieu_chi: watches.length, quet: scanned, khop: hits.size, moi, ha_gia: ha };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const cronKey = Deno.env.get('CRON_KEY') || (await admin.from('private_cfg').select('v').eq('k', 'cron_key').maybeSingle()).data?.v;
  let users: string[] = [];
  if (cronKey && req.headers.get('x-cron-key') === cronKey) {
    const { data } = await admin.from('dt_fin').select('user_id').eq('kind', 'theodoi');
    users = [...new Set((data || []).map(r => r.user_id))];
  } else {
    const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: u } = await admin.auth.getUser(tok);
    if (!u?.user) return json({ error: 'Chưa đăng nhập' }, 403);
    users = [u.user.id];
  }
  if (!users.length) return json({ ok: true, users: 0 });
  const res: Record<string, unknown> = {};
  try { for (const u of users) res[u] = await scanUser(u); } catch (e) { return json({ error: 'Không lấy được tin: ' + (e as Error).message }, 502); }
  return json({ ok: true, ket_qua: users.length === 1 ? res[users[0]] : Object.keys(res).length });
});
