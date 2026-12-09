const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const names={Fajr:"الفجر",Sunrise:"الشروق",Dhuhr:"الظهر",Asr:"العصر",Maghrib:"المغرب",Isha:"العشاء"};
let coords=null,timings=null,currentKind="morning",deferredPrompt=null;
const stored=JSON.parse(localStorage.getItem("noor-settings")||"{}");
$("#method").value=stored.method||"3";$("#asr").value=stored.asr||"0";
function saveSettings(){localStorage.setItem("noor-settings",JSON.stringify({method:$("#method").value,asr:$("#asr").value,coords}));}
function dateKey(){return new Date().toLocaleDateString("en-CA")}
function dateLabels(){const d=new Date();$("#gregorian").textContent=new Intl.DateTimeFormat("ar",{dateStyle:"medium"}).format(d);try{$("#hijri").textContent=new Intl.DateTimeFormat("ar-SA-u-ca-islamic",{day:"numeric",month:"long",year:"numeric"}).format(d)}catch{}}
dateLabels();
$$(".tab").forEach(b=>b.onclick=()=>{$$(".tab,.panel").forEach(x=>x.classList.remove("active"));b.classList.add("active");$("#"+b.dataset.tab).classList.add("active")});
async function loadPrayer(lat,lon,label){
 coords={lat,lon,label};saveSettings();$("#locationLabel").textContent="الموقع: "+label;$("#prayerList").innerHTML='<div class="loading">جارٍ جلب مواقيت الصلاة…</div>';
 try{const url="https://api.aladhan.com/v1/timings/"+Math.floor(Date.now()/1000)+"?latitude="+lat+"&longitude="+lon+"&method="+$("#method").value+"&school="+$("#asr").value;
 const r=await fetch(url);if(!r.ok)throw Error("network");const j=await r.json();if(j.code!==200)throw Error("api");
 timings=j.data.timings;localStorage.setItem("noor-last-times",JSON.stringify({timings,date:new Date().toDateString(),label,lat,lon}));renderPrayer();startCountdown();
 }catch(e){const cached=JSON.parse(localStorage.getItem("noor-last-times")||"null");if(cached){timings=cached.timings;$("#prayerList").innerHTML='<p class="hint">تعذر الاتصال؛ نعرض آخر مواقيت محفوظة ('+cached.date+'). اتصل بالإنترنت للتحديث.</p>';renderPrayer()}else $("#prayerList").innerHTML='<p class="hint">تعذر جلب المواقيت. تحقق من الاتصال أو اختر مدينة.</p>'}
}
function renderPrayer(){if(!timings)return;const order=["Fajr","Sunrise","Dhuhr","Asr","Maghrib","Isha"];$("#prayerList").innerHTML=order.map(k=>'<div class="prayer-item" data-key="'+k+'"><span>'+names[k]+'</span><b>'+cleanTime(timings[k])+'</b></div>').join("")}
function cleanTime(t){return (t||"—").split(" ")[0]}
function nextPrayer(){if(!timings)return null;const order=["Fajr","Dhuhr","Asr","Maghrib","Isha"],now=new Date();for(const k of order){const p=cleanTime(timings[k]).split(":").map(Number),d=new Date();d.setHours(p[0],p[1],0,0);if(d>now)return {k,d}}const p=cleanTime(timings.Fajr).split(":").map(Number),d=new Date();d.setDate(d.getDate()+1);d.setHours(p[0],p[1],0,0);return {k:"Fajr",d}}
function startCountdown(){function tick(){const n=nextPrayer();if(!n)return;$("#nextName").textContent=names[n.k];$("#nextTime").textContent="موعدها "+cleanTime(timings[n.k]);const ms=n.d-new Date(),hh=Math.floor(ms/36e5),mm=Math.floor(ms%36e5/6e4),ss=Math.floor(ms%6e4/1e3);$("#countdown").textContent=[hh,mm,ss].map(x=>String(x).padStart(2,"0")).join(":");$$(".prayer-item").forEach(x=>x.classList.toggle("next",x.dataset.key===n.k))}tick();clearInterval(window.noorTimer);window.noorTimer=setInterval(tick,1000)}
function locate(){if(navigator.geolocation){navigator.geolocation.getCurrentPosition(p=>loadPrayer(p.coords.latitude,p.coords.longitude,"موقعك الحالي"),()=>{$("#locationLabel").textContent="لم يُسمح بالوصول للموقع؛ أدخل مدينتك أدناه."},{enableHighAccuracy:false,timeout:10000,maximumAge:3600000})}else $("#locationLabel").textContent="المتصفح لا يدعم تحديد الموقع؛ أدخل مدينتك."}
async function citySearch(city){$("#locationLabel").textContent="جارٍ البحث عن المدينة…";try{const u="https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q="+encodeURIComponent(city),r=await fetch(u,{headers:{"Accept-Language":"ar"}}),a=await r.json();if(!a.length)throw Error();await loadPrayer(Number(a[0].lat),Number(a[0].lon),a[0].display_name.split(",").slice(0,2).join(","))}catch{$("#locationLabel").textContent="لم نعثر على المدينة. جرّب كتابة المدينة مع الدولة."}}
$("#cityBtn").onclick=()=>{const v=$("#cityInput").value.trim();if(v)citySearch(v)};
$("#refresh").onclick=()=>coords?loadPrayer(coords.lat,coords.lon,coords.label):locate();
$("#method").onchange=()=>{saveSettings();if(coords)loadPrayer(coords.lat,coords.lon,coords.label)};
$("#asr").onchange=()=>{saveSettings();if(coords)loadPrayer(coords.lat,coords.lon,coords.label)};
if(stored.coords){coords=stored.coords;loadPrayer(coords.lat,coords.lon,coords.label)}else locate();

