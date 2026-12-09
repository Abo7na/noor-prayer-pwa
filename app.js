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
 return '<article class="dhikr '+(done?'is-complete':'')+(stage?' dhikr-stage':'')+'"><p>'+x[0]+'</p><span class="source">المصدر: '+x[2]+'</span><div class="dhikr-counter"><div class="dhikr-count"><strong>'+n+'</strong><span> / '+target+'</span><small>العدد المطلوب: '+x[1]+'</small></div>'+(done?'<div class="dhikr-locked">تم الإنجاز ✓</div>':'<button class="dhikr-bead" data-i="'+i+'" '+(countReached?'disabled':'')+' aria-label="السبحة: زيادة عدّ الذكر"><span class="bead-mark">●</span><b>'+(countReached?'اكتمل العد':'سبّح')+'</b><small>اضغط للعدّ</small></button>')+'</div><div class="dhikr-progress"><span style="width:'+Math.round(n/target*100)+'%"></span></div><div class="dhikr-bottom"><small>'+(done?'تم تثبيت الإنجاز':countReached?'اكتمل العدد؛ ثبّت الإنجاز للانتقال':'استخدم السبحة لإتمام العدد')+'</small>'+(done?'<span class="locked-status done">منجز ✓</span>':'<button class="dhikr-complete" data-complete="'+i+'" '+(!countReached?'disabled':'')+'>'+(countReached?(stage?'إنهاء المرحلة والانتقال':'تأكيد الإنجاز'):'أكمل العد أولاً')+'</button>')+'</div></article>';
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


// ===== Local sound controls (no remote audio player) =====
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
let syncLoadToken=0,syncPlaybackToken=0,syncAbortController=null;

