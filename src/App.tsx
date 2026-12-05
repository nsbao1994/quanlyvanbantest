import { useEffect, useRef, useState } from 'react';
import { signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { auth, googleProvider, firebaseReady } from './firebase';
import { FIELDS, LEVELS, COMMON, Task } from './data';
import { Copy, Download, ExternalLink, LogIn, Menu, Mic, Paperclip, Plus, Send, Sparkles, Trash2, Volume2, X } from 'lucide-react';
import { buildDocx, buildPlainDocx, Spec } from './vanban';

googleProvider.setCustomParameters({ prompt: 'select_account' });

// Chỉ cho phép email có đuôi này (ví dụ ['gov.vn']). Để trống = mọi tài khoản Google.
const ALLOWED_DOMAINS: string[] = [];
// Model chính và model dự phòng (tránh trùng tên để khi model đầu ngừng hỗ trợ vẫn có phương án dự phòng).
const MODELS = ['gemini-3.8-flash', 'gemini-3.8-flash-lite'];
const KEY_URL = 'https://aistudio.google.com/app/apikey';
const MAX_FILES = 10;
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const isOverloaded = (status: number, errText: string) =>
  status === 503 ||
  status === 429 ||
  /high demand|overloaded|UNAVAILABLE|RESOURCE_EXHAUSTED|temporarily/i.test(errText);
const shouldAutoRetry = (errText: string) =>
  /high demand|overloaded|quota|429|503|UNAVAILABLE|RESOURCE_EXHAUSTED|temporarily|Failed to fetch|NetworkError/i.test(errText);
type Profile = { fieldId: string; custom: string; level: string; note: string; org: string; parent: string; place: string; abbr: string; signer: string };
type Att = { name: string; mime: string; data?: string; text?: string };
type Msg = { role: 'user' | 'model'; text: string; att?: Att[] };
type Chat = { id: string; title: string; profile: Profile; msgs: Msg[]; at: number };
type Notice = { type: 'ok' | 'err'; text: string };

const K = (uid: string, n: string) => `tls26:${uid}:${n}`;
const rd = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const wr = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* đầy bộ nhớ */ } };

const norm = (p: Partial<Profile> | null): Profile | null => p ? { fieldId: '', custom: '', level: '', note: '', org: '', parent: '', place: '', abbr: '', signer: '', ...p } : null;
const SR: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

const fieldOf = (p: Profile) => {
  const f = FIELDS.find(x => x.id === p.fieldId);
  return p.fieldId === 'khac' || !f ? { name: p.custom || 'Lĩnh vực khác', focus: p.custom, tasks: [] as Task[] } : f;
};

const sysPrompt = (p: Profile) => {
  const f = fieldOf(p);
  return `Bạn là Trợ lý cá nhân của bạn, trợ lý AI dành cho cán bộ, công chức, viên chức cơ quan nhà nước Việt Nam.
Hồ sơ người dùng: lĩnh vực "${f.name}"${f.focus ? ` (${f.focus})` : ''}; cấp/loại đơn vị: ${p.level}.${p.note ? ` Chức danh, nhiệm vụ: ${p.note}.` : ''}${p.org ? ` Cơ quan: ${p.org}${p.parent ? `, thuộc ${p.parent}` : ''}${p.place ? `, địa danh ${p.place}` : ''}${p.signer ? `, chức vụ người ký ${p.signer}` : ''}.` : ''}
Quy tắc:
1. Chỉ hỗ trợ công việc của cơ quan nhà nước thuộc lĩnh vực trên và công việc văn phòng chung (soạn văn bản, báo cáo, biên bản, kế hoạch, Excel, Word). Nếu yêu cầu nằm ngoài phạm vi (giải trí, việc cá nhân, nội dung không liên quan công vụ), từ chối ngắn gọn, lịch sự và gợi ý quay lại công việc.
2. Dùng tiếng Việt, văn phong hành chính chuẩn mực, điều chỉnh theo đúng cấp và lĩnh vực của người dùng. Khi soạn văn bản hành chính, chỉ viết trích yếu, "Kính gửi" (nếu là công văn), nội dung chính và đề xuất "Nơi nhận" ở cuối; không viết quốc hiệu, tiêu ngữ, số ký hiệu, ngày tháng, chữ ký vì hệ thống tự thêm theo Nghị định 30/2020/NĐ-CP. Văn bản của Đảng có thể thức riêng: nhắc người dùng đối chiếu quy định của Đảng.
3. Không bịa số liệu, số hiệu, ngày tháng, căn cứ pháp lý hay trích dẫn. Thiếu thông tin thì ghi [CẦN BỔ SUNG] hoặc hỏi lại. Khi nhắc văn bản pháp luật, nhắc người dùng kiểm tra hiệu lực.
4. Nếu người dùng đưa thông tin có dấu hiệu bí mật nhà nước hoặc dữ liệu cá nhân nhạy cảm, cảnh báo và đề nghị ẩn danh hóa.
5. Trả lời bằng văn bản thuần, không dùng ký hiệu markdown (không dùng ** hay #); dùng đánh số hoặc gạch đầu dòng đơn giản.
6. Nhớ nội dung đã trao đổi trong phiên để trả lời nhất quán.
7. Khi có tài liệu đính kèm, chỉ dựa vào nội dung tài liệu; nêu rõ phần không đọc được hoặc không có trong tài liệu, không suy đoán.`;
};

