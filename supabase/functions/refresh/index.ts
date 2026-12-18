// Nút "Cập nhật" trong app: yêu cầu GitHub chạy ngay bộ lấy dữ liệu (giá, tin…).
// Cần secret GH_TOKEN: token GitHub chỉ có quyền Actions (đọc/ghi) trên repo tt-dautu. Chưa đặt thì báo để app chỉ tải lại.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
function claims(req: Request) { try { const t = (req.headers.get('authorization') || '').split(' ')[1]; return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { return {}; } }
const REPO = Deno.env.get('GH_REPO') || 'taichinhdautu-vn/taichinhdautu-vn.github.io', WF = 'update-data.yml';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const c = claims(req);
  const allow = (Deno.env.get('ALLOWED_EMAILS') || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  if (c.role !== 'authenticated' || (allow.length && !allow.includes(String(c.email || '').toLowerCase()))) return json({ error: 'Chưa đăng nhập' }, 403);
  const tok = Deno.env.get('GH_TOKEN');
  if (!tok) return json({ ok: false, reason: 'no_token' });
  const gh = (path: string, init: RequestInit = {}) => fetch(`https://api.github.com/repos/${REPO}${path}`, { ...init, headers: { authorization: `Bearer ${tok}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'tt-dautu-refresh', ...(init.headers || {}) } });
  // Đang chạy hoặc vừa chạy trong 5 phút thì không chạy thêm
  const r = await gh(`/actions/workflows/${WF}/runs?per_page=1`);
  if (r.ok) {
    const run = (await r.json()).workflow_runs?.[0];
    if (run && (run.status !== 'completed' || Date.now() - Date.parse(run.created_at) < 5 * 60e3)) return json({ ok: true, running: true, since: run.created_at, status: run.status });
  }
  const d = await gh(`/actions/workflows/${WF}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main' }) });
  if (d.status !== 204) return json({ ok: false, reason: 'github_' + d.status, detail: (await d.text()).slice(0, 200) }, 502);
  return json({ ok: true, started: new Date().toISOString() });
});
