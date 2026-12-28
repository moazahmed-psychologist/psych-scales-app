const app=document.getElementById('app');let cat='الكل',cur=null,idx=0,ans=[],person={};
const cats=['الكل',...new Set(SCALES.map(s=>s.cat))];
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function home(){const draft=JSON.parse(localStorage.getItem('draft')||'null');
app.innerHTML=`<section class="hero"><span class="badge">21 مقياس فرز أصلي</span><h1>افهم مؤشرات حالتك النفسية في دقائق</h1><p>مقاييس أصلية مستندة لمفاهيم DSM-5، بتصحيح تلقائي وتقرير فوري. النتيجة فرز أولي وليست تشخيصًا.</p><p><b>معاز أحمد</b>، أخصائي نفسي مرخص من الهيئة السعودية للتخصصات الصحية، يقدم خدماته أونلاين داخل مصر وخارجها.</p></section>
${draft?`<div class="card"><b>مقياس لم يكتمل:</b> ${esc(draft.title)} <button class="primary" onclick="resume()">استئناف</button> <button onclick="localStorage.removeItem('draft');home()">حذف</button></div>`:''}
<input type="search" id="q" placeholder="ابحث عن مقياس: توحد، قلق، ذهان..." oninput="renderList()">
<div class="chips">${cats.map(c=>`<button class="chip ${c===cat?'on':''}" onclick="cat='${c}';home()">${c}</button>`).join('')}</div><div class="grid" id="list"></div>`;renderList()}
function renderList(){const q=(document.getElementById('q')?.value||'').trim();const list=SCALES.filter(s=>(cat==='الكل'||s.cat===cat)&&(!q||s.title.includes(q)||s.cat.includes(q)));
document.getElementById('list').innerHTML=list.map(s=>`<article class="card"><span class="badge">${s.cat}</span><h3>${s.title}</h3><p class="muted">${s.aud} · ${s.time} · ${s.items.length} سؤالًا</p><button class="primary" onclick="start('${s.id}')">ابدأ المقياس</button></article>`).join('')||'<p>لا توجد نتائج.</p>'}
function start(id){cur=SCALES.find(s=>s.id===id);idx=0;ans=[];
app.innerHTML=`<div class="card"><h2>${cur.title}</h2><p>${cur.aud} · الإطار الزمني: ${cur.time}</p><p class="muted">أجب بصدق، لا توجد إجابة صحيحة أو خاطئة. النتيجة فرز أولي وليست تشخيصًا.</p><label>الاسم أو رمز الملف<input type="text" id="nm" autocomplete="off"></label><label>العمر<input type="number" id="age" min="1" max="120"></label><label><input type="checkbox" id="consent"> أوافق على حفظ نتيجتي على هذا الجهاز لمراجعة الأخصائي</label><br><br><button class="primary" onclick="begin()">بدء الأسئلة</button> <button onclick="home()">رجوع</button></div>`}
function begin(){if(!document.getElementById('consent').checked){alert('يلزم الموافقة أولًا');return}person={name:document.getElementById('nm').value.trim()||'بدون اسم',age:document.getElementById('age').value};question()}
function resume(){const d=JSON.parse(localStorage.getItem('draft'));cur=SCALES.find(s=>s.id===d.id);idx=d.idx;ans=d.ans;person=d.person;question()}
function question(){const it=cur.items[idx];const pct=Math.round(idx/cur.items.length*100);
app.innerHTML=`<div class="card"><p class="muted">${cur.title} · سؤال ${idx+1} من ${cur.items.length}</p><div class="progress"><i style="width:${pct}%"></i></div><h2>${it.text}</h2>${cur.opts.map((o,i)=>`<button class="opt" onclick="answer(${i})">${o}</button>`).join('')}<button onclick="home()">حفظ وخروج</button></div>`}
function answer(v){ans[idx]=v;idx++;localStorage.setItem('draft',JSON.stringify({id:cur.id,title:cur.title,idx,ans,person}));idx<cur.items.length?question():report()}
function score(){let total=0,max=cur.items.length*3,subs={};cur.items.forEach((it,i)=>{let v=it.rev?3-ans[i]:ans[i];total+=v;subs[it.sub]=subs[it.sub]||{t:0,m:0};subs[it.sub].t+=v;subs[it.sub].m+=3});return{total,max,pct:Math.round(total/max*100),subs}}
function band(p){return p<25?'مؤشرات منخفضة':p<50?'مؤشرات خفيفة':p<75?'مؤشرات متوسطة':'مؤشرات مرتفعة'}
function report(){const r=score();localStorage.removeItem('draft');
const flags=cur.items.filter((it,i)=>ans[i]>=2&&/إيذاء نفسي|يؤذي نفسه|أصواتًا|يراقبني|عنف جسدي/.test(it.text));
const rec=r.pct<25?'حافظ على عاداتك الصحية وراقب أي تغير.':r.pct<50?'راقب المؤشرات وجرّب خطوات دعم ذاتي، واطلب استشارة إن استمرت أو أثرت على يومك.':r.pct<75?'يُنصح بحجز جلسة تقييم مع أخصائي نفسي لفهم الصورة كاملة ووضع خطة.':'يُنصح بطلب تقييم متخصص قريبًا وعدم الاعتماد على الفرز وحده.';
const recObj={date:new Date().toISOString(),scale:cur.title,name:person.name,age:person.age,pct:r.pct,band:band(r.pct),answers:ans};
const all=JSON.parse(localStorage.getItem('submissions')||'[]');all.unshift(recObj);localStorage.setItem('submissions',JSON.stringify(all));
app.innerHTML=`<div class="card"><p class="muted">تقرير فرز أولي · ${esc(person.name)}${person.age?' · '+esc(person.age)+' سنة':''}</p><h2>${cur.title}</h2><div class="gauge">${r.pct}%</div><p><b>${band(r.pct)}</b> · الدرجة ${r.total} من ${r.max}</p>
${Object.entries(r.subs).map(([k,v])=>`<p>${k}: ${Math.round(v.t/v.m*100)}%</p><div class="bar"><i style="width:${v.t/v.m*100}%"></i></div>`).join('')}
${flags.length?`<div class="alert"><b>تنبيه سلامة:</b> ظهرت مؤشرات تحتاج اهتمامًا فوريًا. إن كان هناك خطر على النفس أو الآخرين توجه لخدمات الطوارئ المحلية فورًا، واطلب تقييمًا متخصصًا عاجلًا${cur.id==='psychosis'?' لدى طبيب نفسي':''}.</div>`:''}
<div class="alert ok"><b>التوصية:</b> ${rec}</div><p class="muted">هذا التقرير فرز أولي أصلي مستند لمفاهيم DSM-5، وليس تشخيصًا. التأكيد يكون بمقابلة متخصصة.</p>
<button class="primary" onclick="window.print()">طباعة / حفظ PDF</button> <button onclick="home()">عودة للمقاييس</button></div>`}
function showDashboard(){const all=JSON.parse(localStorage.getItem('submissions')||'[]');
app.innerHTML=`<div class="card"><h2>لوحة الأخصائي المحلية</h2><p class="muted">النتائج محفوظة على هذا الجهاز فقط في النسخة الحالية، وقابلة للربط بخادم لاحقًا. العدد: ${all.length}</p>${all.map((x,i)=>`<p><b>${esc(x.name)}</b> · ${esc(x.scale)} · ${x.pct}% ${esc(x.band)} · ${new Date(x.date).toLocaleString('ar-EG')} <button onclick="delSub(${i})">حذف</button></p>`).join('')||'<p>لا توجد نتائج بعد.</p>'}<button onclick="exportSubs()">تصدير JSON</button> <button onclick="home()">رجوع</button></div>`}
function delSub(i){const a=JSON.parse(localStorage.getItem('submissions')||'[]');a.splice(i,1);localStorage.setItem('submissions',JSON.stringify(a));showDashboard()}
function exportSubs(){const b=new Blob([localStorage.getItem('submissions')||'[]'],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='psych-scales-results.json';a.click()}
let deferred;addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;document.getElementById('installBtn').hidden=false});
document.getElementById('installBtn').onclick=async()=>{if(deferred){deferred.prompt();await deferred.userChoice}else alert('من قائمة المتصفح اختر: إضافة إلى الشاشة الرئيسية / تثبيت التطبيق')};
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
home();