const toParts = (m: Msg) => [{ text: m.text }, ...(m.att || []).flatMap((a): any[] =>
  a.data ? [{ inline_data: { mime_type: a.mime, data: a.data } }]
  : a.text ? [{ text: `[Nội dung tệp ${a.name}]\n${a.text}` }]
  : [{ text: `[Tệp ${a.name} chỉ còn bản lưu lịch sử cũ và không còn dữ liệu gốc trong phiên này; nếu cần phân tích chi tiết lại từ đầu, hãy nhờ người dùng đính kèm lại tệp]` }])];

const readAtt = async (f: File): Promise<Att> => {
  const n = f.name, ext = (n.split('.').pop() || '').toLowerCase();
  if (f.size === 0) throw new Error(`${n}: tệp rỗng (0 byte). Kiểm tra lại tệp trước khi tải lên.`);
  if (f.size > 10 * 1024 * 1024) throw new Error(`${n}: tệp vượt quá giới hạn 10 MB.`);
  if (ext === 'txt' || ext === 'csv') {
    const raw = await f.text();
    const cut = raw.length > 60000 ? `\n[Đã rút gọn còn 60.000 ký tự đầu của tệp ${n}]` : '';
    return { name: n, mime: 'text/plain', text: raw.slice(0, 60000) + cut };
  }
  if (ext === 'docx') {
    try {
      const m: any = await import('mammoth');
      const r = await (m.default || m).extractRawText({ arrayBuffer: await f.arrayBuffer() });
      const raw = String(r.value || '');
      const cut = raw.length > 60000 ? `\n[Đã rút gọn còn 60.000 ký tự đầu của tệp ${n}]` : '';
      return { name: n, mime: f.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', text: raw.slice(0, 60000) + cut };
    } catch {
      throw new Error(`${n}: không đọc được tệp .docx (có thể tệp bị hỏng hoặc không phải định dạng .docx chuẩn). Hãy mở và lưu lại thành .docx mới hoặc chuyển sang .txt.`);
    }
  }
  const mime = ({ pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' } as Record<string, string>)[ext];
  if (!mime) throw new Error(`${n}: chưa hỗ trợ định dạng này. Vui lòng dùng PDF, ảnh (PNG/JPG/WEBP), Word (.docx), TXT hoặc CSV.`);
  const data = await new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1]);
    r.onerror = () => no(new Error(`${n}: không đọc được dữ liệu tệp trên thiết bị.`));
    r.readAsDataURL(f);
  });
  return { name: n, mime, data };
};