let count=Number(localStorage.getItem("noor-tasbih")||0),phrase="سبحان الله";$("#counter").textContent=count;
function add(){count++;$("#counter").textContent=count;localStorage.setItem("noor-tasbih",count)}
$("#bead").onclick=add;$("#resetTasbih").onclick=()=>{if(confirm("هل تريد تصفير عداد التسبيح؟")){count=0;$("#counter").textContent=0;localStorage.setItem("noor-tasbih",0)}};
$$("[data-phrase]").forEach(b=>b.onclick=()=>{phrase=b.dataset.phrase;$("#phrase").textContent=phrase});

const adhkar={
morning:[
["أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ. رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ.","مرة واحدة","مسلم",1],
["اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ.","مرة واحدة","أبو داود والترمذي",1],
["سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.","100 مرة","مسلم",100],
["قُلْ هُوَ اللَّهُ أَحَدٌ، قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ، قُلْ أَعُوذُ بِرَبِّ النَّاسِ.","كل سورة 3 مرات","أبو داود والترمذي",3],
["اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ.","مرة واحدة","أبو داود",1]
],
evening:[
["أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.","مرة واحدة","مسلم",1],
["اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ.","مرة واحدة","أبو داود والترمذي",1],
["سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.","100 مرة","مسلم",100],
["قُلْ هُوَ اللَّهُ أَحَدٌ، قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ، قُلْ أَعُوذُ بِرَبِّ النَّاسِ.","كل سورة 3 مرات","أبو داود والترمذي",3],
["أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.","3 مرات","مسلم",3]
],
prayer:[
["أَسْتَغْفِرُ اللَّهَ.","3 مرات","مسلم",3],
["اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ.","مرة واحدة","مسلم",1],
["سُبْحَانَ اللَّهِ.","33 مرة","مسلم",33],
["الْحَمْدُ لِلَّهِ.","33 مرة","مسلم",33],
["اللَّهُ أَكْبَرُ.","33 مرة","مسلم",33],
["لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.","مرة واحدة لإتمام المئة","مسلم",1],
["آيَةُ الْكُرْسِيِّ: اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ...","مرة واحدة","النسائي في عمل اليوم والليلة",1]
]};
let prayerSession="Fajr";
const sessionSelect=$("#prayerSession");
if(sessionSelect)sessionSelect.onchange=()=>{prayerSession=sessionSelect.value;renderAdhkar()};
function adhkarSessionKey(){return "noor-adhkar-progress-"+dateKey()+"-"+currentKind+(currentKind==="prayer"?"-"+prayerSession:"")}
function getProgress(){
 const raw=JSON.parse(localStorage.getItem(adhkarSessionKey())||"{}");
 // Migrate counts saved by the previous version without losing progress.
 return raw&&raw.counts&&raw.done?raw:{counts:raw||{},done:{}};
}
function setProgress(p){localStorage.setItem(adhkarSessionKey(),JSON.stringify(p))}
function renderAdhkar(){
 const arr=adhkar[currentKind],progress=getProgress();
 const doneCount=arr.reduce((n,_,i)=>n+(progress.done[i]?1:0),0);
 const prayerMode=currentKind==="prayer";
 const activeIndex=prayerMode?arr.findIndex((_,i)=>!progress.done[i]):-1;
 const indices=prayerMode?(activeIndex<0?[]:[activeIndex]):arr.map((_,i)=>i);
 if(prayerMode){
  const allDone=activeIndex<0;
  $("#adhkarList").innerHTML='<div class="stage-head"><span>مراحل أذكار الصلاة</span><strong>'+(allDone?arr.length:activeIndex+1)+' / '+arr.length+'</strong><div class="stage-track"><span style="width:'+Math.round(doneCount/arr.length*100)+'%"></span></div><small>'+doneCount+' من '+arr.length+' مراحل مكتملة</small></div>'+(allDone?'<article class="stage-finished"><strong>أتممت أذكار هذه الصلاة</strong><p>تقبّل الله منك، يمكنك اختيار صلاة أخرى لبدء جلسة جديدة.</p></article>':renderDhikrCard(activeIndex,arr[activeIndex],progress,true));
 }else{
  $("#adhkarList").innerHTML=indices.map(i=>renderDhikrCard(i,arr[i],progress,false)).join("");
 }
 $$(".dhikr-bead").forEach(b=>b.onclick=()=>{
  const i=Number(b.dataset.i),p=getProgress(),target=arr[i][3]||1;
  if(p.done[i]||Number(p.counts[i]||0)>=target)return;
  p.counts[i]=Math.min(target,Number(p.counts[i]||0)+1);setProgress(p);renderAdhkar();
 });
 $$(".dhikr-complete").forEach(b=>b.onclick=()=>{
  const i=Number(b.dataset.complete),p=getProgress(),target=arr[i][3]||1;
  if(p.done[i]||Number(p.counts[i]||0)<target)return;
  p.done[i]=true;setProgress(p);renderAdhkar();
 });
}
function renderDhikrCard(i,x,progress,stage){
 const target=x[3]||1,n=Math.min(Number(progress.counts[i]||0),target),done=Boolean(progress.done[i]),countReached=n>=target;
 return '<article class="dhikr '+(done?'is-complete':'')+(stage?' dhikr-stage':'')+'"><p>'+x[0]+'</p><span class="source">المصدر: '+x[2]+'</span><div class="dhikr-counter"><div class="dhikr-count"><strong>'+n+'</strong><span> / '+target+'</span><small>العدد المطلوب: '+x[1]+'</small></div>'+(done?'<div class="dhikr-locked">تم الإنجاز ✓</div>':'<button class="dhikr-bead" data-i="'+i+'" '+(countReached?'disabled':'')+' aria-label="السبحة: زيادة عدّ الذكر"><span class="bead-mark">●</span><b>'+(countReached?'اكتمل العد':'سبّح')+'</b><small>اضغط للعدّ</small></button>')+'</div><div class="dhikr-progress"><span style="width:'+Math.round(n/target*100)+'%"></span></div><div class="dhikr-bottom"><small>'+(done?'تم تثبيت الإنجاز':countReached?'اكتمل العدد؛ ثبّت الإنجاز للانتقال':'استخدم السبحة لإتمام العدد')+'</small><button type="button" class="dhikr-speak ghost" data-speak="'+i+'">استمع للذكر</button>'+(done?'<span class="locked-status done">منجز ✓</span>':'<button class="dhikr-complete" data-complete="'+i+'" '+(!countReached?'disabled':'')+'>'+(countReached?(stage?'إنهاء المرحلة والانتقال':'تأكيد الإنجاز'):'أكمل العد أولاً')+'</button>')+'</div></article>';
}
$$("[data-kind]").forEach(b=>b.onclick=()=>{$$("[data-kind]").forEach(x=>x.classList.remove("active"));b.classList.add("active");currentKind=b.dataset.kind;if(sessionSelect)sessionSelect.hidden=currentKind!=="prayer";renderAdhkar()});
if(sessionSelect)sessionSelect.hidden=true;
renderAdhkar();

