import { useEffect, useRef, useState } from 'react';
import { signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { auth, googleProvider, firebaseReady } from './firebase';
import { FIELDS, LEVELS, COMMON, Task } from './data';
import { Copy, Download, ExternalLink, LogIn, Menu, Plus, Send, Sparkles, Trash2, X } from 'lucide-react';

googleProvider.setCustomParameters({ prompt: 'select_account' });

// Chỉ cho phép email có đuôi này (ví dụ ['gov.vn']). Để trống = mọi tài khoản Google.
const ALLOWED_DOMAINS: string[] = [];
// Thử lần lượt; nếu model đầu không còn thì dùng model tiếp theo.
const MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];
const KEY_URL = 'https://aistudio.google.com/app/apikey';

type Profile = { fieldId: string; custom: string; level: string; note: string };
type Msg = { role: 'user' | 'model'; text: string };
type Chat = { id: string; title: string; profile: Profile; msgs: Msg[]; at: number };

const K = (uid: string, n: string) => `tls26:${uid}:${n}`;
const rd = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const wr = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* đầy bộ nhớ */ } };

const fieldOf = (p: Profile) => {
  const f = FIELDS.find(x => x.id === p.fieldId);
  return p.fieldId === 'khac' || !f ? { name: p.custom || 'Lĩnh vực khác', focus: p.custom, tasks: [] as Task[] } : f;
};

const sysPrompt = (p: Profile) => {
  const f = fieldOf(p);
  return `Bạn là Trợ lý số 2026, trợ lý AI dành cho cán bộ, công chức, viên chức cơ quan nhà nước Việt Nam.
Hồ sơ người dùng: lĩnh vực "${f.name}"${f.focus ? ` (${f.focus})` : ''}; cấp/loại đơn vị: ${p.level}.${p.note ? ` Chức danh, nhiệm vụ: ${p.note}.` : ''}
Quy tắc:
1. Chỉ hỗ trợ công việc của cơ quan nhà nước thuộc lĩnh vực trên và công việc văn phòng chung (soạn văn bản, báo cáo, biên bản, kế hoạch, Excel, Word). Nếu yêu cầu nằm ngoài phạm vi (giải trí, việc cá nhân, nội dung không liên quan công vụ), từ chối ngắn gọn, lịch sự và gợi ý quay lại công việc.
2. Dùng tiếng Việt, văn phong hành chính chuẩn mực, thể thức theo quy định hiện hành về văn bản hành chính. Văn bản cần điều chỉnh theo đúng cấp và lĩnh vực của người dùng.
3. Không bịa số liệu, số hiệu, ngày tháng, căn cứ pháp lý hay trích dẫn. Thiếu thông tin thì ghi [CẦN BỔ SUNG] hoặc hỏi lại. Khi nhắc văn bản pháp luật, nhắc người dùng kiểm tra hiệu lực.
4. Nếu người dùng đưa thông tin có dấu hiệu bí mật nhà nước hoặc dữ liệu cá nhân nhạy cảm, cảnh báo và đề nghị ẩn danh hóa.
5. Trả lời bằng văn bản thuần, không dùng ký hiệu markdown (không dùng ** hay #); dùng đánh số hoặc gạch đầu dòng đơn giản.
6. Nhớ nội dung đã trao đổi trong phiên để trả lời nhất quán.`;
};

async function gemini(key: string, system: string, msgs: Msg[]): Promise<string> {
  let h = msgs.slice(-20);
  while (h.length && h[0].role !== 'user') h = h.slice(1);
  let err = '';
  for (const m of MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: h.map(x => ({ role: x.role, parts: [{ text: x.text }] })), generationConfig: { temperature: 0.4 } }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) {
      const t = d.candidates?.[0]?.content?.parts?.map((x: any) => x.text || '').join('') || '';
      if (t) return t;
      throw new Error(d.promptFeedback?.blockReason ? 'Nội dung bị bộ lọc an toàn của Google chặn.' : 'AI không trả về nội dung.');
    }
    err = d.error?.message || `Lỗi ${r.status}`;
    if (r.status !== 404) throw new Error(err);
  }
  throw new Error(err);
}

const msg = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  if (/API key|API_KEY|PERMISSION|403/i.test(m)) return 'API key không hợp lệ hoặc chưa được cấp quyền. Kiểm tra lại key.';
  if (/quota|429|RESOURCE_EXHAUSTED/i.test(m)) return 'Đã hết hạn mức tạm thời của key. Chờ ít phút rồi thử lại.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Không kết nối được tới Google. Kiểm tra mạng rồi thử lại.';
  return m;
};

const download = (text: string, name: string) => {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const html = `<html><head><meta charset="utf-8"></head><body style="font-family:'Times New Roman';font-size:14pt">${text.split('\n').map(l => `<p>${esc(l) || '&nbsp;'}</p>`).join('')}</body></html>`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff', html], { type: 'application/msword' }));
  a.download = name.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 40) + '.doc';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