async function gemini(key: string, system: string, msgs: Msg[], json = false): Promise<string> {
  let h = msgs.slice(-20);
  while (h.length && h[0].role !== 'user') h = h.slice(1);
  let lastErr = 'Máy chủ AI đang bận, vui lòng thử lại.';

  for (const m of MODELS) {
    // Thử tối đa 2 lần cho mỗi model nếu gặp quá tải tạm thời
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: h.map(x => ({ role: x.role, parts: toParts(x) })),
          generationConfig: {
            temperature: json ? 0.1 : 0.4,
            ...(json ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      });
      const d = await r.json().catch(() => ({}));

      if (r.ok) {
        const t = d.candidates?.[0]?.content?.parts?.map((x: any) => x.text || '').join('') || '';
        if (t) return t;
        throw new Error(d.promptFeedback?.blockReason ? 'Nội dung bị bộ lọc an toàn của Google chặn.' : 'AI không trả về nội dung.');
      }

      const errText = d.error?.message || `Lỗi ${r.status}`;
      lastErr = errText;

      if (isOverloaded(r.status, errText)) {
        if (attempt === 0) {
          await sleep(1200);
          continue;
        }
        // Hết lượt thử lại cho model này -> chuyển sang model tiếp theo trong danh sách
        break;
      }

      if (r.status === 404) {
        // Model không tồn tại/đã đổi tên -> chuyển sang model tiếp theo
        break;
      }

      throw new Error(errText);
    }
  }

  throw new Error(lastErr);
}

const msg = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  if (/API key|API_KEY|PERMISSION|403/i.test(m)) return 'Khóa kết nối AI không hợp lệ hoặc chưa được cấp quyền. Hãy kiểm tra lại khóa.';
  if (/high demand|overloaded|quota|429|503|UNAVAILABLE|RESOURCE_EXHAUSTED|temporarily/i.test(m)) {
    return 'Mô hình AI đang có lượng truy cập cao tạm thời. Vui lòng đợi vài giây rồi bấm Thử lại.';
  }
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Không kết nối được tới máy chủ. Kiểm tra kết nối mạng rồi thử lại.';
  return m;
};

const saveBlob = (b: Blob, name: string, ext: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = (name || 'tai-lieu').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40) + '.' + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

const download = (text: string, name: string) => {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = `<html><head><meta charset="utf-8"></head><body style="font-family:'Times New Roman';font-size:14pt">${text.split('\n').map(l => `<p>${esc(l) || '&nbsp;'}</p>`).join('')}</body></html>`;
  saveBlob(new Blob(['\ufeff', html], { type: 'application/msword' }), name, 'doc');
};

const structure = async (key: string, text: string, att?: Att[]): Promise<Spec> => {
  const sys = 'Chuyển văn bản hành chính sau thành JSON, không thêm hay bớt nội dung. Trường: kind (cong_van|to_trinh|bao_cao|thong_bao|bien_ban|ke_hoach|khac); title (tên loại văn bản viết hoa như TỜ TRÌNH, BÁO CÁO, THÔNG BÁO, BIÊN BẢN, KẾ HOẠCH; công văn để chuỗi rỗng); subject (trích yếu: công văn bắt đầu bằng "V/v", loại khác là tên nội dung); body (mảng các đoạn văn, bỏ quốc hiệu, tên cơ quan, số ký hiệu, ngày tháng, nơi nhận, chữ ký nếu có); recipients (mảng nơi nhận dạng "- ...", rỗng nếu không có). Chỗ thiếu thông tin giữ nguyên [CẦN BỔ SUNG]. Chỉ trả về JSON.';
  const d = JSON.parse((await gemini(key, sys, [{ role: 'user', text, att: att?.length ? att : undefined }], true)).replace(/```json|```/g, '').trim());
  return { kind: d.kind || 'khac', title: d.title || '', subject: d.subject || '', body: Array.isArray(d.body) ? d.body : [text], recipients: Array.isArray(d.recipients) ? d.recipients : [] };
};

function Shell({ step, children }: { step: number; children: React.ReactNode }) {
  const s = ['Đăng nhập', 'Khóa AI', 'Lĩnh vực'];
  return <div className="center"><div className="card">
    <div className="brand"><span className="mark"><Sparkles size={20} /></span><b>Trợ lý số 2026</b></div>
    <ol className="steps">{s.map((x, i) => <li key={x} className={i + 1 === step ? 'on' : i + 1 < step ? 'done' : ''}>{x}</li>)}</ol>
    {children}
  </div></div>;
}