function setSurahOptions(items){
 const fragment=document.createDocumentFragment();
 items.forEach(item=>{
  const option=document.createElement("option");
  option.value=String(item.number);
  option.textContent=item.name;
  fragment.appendChild(option);
 });
 syncSurahSelect.replaceChildren(fragment);
}
function getCachedSurahNames(){
 try{
  const cached=JSON.parse(localStorage.getItem("noor-quran-surah-list")||"null");
  return Array.isArray(cached)&&cached.length?cached:null;
 }catch{return null}
}
function getCachedSurah(number){
 try{
  const cached=JSON.parse(localStorage.getItem("noor-quran-surah-"+number)||"null");
  return Array.isArray(cached)&&cached.length?cached:null;
 }catch{return null}
}
async function loadSyncSurah(number){
 const loadToken=++syncLoadToken;
 syncPlaybackToken++;
 if(syncAbortController){syncAbortController.abort();syncAbortController=null}
 syncBusy=false;
 syncLoaded=false;
 syncVerses=[];
 syncIndex=0;
 syncPlayer.pause();
 syncPlayer.removeAttribute("src");
 syncPlayer.load();
 quranVerses.replaceChildren();
 $("#syncPlay").disabled=false;
 $("#syncStatus").textContent="جارٍ تحميل نص السورة…";
 try{
  if(syncSurahSelect.options.length<=1){
   const cachedNames=getCachedSurahNames();
   if(cachedNames)setSurahOptions(cachedNames);
   else{
    try{
     const metaResponse=await fetch("https://api.alquran.cloud/v1/meta");
     if(metaResponse.ok){
      const meta=await metaResponse.json();
      const refs=meta.data?.surahs?.references||[];
      if(refs.length){
       const names=refs.map(s=>({number:s.number,name:s.name}));
       try{localStorage.setItem("noor-quran-surah-list",JSON.stringify(names))}catch{}
       setSurahOptions(names);
      }
     }
    }catch{}
   }
   if(loadToken!==syncLoadToken)return;
   if(syncSurahSelect.options.length>1)syncSurahSelect.value=String(number);
  }
  let ayahs=null;
  try{
   const response=await fetch("https://api.alquran.cloud/v1/surah/"+encodeURIComponent(number));
   if(response.ok){
    const payload=await response.json();
    if(payload.code===200&&Array.isArray(payload.data?.ayahs)){
     ayahs=payload.data.ayahs;
     try{localStorage.setItem("noor-quran-surah-"+number,JSON.stringify(ayahs))}catch{}
    }
   }
  }catch{}
  if(loadToken!==syncLoadToken)return;
  if(!ayahs)ayahs=getCachedSurah(number);
  if(!ayahs?.length)throw Error("نص السورة غير متاح حالياً. اتصل بالإنترنت لتحميله أول مرة.");
  syncVerses=ayahs.map(a=>({number:a.numberInSurah,text:a.text}));
  const fragment=document.createDocumentFragment();
  syncVerses.forEach((verse,index)=>{
   const button=document.createElement("button");
   button.type="button";
   button.className="quran-verse";
   button.dataset.verse=String(index);
   const text=document.createElement("span");
   text.textContent=verse.text;
   const numberLabel=document.createElement("small");
   numberLabel.textContent="﴿"+verse.number+"﴾";
   button.append(text,numberLabel);
   button.addEventListener("click",()=>{
    syncIndex=index;
    playSyncVerse();
   });
   fragment.appendChild(button);
  });
  quranVerses.replaceChildren(fragment);
  syncLoaded=true;
  highlightSyncVerse();
  $("#syncStatus").textContent="تم تحميل "+syncVerses.length+" آية. حُفظ النص على جهازك ويمكن عرضه دون اتصال.";
 }catch(error){
  if(loadToken!==syncLoadToken)return;
  syncLoaded=false;
  $("#syncStatus").textContent=(error.message||"تعذر تحميل السورة")+"؛ تحقق من الاتصال.";
 }
}
function highlightSyncVerse(){
 quranVerses.querySelectorAll(".quran-verse").forEach((button,index)=>{
  button.classList.toggle("current",index===syncIndex);
  if(index===syncIndex)button.setAttribute("aria-current","true");
  else button.removeAttribute("aria-current");
 });
 const active=quranVerses.querySelector(".quran-verse.current");
 if(active)active.scrollIntoView({block:"nearest",behavior:"smooth"});
}
async function playSyncVerse(){
 if(!syncVerses.length)return;
 if(syncAbortController)syncAbortController.abort();
 const controller=new AbortController();
 syncAbortController=controller;
 const playbackToken=++syncPlaybackToken;
 syncBusy=true;
 syncPlayer.pause();
 syncPlayer.removeAttribute("src");
 syncPlayer.load();
 $("#syncPlay").disabled=true;
 const verse=syncVerses[syncIndex];
 try{
  const surah=Number(syncSurahSelect.value);
  $("#syncStatus").textContent="جارٍ تجهيز الآية "+verse.number+"…";
  const response=await fetch("https://quranapi.pages.dev/api/audio/"+surah+"/"+verse.number+".json",{signal:controller.signal});
  if(!response.ok)throw Error("تعذر جلب تسجيل الآية");
  const data=await response.json();
  if(playbackToken!==syncPlaybackToken||controller.signal.aborted)return;
  const record=data["4"];
  if(!record||record.reciter!=="Yasser Al Dosari"||(!record.url&&!record.originalUrl)){
   throw Error("تسجيل ياسر الدوسري غير متاح لهذه الآية");
  }
  const audioUrl=record.url||record.originalUrl;
  if(!/^https:\/\//i.test(audioUrl))throw Error("رابط التسجيل غير صالح");
  syncPlayer.src=audioUrl;
  syncPlayer.load();
  highlightSyncVerse();
  await syncPlayer.play();
  if(playbackToken!==syncPlaybackToken)return;
  $("#syncStatus").textContent="ياسر الدوسري — الآية "+verse.number+" من "+syncVerses.length;
 }catch(error){
  if(error.name==="AbortError"||playbackToken!==syncPlaybackToken)return;
  $("#syncStatus").textContent=error.message||"تعذر تشغيل الآية";
 }finally{
  if(playbackToken===syncPlaybackToken){
   syncBusy=false;
   syncAbortController=null;
   $("#syncPlay").disabled=false;
  }
 }
}
syncSurahSelect.onchange=()=>{
 syncPlayer.pause();
 loadSyncSurah(syncSurahSelect.value);
};
$("#syncPlay").onclick=async()=>{
 if(syncBusy)return;
 if(!syncLoaded){
  await loadSyncSurah(syncSurahSelect.value);
  if(!syncLoaded)return;
  syncIndex=0;
  await playSyncVerse();
  return;
 }
 if(!syncPlayer.paused){
  syncPlayer.pause();
  $("#syncStatus").textContent="أوقفت التلاوة مؤقتاً عند الآية "+syncVerses[syncIndex].number;
  return;
 }
 if(syncPlayer.currentSrc||syncPlayer.src){
  try{
   await syncPlayer.play();
   $("#syncPlay").textContent="إيقاف مؤقت";
   return;
  }catch{}
 }
 await playSyncVerse();
};
syncPlayer.addEventListener("play",()=>{$("#syncPlay").textContent="إيقاف مؤقت"});
syncPlayer.addEventListener("pause",()=>{$("#syncPlay").textContent="استئناف التلاوة"});
syncPlayer.addEventListener("error",()=>{
 if(syncVerses.length)$("#syncStatus").textContent="تعذر تحميل صوت الآية. تحقق من الاتصال ثم أعد المحاولة.";
});
$("#syncPrev").onclick=()=>{
 if(!syncLoaded)return;
 if(syncIndex===0){$("#syncStatus").textContent="أنت عند الآية الأولى.";return}
 syncIndex--;
 playSyncVerse();
};
$("#syncNext").onclick=()=>{
 if(!syncLoaded)return;
 if(syncIndex>=syncVerses.length-1){$("#syncStatus").textContent="أنت عند الآية الأخيرة.";return}
 syncIndex++;
 playSyncVerse();
};
syncPlayer.addEventListener("loadedmetadata",()=>{
 if(Number.isFinite(syncPlayer.duration)&&syncPlayer.duration>0&&syncVerses[syncIndex]){
  $("#syncStatus").textContent="ياسر الدوسري — الآية "+syncVerses[syncIndex].number+" • "+Math.round(syncPlayer.duration)+" ثانية";
 }
});
syncPlayer.addEventListener("ended",()=>{
 if(syncIndex<syncVerses.length-1){
  syncIndex++;
  playSyncVerse();
 }else $("#syncStatus").textContent="اكتملت السورة، تقبّل الله منك.";
});
// Synthetic speech is intentionally disabled; real adhkar recordings are not yet integrated.
const syncTab=document.querySelector('[data-tab="audio"]');
if(syncTab)syncTab.addEventListener("click",()=>{
 if(!syncLoaded&&!syncBusy)loadSyncSurah(syncSurahSelect.value);
});
