// Agent tư vấn cho app Trợ lý đầu tư. Gọi Gemini (khóa nằm trong secret GEMINI_API_KEY).
// Tìm Google chỉ bật khi secret GEMINI_SEARCH=1 (gói miễn phí thường không có hạn mức cho tính năng này).
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

function claims(req: Request) {
  try { const t = (req.headers.get('authorization') || '').split(' ')[1]; return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { return {}; }
}

const RULES = `Bạn là nhóm agent phân tích đầu tư tại Việt Nam (vàng, bạc, chứng khoán, tiền ảo). Viết tiếng Việt, ngắn gọn, có số liệu.
- Chỉ dùng số liệu được cung cấp (và tin tìm được nếu có công cụ tìm kiếm); không bịa số liệu hay tin tức. Kiến thức chung thì ghi rõ là có thể đã cũ.
- Không ra lệnh mua/bán, không cam kết lợi nhuận. Đưa kịch bản tăng/giảm, mức giá cần theo dõi, điều kiện làm kịch bản sai.
- Đánh giá giá hiện tại đang ở vùng thấp/giữa/cao so với lịch sử.
- Nhắc người dùng tự quyết định; đây không phải tư vấn đầu tư cá nhân.`;

async function gemini(key: string, payload: any) {
  const models = (Deno.env.get('GEMINI_MODEL') || 'gemini-3.5-flash,gemini-3.5-flash-lite,gemini-flash-latest').split(',').map(s => s.trim()).filter(Boolean);
  const passes = Deno.env.get('GEMINI_SEARCH') === '1' ? [true, false] : [false];
  const errs: string[] = [];
  for (const search of passes) {
    for (const m of models) {
      const base = search ? { ...payload, tools: [{ google_search: {} }] } : payload;
      const call = (body: unknown) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body) });
      // Giảm thời gian "suy nghĩ" để trả lời nhanh; nếu mẫu không nhận tham số này thì gọi lại không có nó
      let r = await call({ ...base, generationConfig: { ...base.generationConfig, thinkingConfig: { thinkingLevel: 'low' } } });
      if (r.status === 400) r = await call(base);
      const j = await r.json().catch(() => ({}));
      if (r.ok) { console.log('ok', m, search); return { j, model: m, search }; }
      const msg = `${m}${search ? '+search' : ''}: ${r.status} ${String(j?.error?.message || '').slice(0, 300)}`;
      console.error(msg); errs.push(msg);
      if (r.status === 401 || r.status === 403) throw { status: r.status, msg };
    }
  }
  throw { status: 429, msg: errs.join(' | ') };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const c = claims(req);
  const allow = (Deno.env.get('ALLOWED_EMAILS') || 'xetaihaidang@gmail.com').toLowerCase().split(',').map(s => s.trim());
  if (c.role !== 'authenticated' || !allow.includes(String(c.email || '').toLowerCase())) return json({ error: 'Chưa đăng nhập hoặc tài khoản không được dùng agent.' }, 403);
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return json({ error: 'missing_key' }, 503);
  let body: any; try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }
  const sym = String(body.sym || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  const ctx = JSON.stringify(body.context || {}).slice(0, 9000);
  const report = String(body.report || '').slice(0, 3000);
  const history = (Array.isArray(body.history) ? body.history : []).slice(-8).map((m: any) => ({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: String(m.text || '').slice(0, 3000) }] }));
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  const tin = report ? 'Tin tức sáng nay (từ báo cáo đã kiểm chứng nguồn): ' + report : 'Chưa có tin tức mới được cung cấp: chỉ dựa trên số liệu, ghi rõ cần kiểm tra tin mới.';
  let task: string;
  if (body.mode === 'chat') task = `Câu hỏi thêm${sym ? ' về ' + sym : ''}: ${String(body.question || '').slice(0, 1500)}\nTrả lời bằng văn bản thường, dưới 250 từ.`;
  else if (body.mode === 'overview') task = `Hôm nay ${today}. Đây là bảng số liệu app tính cho các tài sản (vị trí giá trong giai đoạn 0-100%, xu hướng 1=lên/0=ngang/-1=xuống, RSI, % thay đổi, chênh SJC so với thế giới): ${ctx}
${tin}
Hãy chỉ ra những điều đáng quan tâm nhất lúc này trên toàn bộ các mảng: tài sản nào đang ở vùng giá đáng chú ý, tài sản nào có xu hướng đổi chiều, rủi ro chung, mối liên hệ giữa các mảng (ví dụ vàng và chứng khoán, tỷ giá). Sắp xếp theo mức độ quan trọng.
Trả về ĐÚNG MỘT khối JSON (không markdown):
{"tom_tat":"2-3 câu bức tranh chung","diem_nhan":[{"tieu_de":"ngắn","noi_dung":"2-3 câu có số liệu","muc":"cao|vua|thap","tai_san":"tên"}],"rui_ro_chung":"2-3 câu","can_theo_doi":["mốc/sự kiện cụ thể"]}
Tối đa 6 điểm nhấn.`;
  else task = `Hôm nay ${today}. Phân tích mã ${sym} trên sàn Việt Nam. Dữ liệu giá app đã tính: ${ctx}
${tin}
Trả về ĐÚNG MỘT khối JSON (không markdown):
{"ky_thuat":{"nhan_dinh":"2-4 câu","diem":-2..2},"co_ban":{"nhan_dinh":"2-4 câu về doanh nghiệp, ngành, định giá","diem":-2..2},"rui_ro":{"nhan_dinh":"2-4 câu","vung_ho_tro":number|null,"vung_khang_cu":number|null,"muc_canh_bao":number|null},"tong_hop":{"xu_huong":"Tích cực|Trung tính|Tiêu cực","vung_gia":"Thấp|Giữa|Cao so với lịch sử","kich_ban_tang":"...","kich_ban_giam":"...","theo_doi":["điều cần theo dõi"]}}
Giá tính bằng nghìn đồng (chỉ số tính bằng điểm).`;
  const payload = {
    systemInstruction: { parts: [{ text: RULES }] },
    contents: [...history, { role: 'user', parts: [{ text: (body.mode === 'chat' ? `Bối cảnh: ${ctx}\n` : '') + task }] }],
    generationConfig: { temperature: 0.4, maxOutputTokens: 8192, ...(body.mode === 'chat' ? {} : { responseMimeType: 'application/json' }) },
  };
  let out;
  try { out = await gemini(key, payload); } catch (e: any) { return json({ error: e?.msg || 'Lỗi gọi Gemini' }, e?.status === 429 ? 429 : 502); }
  const cand = out.j.candidates?.[0];
  const text = (cand?.content?.parts || []).filter((p: any) => !p.thought).map((p: any) => p.text || '').join('').trim();
  const sources = (cand?.groundingMetadata?.groundingChunks || []).map((g: any) => ({ title: g.web?.title, url: g.web?.uri })).filter((s: any) => s.url).slice(0, 8);
  let data: unknown = null;
  if (body.mode !== 'chat') {
    const t = text.replace(/```json|```/g, ''); const end = t.lastIndexOf('}');
    for (let i = t.indexOf('{'); i >= 0 && i < end; i = t.indexOf('{', i + 1)) { try { data = JSON.parse(t.slice(i, end + 1)); break; } catch { /* thử vị trí tiếp */ } }
  }
  return json({ text, data, sources, model: out.model, search: out.search });
});