function Login({ err, onLogin }: { err: string; onLogin: () => void }) {
  return <Shell step={1}>
    <h1>Trợ lý AI cho cán bộ, công chức, viên chức</h1>
    <p className="muted">Đăng nhập bằng tài khoản Google, kết nối khóa AI của bạn và chọn lĩnh vực công tác. Giao diện hỗ trợ phóng to chữ (A+/A−), đọc to nội dung và xuất file Word.</p>
    {(err || !firebaseReady) && <div className="err">{err || 'Chưa cấu hình Firebase (xem src/firebase.ts).'}</div>}
    <button className="btn pri" onClick={onLogin}><LogIn size={16} /> Đăng nhập bằng Google</button>
  </Shell>;
}

function KeyStep({ onSave, onLogout }: { onSave: (k: string, r: boolean) => void; onLogout: () => void }) {
  const [k, setK] = useState(''), [rem, setRem] = useState(false), [ok, setOk] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const check = async () => {
    setBusy(true); setErr('');
    try { await gemini(k.trim(), 'Bạn là công cụ kiểm tra kết nối.', [{ role: 'user', text: 'Trả lời đúng một chữ: OK' }]); onSave(k.trim(), rem); }
    catch (e) { setErr(msg(e)); } finally { setBusy(false); }
  };
  return <Shell step={2}>
    <h1>Kết nối khóa API Gemini</h1>
    <p className="muted">Mỗi người tự tạo một khóa API miễn phí của riêng mình theo 3 bước đơn giản:</p>
    <ol className="how">
      <li>Mở <a href={KEY_URL} target="_blank" rel="noreferrer">Google AI Studio <ExternalLink size={12} /></a> và đăng nhập Google.</li>
      <li>Bấm “Create API key” (Tạo khóa API).</li>
      <li>Sao chép khóa, dán vào ô bên dưới rồi bấm Kiểm tra và tiếp tục.</li>
    </ol>
    <input className="inp" type="password" autoComplete="off" value={k} onChange={e => setK(e.target.value)} placeholder="Dán khóa API (bắt đầu bằng AIza...)" />
    <label className="chk"><input type="checkbox" checked={rem} onChange={e => setRem(e.target.checked)} /> Ghi nhớ khóa trên trình duyệt này (không chọn nếu dùng máy tính chung)</label>
    <label className="chk"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /> Tôi xác nhận không nhập bí mật nhà nước hay dữ liệu cá nhân nhạy cảm; nội dung và tệp đính kèm sẽ được gửi tới Google để xử lý.</label>
    {err && <div className="err">{err}</div>}
    <div className="row"><button className="btn pri" disabled={!k.trim() || !ok || busy} onClick={check}>{busy ? 'Đang kiểm tra kết nối...' : 'Kiểm tra và tiếp tục'}</button><button className="btn" onClick={onLogout}>Đăng xuất</button></div>
  </Shell>;
}