function Shell({ step, children }: { step: number; children: React.ReactNode }) {
  const s = ['Đăng nhập', 'API key', 'Lĩnh vực'];
  return <div className="center"><div className="card">
    <div className="brand"><span className="mark"><Sparkles size={20} /></span><b>Trợ lý số 2026</b></div>
    <ol className="steps">{s.map((x, i) => <li key={x} className={i + 1 === step ? 'on' : i + 1 < step ? 'done' : ''}>{x}</li>)}</ol>
    {children}
  </div></div>;
}

function Login({ err, onLogin }: { err: string; onLogin: () => void }) {
  return <Shell step={1}>
    <h1>Trợ lý AI cho cán bộ, công chức, viên chức</h1>
    <p className="muted">Đăng nhập bằng Google, kết nối khóa AI của bạn và chọn lĩnh vực công tác. Trợ lý sẽ bám sát lĩnh vực đó trong mọi phiên làm việc.</p>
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
    <p className="muted">Web không dùng khóa chung. Mỗi người tự tạo khóa miễn phí của mình, mất khoảng một phút:</p>
    <ol className="how">
      <li>Mở <a href={KEY_URL} target="_blank" rel="noreferrer">Google AI Studio <ExternalLink size={12} /></a> và đăng nhập tài khoản Google.</li>
      <li>Bấm “Create API key” (Tạo khóa API).</li>
      <li>Sao chép khóa, dán vào ô bên dưới rồi bấm Kiểm tra và tiếp tục.</li>
    </ol>
    <input className="inp" type="password" autoComplete="off" value={k} onChange={e => setK(e.target.value)} placeholder="Dán API key (bắt đầu bằng AIza...)" />
    <label className="chk"><input type="checkbox" checked={rem} onChange={e => setRem(e.target.checked)} /> Ghi nhớ khóa trên thiết bị này (không chọn nếu là máy dùng chung)</label>
    <label className="chk"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /> Tôi cam kết không nhập bí mật nhà nước hay dữ liệu cá nhân nhạy cảm. Nội dung được gửi trực tiếp đến Google; hãy xem điều khoản dữ liệu của gói bạn dùng.</label>
    {err && <div className="err">{err}</div>}
    <div className="row"><button className="btn pri" disabled={!k.trim() || !ok || busy} onClick={check}>{busy ? 'Đang kiểm tra...' : 'Kiểm tra và tiếp tục'}</button><button className="btn" onClick={onLogout}>Đăng xuất</button></div>
  </Shell>;
}

function ProfileStep({ initial, onSave }: { initial: Profile | null; onSave: (p: Profile) => void }) {
  const [p, setP] = useState<Profile>(initial || { fieldId: '', custom: '', level: '', note: '' });
  const valid = p.fieldId && p.level && (p.fieldId !== 'khac' || p.custom.trim());
  return <Shell step={3}>
    <h1>Bạn công tác trong lĩnh vực nào?</h1>
    <p className="muted">Trợ lý sẽ ghi nhớ lựa chọn này và chỉ hỗ trợ đúng phạm vi công việc của bạn.</p>
    <div className="fields">{FIELDS.map(f => <button key={f.id} className={`chip ${p.fieldId === f.id ? 'on' : ''}`} onClick={() => setP({ ...p, fieldId: f.id })}>{f.name}</button>)}</div>
    {p.fieldId === 'khac' && <input className="inp" value={p.custom} onChange={e => setP({ ...p, custom: e.target.value })} placeholder="Ghi rõ lĩnh vực của bạn" />}
    <select className="inp" value={p.level} onChange={e => setP({ ...p, level: e.target.value })}><option value="">Cấp / loại đơn vị</option>{LEVELS.map(l => <option key={l}>{l}</option>)}</select>
    <input className="inp" value={p.note} onChange={e => setP({ ...p, note: e.target.value })} placeholder="Chức danh, nhiệm vụ chính (không bắt buộc)" />
    <button className="btn pri" disabled={!valid} onClick={() => onSave({ ...p, custom: p.custom.trim(), note: p.note.trim() })}>Bắt đầu làm việc</button>
  </Shell>;
}