const reminderDefaults={morning:"07:00",evening:"17:00",enabledMorning:true,enabledEvening:true};
let reminderSettings=Object.assign({},reminderDefaults,JSON.parse(localStorage.getItem("noor-reminders")||"{}"));
$("#morningReminderTime").value=reminderSettings.morning;$("#eveningReminderTime").value=reminderSettings.evening;
$("#morningReminderEnabled").checked=reminderSettings.enabledMorning;$("#eveningReminderEnabled").checked=reminderSettings.enabledEvening;
function saveReminders(){reminderSettings={morning:$("#morningReminderTime").value,evening:$("#eveningReminderTime").value,enabledMorning:$("#morningReminderEnabled").checked,enabledEvening:$("#eveningReminderEnabled").checked};localStorage.setItem("noor-reminders",JSON.stringify(reminderSettings));}
["morningReminderTime","eveningReminderTime","morningReminderEnabled","eveningReminderEnabled"].forEach(id=>$("#"+id).addEventListener("change",saveReminders));
$("#enableNotifications").onclick=async()=>{if(!("Notification"in window)){alert("هذا المتصفح لا يدعم إشعارات الويب.");return}if(!("serviceWorker"in navigator)){alert("الإشعارات غير متاحة في هذا المتصفح.");return}const permission=await Notification.requestPermission();$("#notificationStatus").textContent=permission==="granted"?"الإشعارات مفعّلة على هذا الجهاز.":"لم يتم السماح بالإشعارات.";if(permission==="granted"){const reg=await navigator.serviceWorker.ready;reg.showNotification("نور",{body:"تم تفعيل تذكيرات الأذكار. ستعمل التذكيرات عندما يكون التطبيق مفتوحاً.",icon:"./icon.svg",tag:"noor-enabled"})}};
async function checkReminders(){if(!("Notification"in window)||Notification.permission!=="granted"||!("serviceWorker"in navigator))return;const now=new Date(),hhmm=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0"),key=dateKey();for(const item of [{kind:"morning",time:reminderSettings.morning,enabled:reminderSettings.enabledMorning,label:"حان وقت أذكار الصباح"},{kind:"evening",time:reminderSettings.evening,enabled:reminderSettings.enabledEvening,label:"حان وقت أذكار المساء"}]){const sent="noor-reminder-sent-"+key+"-"+item.kind;if(item.enabled&&item.time===hhmm&&!localStorage.getItem(sent)){localStorage.setItem(sent,"1");const reg=await navigator.serviceWorker.ready;reg.showNotification("نور – تذكير بالذكر",{body:item.label+"، افتح التطبيق لقراءتها.",icon:"./icon.svg",tag:"noor-"+item.kind})}}}
setInterval(checkReminders,20000);checkReminders();

window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("#installBtn").hidden=false});
$("#installBtn").onclick=async()=>{if(deferredPrompt){deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("#installBtn").hidden=true}else alert("من قائمة المتصفح اختر: إضافة إلى الشاشة الرئيسية")};
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));