function ProfileStep({ initial, onSave }: { initial: Profile | null; onSave: (p: Profile) => void }) {
  const [p, setP] = useState<Profile>(norm(initial) ?? norm({})!);
  const valid = Boolean(p.fieldId && p.level && (p.fieldId !== 'khac' || p.custom.trim()));
  const skipOrg = () => {
    if (!valid) return;
    onSave({ ...p, org: '', parent: '', place: '', abbr: '', signer: '', custom: p.custom.trim(), note: p.note.trim() });
  };
  return <Shell step={3}>
    <h1>Bạn công tác trong lĩnh vực nào?</h1>
    <p className="muted">Trợ lý sẽ điều chỉnh văn phong và gợi ý nghiệp vụ phù hợp với lĩnh vực và cấp đơn vị của bạn.</p>
    <div className="fields">{FIELDS.map(f => <button key={f.id} className={`chip ${p.fieldId === f.id ? 'on' : ''}`} onClick={() => setP({ ...p, fieldId: f.id })}>{f.name}</button>)}</div>
    {p.fieldId === 'khac' && <input className="inp" value={p.custom} onChange={e => setP({ ...p, custom: e.target.value })} placeholder="Ghi rõ lĩnh vực công tác của bạn" />}
    <select className="inp" value={p.level} onChange={e => setP({ ...p, level: e.target.value })}><option value="">Chọn cấp / loại đơn vị</option>{LEVELS.map(l => <option key={l}>{l}</option>)}</select>
    <input className="inp" value={p.note} onChange={e => setP({ ...p, note: e.target.value })} placeholder="Chức danh, nhiệm vụ chính (không bắt buộc)" />
    <p className="muted">Thông tin cơ quan dưới đây (không bắt buộc) giúp điền sẵn phần đầu/chân khi xuất file Word chuẩn Nghị định 30:</p>
    {([['org', 'Tên cơ quan, đơn vị (VD: UBND xã Nghĩa Hành)'], ['parent', 'Cơ quan chủ quản (VD: UBND tỉnh Quảng Ngãi)'], ['place', 'Địa danh (VD: Nghĩa Hành)'], ['abbr', 'Viết tắt cơ quan cho số ký hiệu (VD: UBND)'], ['signer', 'Chức vụ người ký (VD: CHỦ TỊCH)']] as const).map(([k, ph]) =>
      <input key={k} className="inp" value={p[k]} onChange={e => setP({ ...p, [k]: e.target.value })} placeholder={ph} />)}
    {!valid && <p className="muted">{!p.fieldId ? 'Vui lòng chọn lĩnh vực công tác.' : !p.level ? 'Vui lòng chọn cấp / loại đơn vị để tiếp tục.' : 'Vui lòng ghi rõ lĩnh vực của bạn.'}</p>}
    <div className="row">
      <button className="btn pri" disabled={!valid} onClick={() => onSave({ ...p, custom: p.custom.trim(), note: p.note.trim() })}>Bắt đầu làm việc</button>
      <button className="btn" disabled={!valid} onClick={skipOrg}>Bỏ qua thông tin cơ quan, điền sau</button>
    </div>
  </Shell>;
}