function Workspace(props: { user: User; apiKey: string; profile: Profile; onKey: () => void; onProfile: () => void; onWipe: () => void; onLogout: () => void }) {
  const { user, apiKey, profile } = props;
  const [chats, setChats] = useState<Chat[]>(() => rd(K(user.uid, 'chats'), []));
  const [cur, setCur] = useState<string | null>(null);
  const [input, setInput] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [menu, setMenu] = useState(false), [copied, setCopied] = useState(-1);
  const end = useRef<HTMLDivElement>(null);
  const chat = chats.find(c => c.id === cur);
  const p = chat?.profile || profile;
  const f = fieldOf(p);
  useEffect(() => wr(K(user.uid, 'chats'), chats), [chats]);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [chat?.msgs.length, busy]);
  const upsert = (c: Chat) => setChats(l => [c, ...l.filter(x => x.id !== c.id)].slice(0, 30));
  const run = async (c: Chat) => {
    setBusy(true); setErr('');
    try { const t = await gemini(apiKey, sysPrompt(c.profile), c.msgs); upsert({ ...c, msgs: [...c.msgs, { role: 'model', text: t }], at: Date.now() }); }
    catch (e) { setErr(msg(e)); } finally { setBusy(false); }
  };
  const send = () => {
    const text = input.trim();
    if (!text || busy) return;
    const next: Chat = { id: chat?.id || crypto.randomUUID(), title: chat?.title || text.slice(0, 48), profile: p, msgs: [...(chat?.msgs || []), { role: 'user', text }], at: Date.now() };
    upsert(next); setCur(next.id); setInput(''); run(next);
  };
  const tasks = [...f.tasks, ...COMMON];
  return <div className="app">
    <aside className={`side ${menu ? 'show' : ''}`}>
      <div className="brand"><span className="mark"><Sparkles size={18} /></span><b>Trợ lý số 2026</b><button className="ico close" onClick={() => setMenu(false)}><X size={18} /></button></div>
      <button className="btn pri full" onClick={() => { setCur(null); setErr(''); setMenu(false); }}><Plus size={16} /> Cuộc trò chuyện mới</button>
      <div className="list">{chats.map(c => <div key={c.id} className={`item ${c.id === cur ? 'on' : ''}`}><button onClick={() => { setCur(c.id); setErr(''); setMenu(false); }}>{c.title}</button><button className="ico" title="Xóa" onClick={() => { setChats(l => l.filter(x => x.id !== c.id)); if (cur === c.id) setCur(null); }}><Trash2 size={14} /></button></div>)}</div>
      <div className="foot">
        <div className="who"><b>{user.displayName || user.email}</b><span>{fieldOf(profile).name} · {profile.level}</span></div>
        <button onClick={props.onProfile}>Đổi lĩnh vực</button><button onClick={props.onKey}>Đổi API key</button>
        <button onClick={() => { if (confirm('Xóa toàn bộ lịch sử, hồ sơ và API key trên thiết bị này?')) props.onWipe(); }}>Xóa dữ liệu trên thiết bị</button>
        <button onClick={props.onLogout}>Đăng xuất</button>
      </div>
    </aside>
    {menu && <div className="scrim" onClick={() => setMenu(false)} />}
    <main className="main">
      <header className="head"><button className="ico mob" onClick={() => setMenu(true)}><Menu size={20} /></button><div><b>{f.name}</b><span>{p.level}</span></div></header>
      <div className="msgs">
        {!chat && <div className="welcome">
          <h2>Hôm nay bạn cần soạn gì?</h2>
          <p className="muted">Mọi câu trả lời được điều chỉnh theo lĩnh vực {f.name} ở cấp {p.level.toLowerCase()}. Chọn một mẫu hoặc tự nhập yêu cầu.</p>
          <div className="sugg">{tasks.map(t => <button key={t.t} onClick={() => setInput(t.p)}>{t.t}</button>)}</div>
        </div>}
        {chat?.msgs.map((m, i) => <div key={i} className={`bub ${m.role}`}>
          <div className="txt">{m.text}</div>
          {m.role === 'model' && <div className="acts"><button onClick={() => { navigator.clipboard.writeText(m.text); setCopied(i); setTimeout(() => setCopied(-1), 1500); }}><Copy size={13} /> {copied === i ? 'Đã sao chép' : 'Sao chép'}</button><button onClick={() => download(m.text, chat.title)}><Download size={13} /> Tải file Word</button></div>}
        </div>)}
        {busy && <div className="bub model"><div className="txt muted">Đang soạn...</div></div>}
        {err && <div className="err">{err} {chat && chat.msgs[chat.msgs.length - 1]?.role === 'user' && <button className="link" onClick={() => run(chat)}>Thử lại</button>}</div>}
        <div ref={end} />
      </div>
      <div className="comp">
        <div className="box"><textarea rows={3} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Nhập yêu cầu. Enter để gửi, Shift+Enter xuống dòng." /><button className="btn pri" disabled={busy || !input.trim()} onClick={send}><Send size={16} /></button></div>
        <small>Không nhập bí mật nhà nước hay dữ liệu cá nhân nhạy cảm. Kiểm tra căn cứ, số liệu, thể thức trước khi ban hành.</small>
      </div>
    </main>
  </div>;
}

export default function App() {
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
    setProfile(uid ? rd<Profile | null>(K(uid, 'profile'), null) : null);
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
