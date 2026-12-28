const app=document.getElementById('app');let cat='الكل',cur=null,idx=0,ans=[],person={};
const cats=['الكل',...new Set(SCALES.map(s=>s.cat))];
function esc(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
const SUPA=(window.PSYCH_SUPABASE_CONFIG||{});
const supaOn=()=>/^https:\/\/.+\.supabase\.co\/?$/.test(SUPA.url||'')&&(SUPA.anonKey||'').length>20;
const supaBase=()=>(SUPA.url||'').replace(/\/$/,'');
function supaHeaders(token){return{apikey:SUPA.anonKey,Authorization:'Bearer '+(token||SUPA.anonKey),'Content-Type':'application/json'}}
// ===== رقم الواتساب للتواصل =====
// يقبل الصيغ المصرية والدولية، ويرجع الصيغة الموحدة +<أرقام> أو null لو الرقم غير صالح
function normalizeWhatsapp(v){
  let t=String(v||'').trim().replace(/[\s\-().]/g,'');
  if(!t)return null;
  if(t.startsWith('00'))t='+'+t.slice(2);
  if(!/^\+?\d+$/.test(t))return null;
  const plus=t.startsWith('+');let d=plus?t.slice(1):t;
  if(!plus&&/^01\d{9}$/.test(d))d='20'+d.slice(1);            // مصري محلي 01xxxxxxxxx
  else if(!plus&&/^1\d{9}$/.test(d))d='20'+d;                 // مصري من غير صفر
  else if(!plus&&/^05\d{8}$/.test(d))d='966'+d.slice(1);      // سعودي محلي 05xxxxxxxx
  else if(!plus&&d.startsWith('0'))return null;                // صيغة محلية غير معروفة: لازم كود دولة
  if(d.length<10||d.length>15)return null;
  return '+'+d;
}
function whatsappLink(v){const n=normalizeWhatsapp(v);return n?'https://wa.me/'+n.slice(1):null}
async function postSubmission(body,token){
  return fetch(supaBase()+'/rest/v1/submissions',{method:'POST',
    headers:{...supaHeaders(token),Prefer:'return=minimal'},body:JSON.stringify(body)});
}
async function sendToSupabase(rec){
  const wa=rec.whatsapp||null;
  // رقم الواتساب يتحفظ داخل عمود answers الموجود أصلًا كحقل _whatsapp،
  // فبيوصل مع النتيجة فورًا من غير أي تغيير في قاعدة البيانات ولا خطوة يدوية.
  const base={client_name:rec.name,age:rec.age?Number(rec.age):null,scale_id:rec.scale_id,scale_title:rec.scale,
    total_score:rec.total,max_score:rec.max,pct:rec.pct,band:rec.band,subscales:rec.subscales,
    answers:wa?{items:rec.answers,_whatsapp:wa}:rec.answers,
    safety_flags:rec.safety_flags,consent:true};
  const sess=await freshSession().catch(()=>null);
  const uid=sess&&sess.user&&sess.user.id;
  if(uid){
    const r=await postSubmission({...base,user_id:uid,username:currentUsername()||null},sess.access_token);
    if(r.ok)return{whatsappSaved:!!wa};
    // قبل تشغيل تحديث حسابات SQL (لا عمود user_id بعد) نعيد الإرسال كزائر حتى تصل النتيجة للأخصائي
    if(![400,401,403,404].includes(r.status))throw new Error('supabase insert '+r.status);
  }
  const r=await postSubmission(base,null);
  if(!r.ok)throw new Error('supabase insert '+r.status);
  return{whatsappSaved:!!wa};
}
function rowWhatsapp(x){
  if(!x)return null;
  if(x.whatsapp)return x.whatsapp;
  const a=x.answers;
  return(a&&typeof a==='object'&&!Array.isArray(a)&&a._whatsapp)?a._whatsapp:null;
}
function getSession(){try{return JSON.parse(localStorage.getItem('supaSession')||'null')}catch(e){return null}}
async function freshSession(){
  let s=getSession();if(!s)return null;
  if(s.expires_at&&s.expires_at*1000>Date.now()+60000)return s;
  if(!s.refresh_token)return null;
  const r=await fetch(supaBase()+'/auth/v1/token?grant_type=refresh_token',{method:'POST',
    headers:supaHeaders(),body:JSON.stringify({refresh_token:s.refresh_token})});
  if(!r.ok){localStorage.removeItem('supaSession');return null}
  s=await r.json();localStorage.setItem('supaSession',JSON.stringify(s));return s;
}
async function supaFetch(path,opts={}){
  const s=await freshSession();if(!s)throw new Error('no session');
  const r=await fetch(supaBase()+path,{...opts,headers:{...supaHeaders(s.access_token),...(opts.headers||{})}});
  if(!r.ok)throw new Error('supabase '+r.status);
  return r.status===204?null:r.json();
}

// ===== حسابات المستخدمين الاختيارية (اسم مستخدم + كلمة مرور) =====
const SPECIALIST_EMAIL='moazahmed.psychologist@gmail.com';
const USER_DOMAIN='users.psych-scales.local';
const usernameToEmail=u=>u.trim().toLowerCase()+'@'+USER_DOMAIN;
function sessionUser(){const s=getSession();return s&&s.user?s.user:null}
function isSpecialist(){const u=sessionUser();return !!u&&(u.email||'').toLowerCase()===SPECIALIST_EMAIL}
function currentUsername(){const u=sessionUser();if(!u)return null;
  if(u.user_metadata&&u.user_metadata.username)return u.user_metadata.username;
  if(u.email&&u.email.endsWith('@'+USER_DOMAIN))return u.email.split('@')[0];
  return null}
function renderAuth(){
  const box=document.getElementById('authBox');if(!box)return;
  const u=sessionUser();
  if(u&&isSpecialist())box.innerHTML='<span class="authName">الأخصائي معاز أحمد</span> <button onclick="showDashboard()">لوحة الأخصائي</button> <button onclick="userLogout()">خروج</button>';
  else if(u)box.innerHTML=`<span class="authName">مرحبًا ${esc(currentUsername()||'')}</span> <button onclick="showMyResults()">نتائجي</button> <button onclick="userLogout()">تسجيل الخروج</button>`;
  else box.innerHTML='<button onclick="showAuth()">تسجيل الدخول / إنشاء حساب</button>';
}
function showAuth(mode='login'){
  if(!supaOn()){app.innerHTML='<div class="card"><h2>الحسابات</h2><p class="muted">الحسابات غير مفعلة بعد. تقدر تعمل أي مقياس كزائر من غير حساب.</p><button class="primary" onclick="home()">عودة للمقاييس</button></div>';return}
  const isLogin=mode==='login';
  app.innerHTML=`<div class="card"><h2>${isLogin?'تسجيل الدخول':'إنشاء حساب جديد'}</h2>
  <p class="muted">الحساب اختياري تمامًا: تقدر تعمل المقاييس كزائر من غير حساب. بالحساب تقدر ترجع لنتائجك في «نتائجي»، ونتائجك توصل للأخصائي معاز أحمد لمراجعتها بسرية.</p>
  <label>اسم المستخدم (حروف إنجليزية وأرقام فقط)<input type="text" id="authUser" autocomplete="username" dir="ltr" placeholder="example: ahmed2026"></label>
  <label>كلمة المرور<input type="password" id="authPass" autocomplete="${isLogin?'current-password':'new-password'}" dir="ltr"></label>
  ${isLogin?'':'<label>بريد إلكتروني للاسترداد (اختياري)<input type="email" id="authRecovery" autocomplete="email" dir="ltr" placeholder="name@example.com"></label><p class="muted">البريد الاختياري يساعد الأخصائي يتواصل معاك لو نسيت كلمة المرور.</p>'}
  <p class="muted" id="authMsg"></p>
  <button class="primary" onclick="${isLogin?'doUserLogin()':'doUserSignup()'}">${isLogin?'دخول':'إنشاء الحساب'}</button>
  <button onclick="showAuth('${isLogin?'signup':'login'}')">${isLogin?'ما عندكش حساب؟ إنشاء حساب':'عندك حساب؟ تسجيل الدخول'}</button>
  <button onclick="home()">المتابعة كزائر</button></div>`;
}
function validUsername(u){return /^[a-z0-9][a-z0-9._-]{2,29}$/.test(u)}
function authErrorText(status,data){
  const m=((data&&(data.msg||data.message||data.error_description||data.error))||'').toLowerCase();
  if(m.includes('signups not allowed')||m.includes('signup is disabled')||m.includes('signups are disabled'))
    return 'إنشاء الحسابات مقفول مؤقتًا من إدارة المنصة. تقدر تعمل المقاييس كزائر دلوقتي، وحاول إنشاء الحساب لاحقًا.';
  if(m.includes('already registered')||m.includes('already exists')||m.includes('user already'))
    return 'اسم المستخدم ده مستخدم بالفعل. اختر اسمًا آخر أو سجل دخولك.';
  if(m.includes('password')&&(m.includes('least')||m.includes('short')||m.includes('weak')))
    return 'كلمة المرور قصيرة أو ضعيفة. اختر كلمة مرور أطول (6 أحرف على الأقل).';
  if(m.includes('invalid login')||m.includes('invalid credentials'))
    return 'اسم المستخدم أو كلمة المرور غير صحيحة.';
  if(m.includes('email not confirmed')||m.includes('not confirmed'))
    return 'الحساب محتاج تفعيل من إدارة المنصة قبل الدخول. تواصل مع الأخصائي أو تابع كزائر.';
  if(m.includes('rate limit')||status===429)
    return 'محاولات كثيرة في وقت قصير. استنى شوية وحاول تاني.';
  return 'تعذر إتمام العملية الآن. حاول مرة أخرى، أو تابع كزائر.';
}
async function authRequest(path,payload){
  const r=await fetch(supaBase()+path,{method:'POST',headers:supaHeaders(),body:JSON.stringify(payload)});
  let data=null;try{data=await r.json()}catch(e){}
  return{r,data};
}
async function doUserSignup(){
  const username=document.getElementById('authUser').value.trim().toLowerCase();
  const password=document.getElementById('authPass').value;
  const recovery=(document.getElementById('authRecovery')?.value||'').trim();
  const msg=document.getElementById('authMsg');
  if(!validUsername(username)){msg.textContent='اسم المستخدم لازم يكون 3 إلى 30 حرفًا إنجليزيًا صغيرًا أو أرقامًا، ويبدأ بحرف أو رقم.';return}
  if(password.length<6){msg.textContent='كلمة المرور لازم تكون 6 أحرف على الأقل.';return}
  if(recovery&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recovery)){msg.textContent='البريد الاختياري شكله غير صحيح، صححه أو سيبه فاضي.';return}
  msg.textContent='جارٍ إنشاء الحساب…';
  try{
    const{r,data}=await authRequest('/auth/v1/signup',{email:usernameToEmail(username),password,
      data:{username,recovery_email:recovery||null}});
    if(!r.ok){msg.textContent=authErrorText(r.status,data);return}
    if(data&&data.access_token){localStorage.setItem('supaSession',JSON.stringify(data));renderAuth();home();
      setTimeout(()=>alert('تم إنشاء حسابك وتسجيل دخولك. نتائجك الجاية هتظهر في «نتائجي».'),50);return}
    // لا جلسة فورية: تأكيد البريد مفعّل في إعدادات Supabase
    msg.textContent='تم إنشاء الحساب، لكن الدخول محتاج تفعيل من إدارة المنصة أولًا. تابع كزائر دلوقتي أو تواصل مع الأخصائي.';
  }catch(e){msg.textContent='تعذر الاتصال الآن. حاول مرة أخرى، أو تابع كزائر.'}
}
async function doUserLogin(){
  const username=document.getElementById('authUser').value.trim().toLowerCase();
  const password=document.getElementById('authPass').value;
  const msg=document.getElementById('authMsg');
  if(!username||!password){msg.textContent='اكتب اسم المستخدم وكلمة المرور.';return}
  msg.textContent='جارٍ تسجيل الدخول…';
  try{
    const{r,data}=await authRequest('/auth/v1/token?grant_type=password',{email:usernameToEmail(username),password});
    if(!r.ok){msg.textContent=authErrorText(r.status,data);return}
    localStorage.setItem('supaSession',JSON.stringify(data));renderAuth();home();
  }catch(e){msg.textContent='تعذر الاتصال الآن. حاول مرة أخرى، أو تابع كزائر.'}
}
function userLogout(){localStorage.removeItem('supaSession');renderAuth();home()}
async function showMyResults(){
  const u=sessionUser();
  if(!u){showAuth();return}
  app.innerHTML='<div class="card"><h2>نتائجي</h2><p class="muted">جارٍ تحميل نتائجك…</p></div>';
  try{
    const rows=await supaFetch('/rest/v1/submissions?select=id,created_at,scale_title,total_score,max_score,pct,band,subscales,status&user_id=eq.'+u.id+'&order=created_at.desc&limit=100');
    app.innerHTML=`<div class="card"><h2>نتائجي</h2>
    <p class="muted">دي نتائج حسابك أنت بس (${esc(currentUsername()||'')}). النتيجة فرز أولي وليست تشخيصًا، والأخصائي معاز أحمد بيراجعها بسرية.</p>
    ${rows.map(x=>`<div class="card" style="margin:10px 0"><p><b>${esc(x.scale_title)}</b></p>
      <p class="muted">${x.pct}% · ${esc(x.band)} · الدرجة ${x.total_score} من ${x.max_score} · ${new Date(x.created_at).toLocaleString('ar-EG')} · الحالة: ${statusLabel(x.status)}</p>
      <p class="muted">${Object.entries(x.subscales||{}).map(([k,v])=>esc(k)+': '+v+'%').join(' · ')}</p></div>`).join('')||'<p>لسه ما عملتش مقاييس بحسابك. اعمل أول مقياس وهتظهر نتيجته هنا.</p>'}
    <button class="primary" onclick="home()">عمل مقياس جديد</button> <button onclick="showMyResults()">تحديث</button></div>`;
  }catch(e){
    app.innerHTML=`<div class="card"><h2>نتائجي</h2>
    <p class="muted">تعذر تحميل نتائجك الآن. ممكن تكون الجلسة انتهت أو ربط الحسابات لسه ما اتفعلش من إدارة المنصة. نتائجك اللي عملتها وصلت للأخصائي على أي حال.</p>
    <button class="primary" onclick="home()">عودة للمقاييس</button></div>`;
  }
}
function home(){const draft=JSON.parse(localStorage.getItem('draft')||'null');
app.innerHTML=`<section class="hero"><span class="badge">21 مقياس فرز أصلي</span><h1>افهم مؤشرات حالتك النفسية في دقائق</h1><p>مقاييس أصلية مستندة لمفاهيم DSM-5، بتصحيح تلقائي وتقرير فوري. النتيجة فرز أولي وليست تشخيصًا.</p><p><b>معاز أحمد</b>، أخصائي نفسي مرخص من الهيئة السعودية للتخصصات الصحية، يقدم خدماته أونلاين داخل مصر وخارجها.</p></section>
${draft?`<div class="card"><b>مقياس لم يكتمل:</b> ${esc(draft.title)} <button class="primary" onclick="resume()">استئناف</button> <button onclick="localStorage.removeItem('draft');home()">حذف</button></div>`:''}
<input type="search" id="q" placeholder="ابحث عن مقياس: توحد، قلق، ذهان..." oninput="renderList()">
<div class="chips">${cats.map(c=>`<button class="chip ${c===cat?'on':''}" onclick="cat='${c}';home()">${c}</button>`).join('')}</div><div class="grid" id="list"></div>`;renderList()}
function renderList(){const q=(document.getElementById('q')?.value||'').trim();const list=SCALES.filter(s=>(cat==='الكل'||s.cat===cat)&&(!q||s.title.includes(q)||s.cat.includes(q)));
document.getElementById('list').innerHTML=list.map(s=>`<article class="card"><span class="badge">${s.cat}</span><h3>${s.title}</h3><p class="muted">${s.aud} · ${s.time} · ${s.items.length} سؤالًا</p><button class="primary" onclick="start('${s.id}')">ابدأ المقياس</button></article>`).join('')||'<p>لا توجد نتائج.</p>'}
function start(id){cur=SCALES.find(s=>s.id===id);idx=0;ans=[];
app.innerHTML=`<div class="card"><h2>${cur.title}</h2><p>${cur.aud} · الإطار الزمني: ${cur.time}</p><p class="muted">أجب بصدق، لا توجد إجابة صحيحة أو خاطئة. النتيجة فرز أولي وليست تشخيصًا.</p><label>الاسم أو رمز الملف<input type="text" id="nm" autocomplete="off" value="${esc(currentUsername()||'')}"></label>${sessionUser()&&!isSpecialist()?'<p class="muted">أنت مسجل دخولك، نتيجتك هتتربط بحسابك وتظهر في «نتائجي».</p>':'<p class="muted">تقدر تعمل المقياس كزائر من غير حساب، أو <button type="button" class="link" onclick="showAuth()">تسجل دخولك</button> عشان ترجع لنتائجك.</p>'}<label>العمر<input type="number" id="age" min="1" max="120"></label><label>رقم الواتساب للتواصل<input type="tel" id="wa" dir="ltr" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx"></label><p class="muted">رقم الواتساب إلزامي عشان الأخصائي معاز أحمد يقدر يتواصل معاك بخصوص نتيجتك، وبيفضل سري ومش بيظهر لحد غيره. اكتبه بالصيغة المصرية (01...) أو الدولية (+كود الدولة).</p><p class="muted" id="waMsg"></p><label><input type="checkbox" id="consent"> ${supaOn()?'أوافق على إرسال نتيجتي وإجاباتي ورقم الواتساب إلى الأخصائي معاز أحمد لمراجعتها والتواصل معي بسرية':'أوافق على حفظ نتيجتي ورقم الواتساب على هذا الجهاز لمراجعة الأخصائي والتواصل معي'}</label><br><br><button class="primary" onclick="begin()">بدء الأسئلة</button> <button onclick="home()">رجوع</button></div>`}
function begin(){
  const waEl=document.getElementById('wa'),waMsg=document.getElementById('waMsg');
  const wa=normalizeWhatsapp(waEl?waEl.value:'');
  if(!wa){if(waMsg)waMsg.textContent='اكتب رقم واتساب صحيح للتواصل بخصوص نتيجتك: بالصيغة المصرية 01xxxxxxxxx أو الدولية +كود الدولة ثم الرقم (من 10 إلى 15 رقمًا).';
    if(waEl)waEl.focus();return}
  if(waMsg)waMsg.textContent='';
  if(!document.getElementById('consent').checked){alert('يلزم الموافقة أولًا');return}
  person={name:document.getElementById('nm').value.trim()||'بدون اسم',age:document.getElementById('age').value,whatsapp:wa};question()}