function Workspace(props: { user: User; apiKey: string; profile: Profile; onKey: () => void; onProfile: () => void; onWipe: () => void; onLogout: () => void }) {
  const { user, apiKey, profile } = props;
  const initialChats = rd<Chat[]>(K(user.uid, 'chats'), []);
  const [chats, setChats] = useState<Chat[]>(initialChats);
  const [cur, setCur] = useState<string | null>(() => initialChats[0]?.id || null);
  const [input, setInput] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [menu, setMenu] = useState(false), [copied, setCopied] = useState(-1), [exp, setExp] = useState(-1), [mic, setMic] = useState(false), [files, setFiles] = useState<Att[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const chat = chats.find(c => c.id === cur);
  const p = chat?.profile || profile;
  const f = fieldOf(p);

  useEffect(() => {
    wr(K(user.uid, 'chats'), chats.map(c => ({
      ...c,
      msgs: c.msgs.map(m => m.att ? { ...m, att: m.att.map(a => ({ name: a.name, mime: a.mime, text: a.text })) } : m),
    })));
  }, [chats, user.uid]);

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [chat?.msgs.length, busy]);

  useEffect(() => {
    if (!notice || notice.type !== 'ok') return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const upsert = (c: Chat) => setChats(l => [c, ...l.filter(x => x.id !== c.id)].slice(0, 30));

  const run = async (c: Chat) => {
  setBusy(true);
  setErr('');
  const maxAutoTries = 4;

  for (let attempt = 1; attempt <= maxAutoTries; attempt++) {
    try {
      if (attempt > 1) {
        setErr(`Mô hình đang có lượng truy cập cao, đang tự động thử lại (lần ${attempt}/${maxAutoTries})...`);
      }
      const t = await gemini(apiKey, sysPrompt(c.profile), c.msgs);
      setErr('');
      upsert({ ...c, msgs: [...c.msgs, { role: 'model', text: t }], at: Date.now() });
      setBusy(false);
      return;
    } catch (e) {
      const rawMsg = e instanceof Error ? e.message : String(e);
      const friendly = msg(e);

      if (attempt < maxAutoTries && shouldAutoRetry(rawMsg)) {
        // Giãn cách tăng dần: 2s, 4s, 6s để máy chủ kịp hạ tải
        await sleep(attempt * 2000);
        continue;
      }

      setErr(friendly);
      setNotice({ type: 'err', text: friendly });
      setBusy(false);
      return;
    }
  }
};

  const send = () => {
    const text = input.trim() || (files.length ? 'Hãy tổng hợp các tài liệu đính kèm và nêu các điểm quan trọng.' : '');
    if (!text || busy) return;
    const att = files.length ? files : undefined;
    const next: Chat = {
      id: chat?.id || crypto.randomUUID(),
      title: chat?.title || text.slice(0, 48),
      profile: p,
      msgs: [...(chat?.msgs || []), { role: 'user', text, att }],
      at: Date.now(),
    };
    upsert(next); setCur(next.id); setInput(''); setFiles([]); setNotice(null); run(next);
  };

  const addFiles = async (list: FileList | null) => {
    if (!list || !list.length) return;
    setErr('');
    setNotice(null);
    const okList: Att[] = [];
    const failList: string[] = [];
    for (const fItem of Array.from(list)) {
      try { okList.push(await readAtt(fItem)); }
      catch (e) { failList.push(e instanceof Error ? e.message : String(e)); }
    }
    if (okList.length) {
      setFiles(v => {
        const merged = [...v, ...okList];
        const kept = merged.slice(0, MAX_FILES);
        const dropped = merged.length - kept.length;
        const notes: string[] = [`Đã tải lên ${okList.length} tệp (${kept.length}/${MAX_FILES}): ${okList.map(x => x.name).join(', ')}.`];
        if (dropped > 0) notes.push(`Đã bỏ qua ${dropped} tệp do vượt giới hạn tối đa ${MAX_FILES} tệp/lần.`);
        if (failList.length) notes.push(`Lỗi: ${failList.join(' | ')}`);
        setNotice({ type: failList.length || dropped > 0 ? 'err' : 'ok', text: notes.join(' ') });
        return kept;
      });
    } else if (failList.length) {
      const m = failList.join(' | ');
      setErr(m);
      setNotice({ type: 'err', text: m });
    }
  };

  const rec = useRef<any>(null);
  const toggleMic = () => {
    if (mic) { rec.current?.stop(); return; }
    const r = new SR(); r.lang = 'vi-VN'; r.interimResults = false;
    r.onresult = (e: any) => { const t = Array.from(e.results).map((x: any) => x[0].transcript).join(' '); setInput(v => (v ? v + ' ' : '') + t); };
    r.onend = () => setMic(false); r.onerror = () => setMic(false);
    rec.current = r; r.start(); setMic(true);
  };

  const speak = (t: string) => { speechSynthesis.cancel(); speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(t), { lang: 'vi-VN' })); };

  const exportPlainDoc = async (m: Msg, i: number) => {
    const name = (chat?.title || 'noi-dung') + '-noi-dung';
    setErr(''); setExp(i);
    try {
      saveBlob(await buildPlainDocx(m.text), name, 'docx');
      setNotice({ type: 'ok', text: 'Đã xuất file Word nội dung (.docx). Hãy kiểm tra kỹ số liệu và nội dung trước khi sử dụng.' });
    } catch (e) {
      const mText = 'Chưa tạo được file .docx (' + msg(e) + ').';
      setErr(mText); setNotice({ type: 'err', text: mText });
    } finally {
      setExp(-1);
    }
  };

  const exportDoc = async (m: Msg, i: number) => {
    const name = chat?.title || 'van-ban';
    setErr(''); setExp(i);
    try {
      saveBlob(await buildDocx(await structure(apiKey, m.text, m.att), p), name, 'docx');
      setNotice({ type: 'ok', text: 'Đã xuất file Word chuẩn Nghị định 30 (.docx). Vui lòng đối chiếu thể thức, số ký hiệu, ngày ban hành và thẩm quyền ký trước khi trình/ban hành.' });
    } catch (e) {
      const mText = 'Chưa tạo được file chuẩn (' + msg(e) + '). Đã tải bản chữ thường để bạn tiện lưu.';
      setErr(mText); setNotice({ type: 'err', text: mText }); download(m.text, name);
    } finally {
      setExp(-1);
    }
  };

  const tasks = [...f.tasks, ...COMMON];
  return <div className="app">
    <aside className={`side ${menu ? 'show' : ''}`}>
      <div className="brand"><span className="mark"><Sparkles size={18} /></span><b>Trợ lý số 2026</b><button className="ico close" onClick={() => setMenu(false)}><X size={18} /></button></div>
      <button className="btn pri full" onClick={() => { setCur(null); setErr(''); setNotice(null); setMenu(false); }}><Plus size={16} /> Cuộc trò chuyện mới</button>
      <div className="list">{chats.map(c => <div key={c.id} className={`item ${c.id === cur ? 'on' : ''}`}><button onClick={() => { setCur(c.id); setErr(''); setNotice(null); setMenu(false); }}>{c.title}</button><button className="ico" title="Xóa" onClick={() => { setChats(l => l.filter(x => x.id !== c.id)); if (cur === c.id) setCur(null); }}><Trash2 size={14} /></button></div>)}</div>
      <div className="foot">
        <div className="who"><b>{user.displayName || user.email}</b><span>{fieldOf(profile).name} · {profile.level}</span></div>
        <button onClick={props.onProfile}>Đổi lĩnh vực / thông tin cơ quan</button>
        <button onClick={props.onKey}>Đổi khóa AI</button>
        <button onClick={() => { if (confirm('Xóa toàn bộ lịch sử, hồ sơ và khóa AI lưu trên trình duyệt này?')) props.onWipe(); }}>Xóa dữ liệu trên trình duyệt</button>
        <button onClick={props.onLogout}>Đăng xuất</button>
      </div>
    </aside>
    {menu && <div className="scrim" onClick={() => setMenu(false)} />}
    <main className="main">
      <header className="head"><button className="ico mob" onClick={() => setMenu(true)}><Menu size={20} /></button><div><b>{f.name}</b><span>{p.level}</span></div></header>
      <div className="msgs">
        {!chat && <div className="welcome">
          <h2>Hôm nay bạn cần soạn gì?</h2>
          <p className="muted">Mọi câu trả lời được điều chỉnh theo lĩnh vực {f.name} ở cấp {p.level.toLowerCase()}. Bạn có thể đính kèm tối đa {MAX_FILES} tệp (tối đa 10 MB/tệp) để tổng hợp báo cáo hoặc tham khảo.</p>
          <div className="sugg">{tasks.map(t => <button key={t.t} onClick={() => setInput(t.p)}>{t.t}</button>)}</div>
        </div>}
        {chat?.msgs.map((m, i) => <div key={i} className={`bub ${m.role}`}>
          <div className="txt">{m.text}{m.att?.length ? <div className="files">{m.att.map(a => <span key={a.name}><Paperclip size={12} /> {a.name}</span>)}</div> : null}</div>
          {m.role === 'model' && <div className="acts">
            <button onClick={() => { navigator.clipboard.writeText(m.text); setCopied(i); setTimeout(() => setCopied(-1), 1500); }}><Copy size={13} /> {copied === i ? 'Đã sao chép' : 'Sao chép'}</button>
            <button onClick={() => speak(m.text)}><Volume2 size={13} /> Đọc to</button>
            <button disabled={exp === i} onClick={() => exportPlainDoc(m, i)}><Download size={13} /> {exp === i ? 'Đang xuất...' : 'Tải Word nội dung (.docx)'}</button>
            <button disabled={exp === i} onClick={() => exportDoc(m, i)}><Download size={13} /> {exp === i ? 'Đang dựng file...' : 'Tải Word chuẩn Nghị định 30'}</button>
          </div>}
        </div>)}
        {busy && <div className="bub model"><div className="txt muted">Đang soạn...</div></div>}
        {err && <div className="err">{err} {chat && chat.msgs[chat.msgs.length - 1]?.role === 'user' && <button className="link" onClick={() => run(chat)}>Thử lại</button>}</div>}
        <div ref={end} />
      </div>
      <div className="comp">
        {notice && (
          <div className={notice.type === 'err' ? 'err' : 'ok-bar'}>
            <span>{notice.text}</span>
            <button aria-label="Đóng thông báo" onClick={() => setNotice(null)}><X size={14} /></button>
          </div>
        )}
        {files.length > 0 && <div className="chips">{files.map(a => <span key={a.name}><Paperclip size={12} /> {a.name}<button aria-label="Bỏ tệp" onClick={() => setFiles(v => v.filter(x => x !== a))}><X size={12} /></button></span>)}</div>}
        <div className="box">
          <button className="btn" title={`Đính kèm tệp (tối đa ${MAX_FILES} tệp)`} onClick={() => fileRef.current?.click()}><Paperclip size={16} /></button>
          <input ref={fileRef} type="file" hidden multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.docx" onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
          <textarea rows={3} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Nhập yêu cầu hoặc đính kèm tài liệu để làm báo cáo. Enter để gửi, Shift+Enter xuống dòng." />
          {SR && <button className={`btn mic ${mic ? 'on' : ''}`} title="Nói để nhập" onClick={toggleMic}><Mic size={16} /></button>}
          <button className="btn pri" disabled={busy || (!input.trim() && !files.length)} onClick={send}><Send size={16} /></button>
        </div>
        <small>Lịch sử lưu cục bộ trên trình duyệt (nên tải file .docx lưu về máy khi cần giữ lâu dài). Không nhập bí mật nhà nước hay dữ liệu cá nhân nhạy cảm; luôn rà soát số liệu, căn cứ pháp lý và thể thức trước khi ban hành.</small>
      </div>
    </main>
  </div>;
}