// ===== Audio features (stream-only Quran + lightweight local tones) =====
const QURAN_AUDIO_API="https://way2quran.com/api/public/v1";
let audioCatalog=[],audioSurahs=[],audioReciterDetails={},audioReady=false,audioBusy=false;
const audioPlayer=$("#quranPlayer"),audioReciterSelect=$("#audioReciter"),audioSurahSelect=$("#audioSurah");
let tapSoundEnabled=localStorage.getItem("noor-tap-sound")==="1";
let prayerSoundEnabled=localStorage.getItem("noor-prayer-sound")==="1";
$("#tapSoundEnabled").checked=tapSoundEnabled;$("#prayerSoundEnabled").checked=prayerSoundEnabled;
function playLocalTone(kind="tap"){
 if(kind==="tap"&&!tapSoundEnabled)return;
 const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;
 try{
  const ctx=new Ctx(),now=ctx.currentTime;
  const notes=kind==="complete"?[660,880]:kind==="prayer"?[523,659,784]:[720];
  notes.forEach((hz,i)=>{const osc=ctx.createOscillator(),gain=ctx.createGain(),start=now+i*.13;osc.type="sine";osc.frequency.value=hz;gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(kind==="prayer"?.12:.045,start+.02);gain.gain.exponentialRampToValueAtTime(.0001,start+.18);osc.connect(gain);gain.connect(ctx.destination);osc.start(start);osc.stop(start+.2)});
  setTimeout(()=>ctx.close(),1000);
 }catch{}
}
function saveAudioOptions(){tapSoundEnabled=$("#tapSoundEnabled").checked;prayerSoundEnabled=$("#prayerSoundEnabled").checked;localStorage.setItem("noor-tap-sound",tapSoundEnabled?"1":"0");localStorage.setItem("noor-prayer-sound",prayerSoundEnabled?"1":"0")}
$("#tapSoundEnabled").onchange=saveAudioOptions;$("#prayerSoundEnabled").onchange=saveAudioOptions;
$("#testSound").onclick=()=>playLocalTone("complete");
async function audioApi(path){
 const r=await fetch(QURAN_AUDIO_API+path);if(!r.ok)throw Error("تعذر الاتصال بمكتبة التلاوات");
 const body=await r.json();if(body.status!=="success")throw Error(body.message||"تعذر تحميل بيانات الصوت");
 return body.data;
}
function saveAudioCache(){try{localStorage.setItem("noor-audio-catalog",JSON.stringify({saved:Date.now(),reciters:audioCatalog,surahs:audioSurahs,details:audioReciterDetails}))}catch{}}
async function loadAudioCatalog(){
 if(audioReady)return;
 $("#audioStatus").textContent="جارٍ تحميل أسماء القراء والسور…";
 try{
  const cached=JSON.parse(localStorage.getItem("noor-audio-catalog")||"null");
  if(cached&&Date.now()-cached.saved<30*86400000){audioCatalog=cached.reciters||[];audioSurahs=cached.surahs||[];audioReciterDetails=cached.details||{}}
  else{
   const [idris,yasser,surahs]=await Promise.all([
    audioApi("/reciters?q=Idris%20Abkar"),
    audioApi("/reciters?q=Yasser%20Al%20Dosary"),
    audioApi("/surahs")
   ]);
   const all=[...(Array.isArray(idris)?idris:[]),...(Array.isArray(yasser)?yasser:[])];
   audioCatalog=all.filter((x,i,a)=>a.findIndex(y=>y.slug===x.slug)===i);
   audioSurahs=Array.isArray(surahs)?surahs:[];
   if(!audioCatalog.length)throw Error("لم نعثر على القراء المطلوبين في المصدر الصوتي");
   saveAudioCache();
  }
  audioReciterSelect.innerHTML=audioCatalog.map(r=>'<option value="'+r.slug+'">'+(r.nameAr||r.nameEn)+'</option>').join("");
  audioSurahSelect.innerHTML=audioSurahs.map(s=>'<option value="'+s.number+'">'+s.nameAr+'</option>').join("");
  audioReady=true;await loadSelectedReciter();
  $("#audioStatus").textContent="اختر القارئ والسورة ثم اضغط تشغيل. يعمل الاستماع عبر الإنترنت.";
 }catch(e){$("#audioStatus").textContent=(e.message||"تعذر تحميل المكتبة")+". تحقق من الاتصال ثم أعد فتح القسم."}
}
async function loadSelectedReciter(){
 const slug=audioReciterSelect.value;if(!slug)return;
 if(!audioReciterDetails[slug])audioReciterDetails[slug]=await audioApi("/reciters/"+encodeURIComponent(slug));
 const detail=audioReciterDetails[slug],valid=(detail.recitations||[]).filter(r=>r.surahs&&r.surahs.length);
 if(!valid.length)throw Error("لا توجد تلاوات متاحة لهذا القارئ");
 audioReciterSelect.dataset.recitation=valid[0].slug;
 audioReciterSelect.dataset.style=valid[0].style||"none";
 const allowed=new Set(valid.flatMap(r=>r.surahs));
 [...audioSurahSelect.options].forEach(o=>o.disabled=!allowed.has(Number(o.value)));
 if(audioSurahSelect.selectedOptions[0]?.disabled){const first=[...audioSurahSelect.options].find(o=>!o.disabled);if(first)audioSurahSelect.value=first.value}
}
audioReciterSelect.onchange=async()=>{try{await loadSelectedReciter();audioPlayer.pause();audioPlayer.removeAttribute("src");$("#audioCredit").textContent=""}catch(e){$("#audioStatus").textContent=e.message}};
async function playSelectedSurah(){
 if(audioBusy)return;audioBusy=true;$("#audioPlay").disabled=true;
 try{
  if(!audioReady)await loadAudioCatalog();
  await loadSelectedReciter();
  const slug=audioReciterSelect.value,rec=audioReciterSelect.dataset.recitation,style=audioReciterSelect.dataset.style||"none",surah=audioSurahSelect.value;
  if(!slug||!rec||!surah)throw Error("اختر القارئ والسورة أولاً");
  $("#audioStatus").textContent="جارٍ تجهيز التلاوة…";
  const data=await audioApi("/audio/"+encodeURIComponent(slug)+"/"+encodeURIComponent(rec)+"/"+surah+"?style="+encodeURIComponent(style));
  audioPlayer.src=data.url;audioPlayer.load();
  const credit=data.credit||{};
  $("#audioCredit").innerHTML=credit.url?'<a target="_blank" rel="noopener noreferrer" href="'+credit.url+'">'+(credit.text||"مصدر التلاوة")+'</a>':(credit.text||"");
  await audioPlayer.play();$("#audioStatus").textContent="التلاوة تعمل الآن.";
 }catch(e){$("#audioStatus").textContent=e.message||"تعذر تشغيل التلاوة"}
 finally{audioBusy=false;$("#audioPlay").disabled=false}
}
$("#audioPlay").onclick=playSelectedSurah;
$("#audioPrev").onclick=()=>{audioSurahSelect.selectedIndex=Math.max(0,audioSurahSelect.selectedIndex-1);playSelectedSurah()};
$("#audioNext").onclick=()=>{audioSurahSelect.selectedIndex=Math.min(audioSurahSelect.options.length-1,audioSurahSelect.selectedIndex+1);playSelectedSurah()};
audioSurahSelect.onchange=()=>{audioPlayer.pause();audioPlayer.removeAttribute("src");$("#audioCredit").textContent=""};
audioPlayer.addEventListener("ended",()=>{if(audioSurahSelect.selectedIndex<audioSurahSelect.options.length-1){audioSurahSelect.selectedIndex++;playSelectedSurah()}});
const audioTab=document.querySelector('[data-tab="audio"]');if(audioTab)audioTab.addEventListener("click",loadAudioCatalog);