function resume(){const d=JSON.parse(localStorage.getItem('draft'));cur=SCALES.find(s=>s.id===d.id);idx=d.idx;ans=d.ans;person=d.person;question()}
function question(){const it=cur.items[idx];const pct=Math.round(idx/cur.items.length*100);
app.innerHTML=`<div class="card"><p class="muted">${cur.title} · سؤال ${idx+1} من ${cur.items.length}</p><div class="progress"><i style="width:${pct}%"></i></div><h2>${it.text}</h2>${cur.opts.map((o,i)=>`<button class="opt" onclick="answer(${i})">${o}</button>`).join('')}<button onclick="home()">حفظ وخروج</button></div>`}
function answer(v){ans[idx]=v;idx++;localStorage.setItem('draft',JSON.stringify({id:cur.id,title:cur.title,idx,ans,person}));idx<cur.items.length?question():report()}
function score(){let total=0,max=cur.items.length*3,subs={};cur.items.forEach((it,i)=>{let v=it.rev?3-ans[i]:ans[i];total+=v;subs[it.sub]=subs[it.sub]||{t:0,m:0};subs[it.sub].t+=v;subs[it.sub].m+=3});return{total,max,pct:Math.round(total/max*100),subs}}
function band(p){return p<25?'مؤشرات منخفضة':p<50?'مؤشرات خفيفة':p<75?'مؤشرات متوسطة':'مؤشرات مرتفعة'}
function report(){const r=score();localStorage.removeItem('draft');
const flags=cur.items.filter((it,i)=>ans[i]>=2&&/إيذاء نفسي|يؤذي نفسه|أصواتًا|يراقبني|عنف جسدي/.test(it.text));
const rec=r.pct<25?'حافظ على عاداتك الصحية وراقب أي تغير.':r.pct<50?'راقب المؤشرات وجرّب خطوات دعم ذاتي، واطلب استشارة إن استمرت أو أثرت على يومك.':r.pct<75?'يُنصح بحجز جلسة تقييم مع أخصائي نفسي لفهم الصورة كاملة ووضع خطة.':'يُنصح بطلب تقييم متخصص قريبًا وعدم الاعتماد على الفرز وحده.';
const subPct={};Object.entries(r.subs).forEach(([k,v])=>subPct[k]=Math.round(v.t/v.m*100));
const recObj={date:new Date().toISOString(),scale_id:cur.id,scale:cur.title,name:person.name,age:person.age,whatsapp:person.whatsapp||null,
  total:r.total,max:r.max,pct:r.pct,band:band(r.pct),subscales:subPct,answers:ans,safety_flags:flags.length};
const all=JSON.parse(localStorage.getItem('submissions')||'[]');all.unshift(recObj);localStorage.setItem('submissions',JSON.stringify(all));
if(supaOn()){sendToSupabase(recObj).then(()=>{const el=document.getElementById('sendStatus');
  if(el)el.innerHTML='✅ وصلت نتيجتك إلى الأخصائي بسرية، وستُراجع قريبًا إن شاء الله.'})
 .catch(()=>{const el=document.getElementById('sendStatus');
  if(el)el.innerHTML='⚠️ تعذر إرسال النتيجة الآن (مشكلة اتصال). نتيجتك محفوظة على جهازك، حاول مرة أخرى أو تواصل مع الأخصائي.'})}
app.innerHTML=`<div class="card"><p class="muted">تقرير فرز أولي · ${esc(person.name)}${person.age?' · '+esc(person.age)+' سنة':''}</p><h2>${cur.title}</h2><div class="gauge">${r.pct}%</div><p><b>${band(r.pct)}</b> · الدرجة ${r.total} من ${r.max}</p>
${Object.entries(r.subs).map(([k,v])=>`<p>${k}: ${Math.round(v.t/v.m*100)}%</p><div class="bar"><i style="width:${v.t/v.m*100}%"></i></div>`).join('')}
${flags.length?`<div class="alert"><b>تنبيه سلامة:</b> ظهرت مؤشرات تحتاج اهتمامًا فوريًا. إن كان هناك خطر على النفس أو الآخرين توجه لخدمات الطوارئ المحلية فورًا، واطلب تقييمًا متخصصًا عاجلًا${cur.id==='psychosis'?' لدى طبيب نفسي':''}.</div>`:''}
<div class="alert ok"><b>التوصية:</b> ${rec}</div><p class="muted">هذا التقرير فرز أولي أصلي مستند لمفاهيم DSM-5، وليس تشخيصًا. التأكيد يكون بمقابلة متخصصة.</p>
${supaOn()?'<p class="muted" id="sendStatus">جارٍ إرسال نتيجتك إلى الأخصائي بسرية…</p>':''}
<button class="primary" onclick="window.print()">طباعة / حفظ PDF</button> <button onclick="home()">عودة للمقاييس</button></div>`}
function showDashboard(){
  if(!supaOn()){ // وضع محلي: لا إعدادات Supabase بعد
    const all=JSON.parse(localStorage.getItem('submissions')||'[]');
    app.innerHTML=`<div class="card"><h2>لوحة الأخصائي المحلية</h2>
    <p class="muted">الربط بالخادم لم يُفعَّل بعد، فالنتائج محفوظة على هذا الجهاز فقط. العدد: ${all.length}</p>
    ${all.map((x,i)=>`<p><b>${esc(x.name)}</b> · ${esc(x.scale)} · ${x.pct}% ${esc(x.band)} · ${new Date(x.date).toLocaleString('ar-EG')}${x.whatsapp?' · واتساب: <span dir="ltr">'+esc(x.whatsapp)+'</span> '+(whatsappLink(x.whatsapp)?'<a class="waBtn" href="'+whatsappLink(x.whatsapp)+'" target="_blank" rel="noopener">واتساب</a>':''):''} <button onclick="delSub(${i})">حذف</button></p>`).join('')||'<p>لا توجد نتائج بعد.</p>'}
    <button onclick="exportSubs()">تصدير JSON</button> <button onclick="home()">رجوع</button></div>`;return}
  if(getSession()&&!isSpecialist()){
    app.innerHTML=`<div class="card"><h2>لوحة الأخصائي</h2>
    <p class="muted">أنت مسجل دخولك كمستخدم (${esc(currentUsername()||'')})، واللوحة دي خاصة بالأخصائي معاز أحمد بس. نتائجك تقدر تشوفها في «نتائجي».</p>
    <button class="primary" onclick="showMyResults()">نتائجي</button>
    <button onclick="userLogout()">تسجيل الخروج</button> <button onclick="home()">رجوع</button></div>`;return}
  if(!getSession()){ // تسجيل دخول الأخصائي
    app.innerHTML=`<div class="card"><h2>لوحة الأخصائي</h2>
    <p class="muted">سجل دخولك ببريدك المهني لعرض نتائج العملاء وإدارتها.</p>
    <label>البريد الإلكتروني<input type="email" id="loginEmail" autocomplete="username" dir="ltr"></label>
    <label>كلمة المرور<input type="password" id="loginPass" autocomplete="current-password" dir="ltr"></label>
    <p class="muted" id="loginMsg"></p>
    <button class="primary" onclick="doLogin()">تسجيل الدخول</button> <button onclick="home()">رجوع</button></div>`;return}
  loadRemoteDashboard();
}
async function doLogin(){
  const email=document.getElementById('loginEmail').value.trim();
  const password=document.getElementById('loginPass').value;
  const msg=document.getElementById('loginMsg');msg.textContent='جارٍ تسجيل الدخول…';
  try{
    const r=await fetch(supaBase()+'/auth/v1/token?grant_type=password',{method:'POST',
      headers:supaHeaders(),body:JSON.stringify({email,password})});
    if(!r.ok)throw new Error('login '+r.status);
    localStorage.setItem('supaSession',JSON.stringify(await r.json()));renderAuth();
    loadRemoteDashboard();
  }catch(e){msg.textContent='تعذر تسجيل الدخول. تأكد من البريد وكلمة المرور.'}
}
function doLogout(){localStorage.removeItem('supaSession');renderAuth();showDashboard()}
let remoteSubs=[],dashFilter='all';
async function loadRemoteDashboard(){
  app.innerHTML='<div class="card"><h2>لوحة الأخصائي</h2><p class="muted">جارٍ تحميل النتائج…</p></div>';
  try{
    remoteSubs=await supaFetch('/rest/v1/submissions?select=*&order=created_at.desc&limit=200');
    renderRemoteDashboard();
  }catch(e){
    app.innerHTML=`<div class="card"><h2>لوحة الأخصائي</h2>
    <p class="muted">تعذر تحميل النتائج. قد تكون الجلسة انتهت أو الإعدادات غير مكتملة.</p>
    <button class="primary" onclick="doLogout()">تسجيل الدخول من جديد</button> <button onclick="home()">رجوع</button></div>`;
  }
}
function statusLabel(s){return s==='new'?'جديدة':s==='reviewed'?'تمت مراجعتها':'مؤرشفة'}
function renderRemoteDashboard(){
  const counts={all:remoteSubs.length,
    new:remoteSubs.filter(x=>x.status==='new').length,
    reviewed:remoteSubs.filter(x=>x.status==='reviewed').length,
    archived:remoteSubs.filter(x=>x.status==='archived').length};
  const q=(document.getElementById('dashQ')?.value||'').trim();
  const list=remoteSubs.filter(x=>(dashFilter==='all'||x.status===dashFilter)&&
    (!q||x.client_name.includes(q)||x.scale_title.includes(q)||(!!q.replace(/[^0-9]/g,'')&&(rowWhatsapp(x)||'').replace(/[^0-9]/g,'').includes(q.replace(/[^0-9]/g,'')))));
  app.innerHTML=`<div class="card"><h2>لوحة الأخصائي</h2>
  <p class="muted">إجمالي النتائج: ${counts.all} · جديدة: ${counts.new} · تمت مراجعتها: ${counts.reviewed} · مؤرشفة: ${counts.archived}</p>
  <input type="search" id="dashQ" placeholder="ابحث بالاسم أو المقياس أو رقم الواتساب" value="${esc(q)}" oninput="renderRemoteDashboard()">
  <div class="chips">${[['all','الكل'],['new','جديدة'],['reviewed','تمت مراجعتها'],['archived','مؤرشفة']]
    .map(([k,v])=>`<button class="chip ${dashFilter===k?'on':''}" onclick="dashFilter='${k}';renderRemoteDashboard()">${v}</button>`).join('')}</div>
  ${list.map(x=>`<div class="card" style="margin:10px 0">
    <p><b>${esc(x.client_name)}</b>${x.username?' · حساب: '+esc(x.username):''}${x.age?' · '+x.age+' سنة':''} · ${esc(x.scale_title)}</p>
    <p class="muted">${x.pct}% · ${esc(x.band)} · الدرجة ${x.total_score} من ${x.max_score} ·
    ${new Date(x.created_at).toLocaleString('ar-EG')} · الحالة: ${statusLabel(x.status)}
    ${x.safety_flags>0?' · ⚠️ تنبيهات سلامة: '+x.safety_flags:''}</p>
    <p class="muted">${Object.entries(x.subscales||{}).map(([k,v])=>esc(k)+': '+v+'%').join(' · ')}</p>
    ${rowWhatsapp(x)?`<p>رقم الواتساب: <span dir="ltr">${esc(rowWhatsapp(x))}</span> ${whatsappLink(rowWhatsapp(x))?`<a class="waBtn" href="${whatsappLink(rowWhatsapp(x))}" target="_blank" rel="noopener">واتساب</a>`:''}</p>`:'<p class="muted">رقم الواتساب: غير محفوظ (نتيجة قبل تفعيل حقل الواتساب)</p>'}
    <label>ملاحظات الأخصائي<textarea id="notes-${x.id}" rows="2">${esc(x.specialist_notes||'')}</textarea></label>
    <button onclick="saveNotes('${x.id}')">حفظ الملاحظات</button>
    ${x.status!=='reviewed'?`<button onclick="setStatus('${x.id}','reviewed')">تمت المراجعة</button>`:''}
    ${x.status!=='archived'?`<button onclick="setStatus('${x.id}','archived')">أرشفة</button>`:''}
    <button onclick="delRemote('${x.id}')">حذف</button></div>`).join('')||'<p>لا توجد نتائج مطابقة.</p>'}
  <button onclick="exportRemote()">تصدير JSON</button>
  <button onclick="loadRemoteDashboard()">تحديث</button>
  <button onclick="doLogout()">تسجيل الخروج</button> <button onclick="home()">رجوع</button></div>`;
  const inp=document.getElementById('dashQ');if(q&&inp){inp.focus();inp.setSelectionRange(q.length,q.length)}
}
async function setStatus(id,status){
  try{await supaFetch('/rest/v1/submissions?id=eq.'+id,{method:'PATCH',
    headers:{Prefer:'return=minimal'},body:JSON.stringify({status})});
    const x=remoteSubs.find(s=>s.id===id);if(x)x.status=status;renderRemoteDashboard();
  }catch(e){alert('تعذر تحديث الحالة')}
}
async function saveNotes(id){
  const notes=document.getElementById('notes-'+id).value;
  try{await supaFetch('/rest/v1/submissions?id=eq.'+id,{method:'PATCH',
    headers:{Prefer:'return=minimal'},body:JSON.stringify({specialist_notes:notes})});
    const x=remoteSubs.find(s=>s.id===id);if(x)x.specialist_notes=notes;alert('حُفظت الملاحظات');
  }catch(e){alert('تعذر حفظ الملاحظات')}
}
async function delRemote(id){
  if(!confirm('حذف هذه النتيجة نهائيًا؟'))return;
  try{await supaFetch('/rest/v1/submissions?id=eq.'+id,{method:'DELETE'});
    remoteSubs=remoteSubs.filter(s=>s.id!==id);renderRemoteDashboard();
  }catch(e){alert('تعذر الحذف')}
}
function exportRemote(){const b=new Blob([JSON.stringify(remoteSubs,null,2)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='psych-scales-results.json';a.click()}
function delSub(i){const a=JSON.parse(localStorage.getItem('submissions')||'[]');a.splice(i,1);localStorage.setItem('submissions',JSON.stringify(a));showDashboard()}
function exportSubs(){const b=new Blob([localStorage.getItem('submissions')||'[]'],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='psych-scales-results.json';a.click()}
let deferred;addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;document.getElementById('installBtn').hidden=false});
document.getElementById('installBtn').onclick=async()=>{if(deferred){deferred.prompt();await deferred.userChoice}else alert('من قائمة المتصفح اختر: إضافة إلى الشاشة الرئيسية / تثبيت التطبيق')};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
renderAuth();home();