function Main() {
  const [user, setUser] = useState<User | null>(null), [ready, setReady] = useState(!auth), [err, setErr] = useState('');
  const [key, setKey] = useState(''), [profile, setProfile] = useState<Profile | null>(null), [loaded, setLoaded] = useState('');
  useEffect(() => auth ? onAuthStateChanged(auth, u => {
    const mail = (u?.email || '').toLowerCase();
    if (u && ALLOWED_DOMAINS.length && !ALLOWED_DOMAINS.some(d => mail.endsWith('@' + d) || mail.endsWith('.' + d))) {
      setErr('Tài khoản này không thuộc tên miền được phép sử dụng.'); signOut(auth!); setUser(null);
    } else setUser(u);
    setReady(true);
  }) : undefined, []);
  const uid = user?.uid || '';
  useEffect(() => {
    setKey(uid ? localStorage.getItem(K(uid, 'key')) ?? sessionStorage.getItem(K(uid, 'key')) ?? '' : '');
    setProfile(uid ? norm(rd<Profile | null>(K(uid, 'profile'), null)) : null);
    setLoaded(uid);
  }, [uid]);
  const login = async () => { setErr(''); if (!auth) return; try { await signInWithPopup(auth, googleProvider); } catch (e) { setErr('Đăng nhập chưa thành công: ' + msg(e)); } };
  const logout = async () => { if (auth) await signOut(auth); };
  const dropKey = () => { localStorage.removeItem(K(uid, 'key')); sessionStorage.removeItem(K(uid, 'key')); setKey(''); };
  if (!ready || (user && loaded !== uid)) return <div className="center muted">Đang tải...</div>;
  if (!user) return <Login err={err} onLogin={login} />;
  if (!key) return <KeyStep onLogout={logout} onSave={(k, r) => { (r ? localStorage : sessionStorage).setItem(K(uid, 'key'), k); setKey(k); }} />;
  if (!profile) return <ProfileStep initial={rd<Profile | null>(K(uid, 'profile'), null)} onSave={p => { wr(K(uid, 'profile'), p); setProfile(p); }} />;
  return <Workspace key={uid} user={user} apiKey={key} profile={profile} onKey={dropKey} onProfile={() => setProfile(null)} onLogout={logout}
    onWipe={() => { ['chats', 'profile'].forEach(n => localStorage.removeItem(K(uid, n))); dropKey(); setProfile(null); }} />;
}

export default function App() {
  const [z, setZ] = useState(() => +(localStorage.getItem('tls26:zoom') || 1.15));
  useEffect(() => { document.body.style.zoom = String(z); document.documentElement.style.setProperty('--z', String(z)); localStorage.setItem('tls26:zoom', String(z)); }, [z]);
  return <><div className="zoomer"><button aria-label="Chữ nhỏ lại" onClick={() => setZ(Math.max(1, +(z - 0.15).toFixed(2)))}>A−</button><button aria-label="Chữ to hơn" onClick={() => setZ(Math.min(1.6, +(z + 0.15).toFixed(2)))}>A+</button></div><Main /></>;
}