// Play a short optional tone at a prayer time while the page remains active.
function checkPrayerTone(){
 if(!prayerSoundEnabled||!timings)return;
 const now=new Date(),today=dateKey();
 for(const key of ["Fajr","Dhuhr","Asr","Maghrib","Isha"]){
  const t=cleanTime(timings[key]);if(!/^\d{2}:\d{2}$/.test(t))continue;
  const stamp=today+"-"+key;
  if(now.getHours()===Number(t.slice(0,2))&&now.getMinutes()===Number(t.slice(3,5))&&!localStorage.getItem("noor-prayer-tone-"+stamp)){
   localStorage.setItem("noor-prayer-tone-"+stamp,"1");playLocalTone("prayer");
  }
 }
}
setInterval(checkPrayerTone,10000);

// Add the optional tap feedback to the existing tasbih and adhkar controls.
const originalAdd=add;
add=function(){originalAdd();playLocalTone("tap")};
$("#bead").onclick=add;
const originalRenderAdhkar=renderAdhkar;
renderAdhkar=function(){originalRenderAdhkar();$$("#adhkarList .dhikr-bead").forEach(b=>{if(b.dataset.soundBound)return;b.dataset.soundBound="1";const old=b.onclick;b.onclick=()=>{if(old)old();playLocalTone("tap")}});$$("#adhkarList .dhikr-complete").forEach(b=>{if(b.dataset.soundBound)return;b.dataset.soundBound="1";const old=b.onclick;b.onclick=()=>{if(old)old();playLocalTone("complete")}})};
renderAdhkar();


