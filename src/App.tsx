import { useEffect, useMemo, useState } from 'react';
import { signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { auth, googleProvider, firebaseReady } from './firebase';
import { prompts, aiLinks, Item } from './data';
import { BookOpen, Bot, BriefcaseBusiness, Calculator, ChevronRight, CircleHelp, Copy, ExternalLink, FileText, History, Home, LogIn, LogOut, Menu, Search, Settings, ShieldCheck, Sparkles, Users, X } from 'lucide-react';

type HistoryEntry = {id:string; title:string; prompt:string; createdAt:number};
const STORE='tro-ly-so-2026-history-v1';
const FAV='tro-ly-so-2026-favorites-v1';
const KEYSTORE='tro-ly-so-2026-api-config-v1';

export default function App(){
 const [user,setUser]=useState<User|null>(null);
 const [page,setPage]=useState('home');
 const [search,setSearch]=useState('');
 const [selected,setSelected]=useState<Item|null>(null);
 const [history,setHistory]=useState<HistoryEntry[]>(()=>JSON.parse(localStorage.getItem(STORE)||'[]'));
 const [favorites,setFavorites]=useState<string[]>(()=>JSON.parse(localStorage.getItem(FAV)||'[]'));
 const [apiConfig,setApiConfig]=useState(()=>JSON.parse(localStorage.getItem(KEYSTORE)||'{"provider":"gemini","key":""}'));
 const [apiPrompt,setApiPrompt]=useState('');
 const [apiResult,setApiResult]=useState('');
 const [busy,setBusy]=useState(false);
 const [mobileOpen,setMobileOpen]=useState(false);
 const [notice,setNotice]=useState('');
 useEffect(()=>{ if(auth) return onAuthStateChanged(auth,setUser); },[]);
 useEffect(()=>localStorage.setItem(STORE,JSON.stringify(history)),[history]);
 useEffect(()=>localStorage.setItem(FAV,JSON.stringify(favorites)),[favorites]);
 useEffect(()=>localStorage.setItem(KEYSTORE,JSON.stringify(apiConfig)),[apiConfig]);
 const groups=useMemo(()=>[...new Set(prompts.map(p=>p.group))],[ ]);
 const visible=prompts.filter(p=>(page==='favorites'?favorites.includes(p.id):page==='home'||page==='prompts'||page==='doan'||page==='dang'?true:p.group===page) && (p.title+' '+p.description+' '+p.group+' '+p.tags.join(' ')).toLowerCase().includes(search.toLowerCase()));
 const login=async()=>{if(!auth){setNotice('Bạn cần cấu hình Firebase để bật đăng nhập Google. Xem README.md.');return;} try{await signInWithPopup(auth,googleProvider);}catch(e){setNotice('Đăng nhập chưa thành công: '+(e as Error).message)}};
 const logout=async()=>{if(auth) await signOut(auth);};
 const saveHistory=(title:string,prompt:string)=>setHistory(h=>[{id:crypto.randomUUID(),title,prompt,createdAt:Date.now()},...h].slice(0,100));
 const copy=async(text:string)=>{await navigator.clipboard.writeText(text);setNotice('Đã sao chép nội dung.');};
 const openPrompt=(p:Item)=>{setSelected(p);setPage('prompt-detail');};
 const sendApi=async()=>{
  if(!apiConfig.key.trim()||!apiPrompt.trim()){setNotice('Hãy nhập API key và nội dung yêu cầu.');return;}
  setBusy(true);setApiResult('');
  try{
   if(apiConfig.provider==='gemini'){
    const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiConfig.key)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:apiPrompt}]}]})});
    const d=await r.json(); if(!r.ok) throw new Error(d.error?.message||'Gemini API error');
    setApiResult(d.candidates?.[0]?.content?.parts?.map((x:any)=>x.text||'').join('\n')||'Không có nội dung trả về.');
   }else if(apiConfig.provider==='openai'){
    const r=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${apiConfig.key}`},body:JSON.stringify({model:'gpt-4o-mini',messages:[{role:'user',content:apiPrompt}]})});
    const d=await r.json();if(!r.ok)throw new Error(d.error?.message||'OpenAI API error');setApiResult(d.choices?.[0]?.message?.content||'Không có nội dung trả về.');
   }else{throw new Error('Nhà cung cấp này chưa được tích hợp trong bản MVP.');}
   saveHistory('AI trực tiếp – '+apiConfig.provider,apiPrompt);
  }catch(e){setApiResult('Lỗi: '+(e as Error).message)}
  finally{setBusy(false)}
 };
 const nav=[{id:'home',label:'Tổng quan',icon:Home},{id:'Công tác Đoàn',label:'Công tác Đoàn 2026',icon:Users},{id:'Công tác Đảng ủy',label:'Công tác Đảng ủy',icon:ShieldCheck},{id:'Hành chính – Văn phòng',label:'Hành chính – Văn phòng',icon:BriefcaseBusiness},{id:'Word – Excel – PDF',label:'Word – Excel – PDF',icon:FileText},{id:'Truyền thông – Sáng tạo',label:'Truyền thông – Sáng tạo',icon:Sparkles},{id:'ai',label:'Kết nối AI',icon:Bot},{id:'api',label:'AI trực tiếp bằng API',icon:Calculator},{id:'favorites',label:'Đã yêu thích',icon:BookOpen},{id:'history',label:'Lịch sử trên thiết bị',icon:History},{id:'settings',label:'Cài đặt',icon:Settings}];
 const title=nav.find(n=>n.id===page)?.label||'Trợ lý số 2026';
 return <div className="app-shell">
  <aside className={`sidebar ${mobileOpen?'show':''}`}>
   <div className="brand"><div className="brand-mark"><Sparkles size={22}/></div><div><b>TRỢ LÝ SỐ</b><small>2026 · CỔNG TIỆN ÍCH AI</small></div><button className="icon-btn mobile-close" onClick={()=>setMobileOpen(false)}><X/></button></div>
   <div className="nav-caption">MENU CHÍNH</div>
   {nav.map(n=><button key={n.id} className={`nav-item ${page===n.id?'active':''}`} onClick={()=>{setPage(n.id);setSelected(null);setMobileOpen(false)}}><n.icon size={18}/><span>{n.label}</span><ChevronRight size={15}/></button>)}
   <div className="sidebar-bottom"><div className="privacy-mini"><ShieldCheck size={17}/><span>Dữ liệu lịch sử lưu trên thiết bị</span></div><small>Trợ lý số 2026 · Phiên bản thử nghiệm</small></div>
  </aside>
  {mobileOpen&&<div className="scrim" onClick={()=>setMobileOpen(false)}/>}
  <main className="main">
   <header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobileOpen(true)}><Menu/></button><div><div className="crumb">TRỢ LÝ SỐ / 2026</div><h1>{selected?selected.title:title}</h1></div><div className="top-actions"><div className="user-pill">{user?<><span className="avatar">{(user.displayName||user.email||'U').slice(0,1).toUpperCase()}</span><span>{user.displayName||user.email}</span><button title="Đăng xuất" onClick={logout}><LogOut size={16}/></button></>:<button className="login-btn" onClick={login}><LogIn size={16}/> Đăng nhập Google</button>}</div></div></header>
   {notice&&<div className="notice" onClick={()=>setNotice('')}>{notice}<button><X size={15}/></button></div>}
   {page==='home'&&<><section className="hero"><div className="hero-copy"><span className="eyebrow">NỀN TẢNG HỖ TRỢ CÔNG VIỆC</span><h2>Một điểm đến.<br/><em>Nhiều trợ lý AI.</em></h2><p>Tập hợp công cụ AI, prompt nghiệp vụ và tiện ích văn phòng dành cho cán bộ, công chức, viên chức và cán bộ Đoàn.</p><button className="primary-btn" onClick={()=>setPage('Công tác Đoàn')}>Khám phá công cụ <ChevronRight size={17}/></button></div><div className="hero-art"><div className="orbit orbit1"/><div className="orbit orbit2"/><div className="hero-core"><Sparkles size={46}/><b>AI</b></div><span className="float f1">Văn bản</span><span className="float f2">Đoàn 2026</span><span className="float f3">Excel</span></div></section>
    <div className="section-heading"><div><span className="eyebrow">BẮT ĐẦU NHANH</span><h2>Nhóm nghiệp vụ</h2></div></div><div className="category-grid">{groups.map((g,i)=><button className="category-card" key={g} onClick={()=>setPage(g)}><div className={`category-icon c${i}`}><BriefcaseBusiness size={21}/></div><b>{g}</b><span>{prompts.filter(p=>p.group===g).length} công cụ mẫu</span><ChevronRight className="cat-arrow" size={17}/></button>)}</div>
    <div className="section-heading"><div><span className="eyebrow">ĐƯỢC SỬ DỤNG NHIỀU</span><h2>Prompt nghiệp vụ nổi bật</h2></div><button className="text-btn" onClick={()=>setPage('prompts')}>Xem tất cả <ChevronRight size={15}/></button></div><div className="tool-grid">{prompts.slice(0,4).map(p=><ToolCard key={p.id} p={p} onOpen={openPrompt} favorite={favorites.includes(p.id)} onFav={()=>setFavorites(f=>f.includes(p.id)?f.filter(x=>x!==p.id):[...f,p.id])}/>)}</div>
   </>}
   {page!=='home'&&page!=='prompt-detail'&&page!=='ai'&&page!=='api'&&page!=='history'&&page!=='settings'&&<><div className="page-intro"><span className="eyebrow">THƯ VIỆN NGHIỆP VỤ</span><p>Chọn một trợ lý mẫu, sao chép prompt và sử dụng với AI bạn đang đăng nhập.</p></div><div className="searchbar"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tìm công cụ, nghiệp vụ..."/></div><div className="tool-grid">{visible.map(p=><ToolCard key={p.id} p={p} onOpen={openPrompt} favorite={favorites.includes(p.id)} onFav={()=>setFavorites(f=>f.includes(p.id)?f.filter(x=>x!==p.id):[...f,p.id])}/>)}</div>{visible.length===0&&<div className="empty">Không tìm thấy công cụ phù hợp.</div>}</>}
   {page==='prompt-detail'&&selected&&<div className="detail-layout"><section className="panel"><span className="eyebrow">{selected.group}</span><h2>{selected.title}</h2><p>{selected.description}</p><label>NỘI DUNG PROMPT MẪU</label><textarea className="prompt-area" defaultValue={selected.prompt} id="promptText"/><div className="button-row"><button className="primary-btn" onClick={()=>{const v=(document.getElementById('promptText') as HTMLTextAreaElement).value;copy(v);saveHistory(selected.title,v)}}><Copy size={16}/> Sao chép prompt</button><button className="secondary-btn" onClick={()=>{setApiPrompt((document.getElementById('promptText') as HTMLTextAreaElement).value);setPage('api')}}><Bot size={16}/> Dùng AI trực tiếp</button></div></section><aside className="panel side-panel"><h3>Gợi ý sử dụng</h3><ol><li>Thay nội dung trong dấu [ ] bằng thông tin thực tế.</li><li>Không nhập dữ liệu mật hoặc thông tin cá nhân nhạy cảm.</li><li>Kiểm tra căn cứ, số liệu và thể thức trước khi sử dụng.</li></ol><button className="secondary-btn full" onClick={()=>setPage('ai')}>Chọn AI để mở <ExternalLink size={15}/></button></aside></div>}
   {page==='ai'&&<><div className="page-intro"><span className="eyebrow">DỊCH VỤ AI BÊN NGOÀI</span><p>Mở dịch vụ trong tab mới. Hãy đăng nhập tài khoản AI của bạn tại chính nhà cung cấp.</p></div><div className="tool-grid">{aiLinks.map(a=><a className="ai-card" href={a.url} target="_blank" rel="noreferrer" key={a.name}><div className="ai-logo"><Bot size={24}/></div><div><b>{a.name}</b><p>{a.note}</p></div><ExternalLink size={17}/></a>)}</div><div className="callout"><CircleHelp size={20}/><div><b>Lưu ý về tài khoản</b><p>Website không nhận mật khẩu AI và không tự đăng nhập thay bạn. Việc mở trang ngoài không đồng nghĩa website có quyền truy cập tài khoản đó.</p></div></div></>}
   {page==='api'&&<><div className="page-intro"><span className="eyebrow">KẾT NỐI API CÁ NHÂN</span><p>Gửi yêu cầu trực tiếp từ trình duyệt bằng API key do bạn tự cung cấp. Khóa chỉ lưu trong bộ nhớ cục bộ của trình duyệt này.</p></div><div className="panel api-panel"><div className="form-grid"><div><label>NHÀ CUNG CẤP</label><select value={apiConfig.provider} onChange={e=>setApiConfig({...apiConfig,provider:e.target.value})}><option value="gemini">Google Gemini API</option><option value="openai">OpenAI API</option></select></div><div><label>API KEY CÁ NHÂN</label><input type="password" value={apiConfig.key} onChange={e=>setApiConfig({...apiConfig,key:e.target.value})} placeholder="Dán API key tại đây"/></div></div><label>NỘI DUNG YÊU CẦU</label><textarea value={apiPrompt} onChange={e=>setApiPrompt(e.target.value)} placeholder="Nhập yêu cầu hoặc dán prompt nghiệp vụ..." rows={7}/><div className="button-row"><button className="primary-btn" disabled={busy} onClick={sendApi}>{busy?'Đang xử lý...':'Gửi yêu cầu'} <ChevronRight size={16}/></button><button className="secondary-btn" onClick={()=>{setApiConfig({...apiConfig,key:''});setApiResult('')}}>Xóa API key khỏi trình duyệt</button></div>{apiResult&&<div className="result-box"><div className="result-head"><b>KẾT QUẢ</b><button className="text-btn" onClick={()=>copy(apiResult)}><Copy size={15}/> Sao chép</button></div><pre>{apiResult}</pre></div>}</div><div className="callout warning"><ShieldCheck size={20}/><div><b>Quan trọng về bảo mật</b><p>API key được lưu ở localStorage để tiện sử dụng, nhưng người có quyền truy cập trình duyệt có thể xem được. Không sử dụng trên máy công cộng. Một số API có thể chặn gọi trực tiếp từ trình duyệt do CORS hoặc yêu cầu cấu hình bổ sung.</p></div></div></>}
   {page==='history'&&<><div className="page-intro"><span className="eyebrow">DỮ LIỆU TRÊN THIẾT BỊ</span><p>Lịch sử chỉ nằm trong trình duyệt hiện tại, không đồng bộ qua máy khác.</p></div><div className="panel">{history.length===0?<div className="empty">Chưa có lịch sử. Khi sao chép prompt hoặc gửi yêu cầu AI trực tiếp, mục lịch sử sẽ xuất hiện ở đây.</div>:<>{history.map(h=><div className="history-row" key={h.id}><div><b>{h.title}</b><small>{new Date(h.createdAt).toLocaleString('vi-VN')}</small><p>{h.prompt.slice(0,160)}{h.prompt.length>160?'…':''}</p></div><button className="secondary-btn" onClick={()=>copy(h.prompt)}><Copy size={15}/> Sao chép</button></div>)}<button className="danger-btn" onClick={()=>{if(confirm('Xóa toàn bộ lịch sử trên thiết bị này?'))setHistory([])}}>Xóa toàn bộ lịch sử</button></>}</div></>}
   {page==='favorites'&&<><div className="page-intro"><p>Các prompt bạn đã đánh dấu yêu thích.</p></div><div className="tool-grid">{visible.map(p=><ToolCard key={p.id} p={p} onOpen={openPrompt} favorite={favorites.includes(p.id)} onFav={()=>setFavorites(f=>f.filter(x=>x!==p.id))}/>)}</div></>}
   {page==='settings'&&<div className="panel settings-panel"><h2>Cài đặt và quyền riêng tư</h2><div className="setting-row"><div><b>Đăng nhập Google</b><p>{firebaseReady?'Firebase đã có cấu hình.':'Chưa cấu hình Firebase.'}</p></div><button className="secondary-btn" onClick={user?logout:login}>{user?'Đăng xuất':'Đăng nhập'}</button></div><div className="setting-row"><div><b>Dữ liệu cục bộ</b><p>Lịch sử, yêu thích và cấu hình API được lưu trong trình duyệt.</p></div><button className="secondary-btn" onClick={()=>{localStorage.removeItem(STORE);localStorage.removeItem(FAV);localStorage.removeItem(KEYSTORE);setHistory([]);setFavorites([]);setApiConfig({provider:'gemini',key:''});setNotice('Đã xóa dữ liệu cục bộ của website trên trình duyệt này.')}}>Xóa dữ liệu</button></div><div className="callout"><ShieldCheck size={20}/><div><b>Không có máy chủ lưu lịch sử</b><p>Đăng nhập Google chỉ xác thực danh tính. Bản MVP không ghi hội thoại vào Firestore hay Firebase Storage.</p></div></div></div>}
   <footer>TRỢ LÝ SỐ 2026 <span>·</span> Công cụ hỗ trợ, người dùng chịu trách nhiệm kiểm tra kết quả AI.</footer>
  </main>
 </div>
}
function ToolCard({p,onOpen,favorite,onFav}:{p:Item;onOpen:(p:Item)=>void;favorite:boolean;onFav:()=>void}){
 return <article className="tool-card"><div className="tool-card-top"><span className="tool-icon"><Sparkles size={19}/></span><button className={`fav-btn ${favorite?'fav-active':''}`} onClick={onFav} title="Yêu thích">★</button></div><span className="tool-group">{p.group}</span><h3>{p.title}</h3><p>{p.description}</p><div className="tag-row">{p.tags.map(t=><span key={t}>{t}</span>)}</div><button className="open-tool" onClick={()=>onOpen(p)}>Sử dụng prompt <ChevronRight size={16}/></button></article>
}