// ===== Quran text with verse-by-verse synchronized playback (Yasser Al-Dosari) =====
const syncSurahSelect=$("#syncSurah"),syncPlayer=$("#syncPlayer"),quranVerses=$("#quranVerses");
let syncVerses=[],syncIndex=0,syncBusy=false,syncLoaded=false;
async function loadSyncSurah(number){
 $("#syncStatus").textContent="جارٍ تحميل نص السورة…";
 try{
  if(syncSurahSelect.options.length<=1){
   const metaResponse=await fetch("https://api.alquran.cloud/v1/meta");
   if(metaResponse.ok){const meta=await metaResponse.json();const refs=meta.data?.surahs?.references||[];if(refs.length)syncSurahSelect.innerHTML=refs.map(s=>'<option value="'+s.number+'">'+s.name+'</option>').join("");syncSurahSelect.value=String(number)}
  }
 }catch{}

 try{
  const response=await fetch("https://api.alquran.cloud/v1/surah/"+number);
  if(!response.ok)throw Error("تعذر تحميل نص القرآن");
  const payload=await response.json();
  if(payload.code!==200||!payload.data?.ayahs)throw Error("لم يصل نص السورة من المصدر");
  syncVerses=payload.data.ayahs.map(a=>({number:a.numberInSurah,text:a.text}));
  syncIndex=0;
  quranVerses.innerHTML=syncVerses.map((v,i)=>'<button type="button" class="quran-verse" data-verse="'+i+'"><span>'+v.text+'</span><small>﴿'+v.number+'﴾</small></button>').join("");
  quranVerses.querySelectorAll(".quran-verse").forEach(b=>b.addEventListener("click",()=>{syncIndex=Number(b.dataset.verse);playSyncVerse()}));
  syncLoaded=true;highlightSyncVerse();
  $("#syncStatus").textContent="تم تحميل "+syncVerses.length+" آية. اضغط على آية أو ابدأ التلاوة.";
 }catch(e){$("#syncStatus").textContent=(e.message||"تعذر تحميل السورة")+"؛ تحقق من الاتصال."}
}
function highlightSyncVerse(){
 quranVerses.querySelectorAll(".quran-verse").forEach((b,i)=>b.classList.toggle("current",i===syncIndex));
 const active=quranVerses.querySelector(".quran-verse.current");if(active)active.scrollIntoView({block:"nearest",behavior:"smooth"});
}
async function playSyncVerse(){
 if(syncBusy||!syncVerses.length)return;
 syncBusy=true;$("#syncPlay").disabled=true;
 try{
  const surah=Number(syncSurahSelect.value),ayah=syncVerses[syncIndex];
  $("#syncStatus").textContent="جارٍ تجهيز الآية "+ayah.number+"…";
  const response=await fetch("https://quranapi.pages.dev/api/audio/"+surah+"/"+ayah.number+".json");
  if(!response.ok)throw Error("تعذر جلب تسجيل الآية");
  const data=await response.json(),record=data["4"];
  if(!record?.url&&!record?.originalUrl)throw Error("تسجيل ياسر الدوسري غير متاح لهذه الآية");
  syncPlayer.src=record.url||record.originalUrl;syncPlayer.load();
  highlightSyncVerse();await syncPlayer.play();
  $("#syncStatus").textContent="ياسر الدوسري — الآية "+ayah.number+" من "+syncVerses.length;
 }catch(e){$("#syncStatus").textContent=e.message||"تعذر تشغيل الآية"}
 finally{syncBusy=false;$("#syncPlay").disabled=false}
}
syncSurahSelect.onchange=()=>{syncPlayer.pause();syncPlayer.removeAttribute("src");loadSyncSurah(syncSurahSelect.value)};
$("#syncPlay").onclick=async()=>{
 if(!syncLoaded){await loadSyncSurah(syncSurahSelect.value);if(!syncLoaded)return;syncIndex=0;await playSyncVerse();return}
 if(!syncPlayer.paused){syncPlayer.pause();$("#syncPlay").textContent="استئناف التلاوة";$("#syncStatus").textContent="أوقفت التلاوة مؤقتاً عند الآية "+syncVerses[syncIndex].number;return}
 if(syncPlayer.src){try{await syncPlayer.play();$("#syncPlay").textContent="إيقاف مؤقت";return}catch{}}
 await playSyncVerse();
};
syncPlayer.addEventListener("play",()=>{$("#syncPlay").textContent="إيقاف مؤقت"});
syncPlayer.addEventListener("pause",()=>{$("#syncPlay").textContent="استئناف التلاوة"});
syncPlayer.addEventListener("error",()=>{$("#syncStatus").textContent="تعذر تحميل صوت الآية. تحقق من الاتصال ثم أعد المحاولة."});
$("#syncPrev").onclick=()=>{if(!syncLoaded)return;syncIndex=Math.max(0,syncIndex-1);playSyncVerse()};
$("#syncNext").onclick=()=>{if(!syncLoaded)return;syncIndex=Math.min(syncVerses.length-1,syncIndex+1);playSyncVerse()};
syncPlayer.addEventListener("loadedmetadata",()=>{if(Number.isFinite(syncPlayer.duration)&&syncPlayer.duration>0)$("#syncStatus").textContent="ياسر الدوسري — الآية "+syncVerses[syncIndex].number+" • "+Math.round(syncPlayer.duration)+" ثانية"});
syncPlayer.addEventListener("ended",()=>{if(syncIndex<syncVerses.length-1){syncIndex++;playSyncVerse()}else $("#syncStatus").textContent="اكتملت السورة، تقبّل الله منك."});
$("#adhkarList").addEventListener("click",event=>{
 const button=event.target.closest(".dhikr-speak");if(!button)return;
 const list=adhkar[currentKind],item=list[Number(button.dataset.speak)];if(!item)return;
 if(!("speechSynthesis"in window)||!("SpeechSynthesisUtterance"in window)){alert("ميزة القراءة الصوتية غير مدعومة في هذا الجهاز.");return}
 speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(item[0]);utterance.lang="ar-SA";utterance.rate=.88;utterance.pitch=1;
 const voices=speechSynthesis.getVoices();const arabic=voices.find(v=>v.lang?.toLowerCase().startsWith("ar"));if(arabic)utterance.voice=arabic;
 speechSynthesis.speak(utterance);
});
$("#stopDhikrSpeech").onclick=()=>{if("speechSynthesis"in window)speechSynthesis.cancel()};
const syncTab=document.querySelector('[data-tab="audio"]');
if(syncTab)syncTab.addEventListener("click",()=>{if(!syncLoaded)loadSyncSurah(syncSurahSelect.value)});
