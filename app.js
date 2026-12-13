const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const prayerNames = { Fajr:"الفجر", Sunrise:"الشروق", Dhuhr:"الظهر", Asr:"العصر", Maghrib:"المغرب", Isha:"العشاء" };
const safeRead = (key, fallback) => {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; }
  catch { return fallback; }
};
let coords = null;
let timings = null;
let currentKind = "morning";
let deferredPrompt = null;
const stored = safeRead("noor-settings", safeRead("zad-settings", {})) || {};
$("#method").value = String(stored.method || "3");
$("#asr").value = String(stored.asr || "0");

function saveSettings() {
  const value = { method: $("#method").value, asr: $("#asr").value, coords };
  localStorage.setItem("noor-settings", JSON.stringify(value));
  localStorage.setItem("zad-settings", JSON.stringify(value));
}
function dateKey() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year:"numeric", month:"2-digit", day:"2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
}
let prayerTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
function isValidTimeZone(value) {
  if (typeof value !== "string" || !value) return false;
  try { new Intl.DateTimeFormat("en", { timeZone:value }); return true; }
  catch { return false; }
}
function prayerDateKey(timeZone = prayerTimeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year:"numeric", month:"2-digit", day:"2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
}
function prayerDateTime(dateKeyValue, timeValue, timeZone = prayerTimeZone) {
  const [year, month, day] = dateKeyValue.split("-").map(Number);
  const [hour, minute] = timeValue.split(":").map(Number);
  const desiredUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let result = desiredUtc;
  for (let attempt = 0; attempt < 3; attempt++) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone, year:"numeric", month:"2-digit", day:"2-digit",
      hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23"
    }).formatToParts(new Date(result));
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const representedUtc = Date.UTC(
      Number(values.year), Number(values.month) - 1, Number(values.day),
      Number(values.hour), Number(values.minute), Number(values.second)
    );
    result += desiredUtc - representedUtc;
  }
  return new Date(result);
}
function dateLabels() {
  const now = new Date();
  $("#gregorian").textContent = new Intl.DateTimeFormat("ar", { dateStyle:"medium" }).format(now);
  try { $("#hijri").textContent = new Intl.DateTimeFormat("ar-SA-u-ca-islamic", { day:"numeric", month:"long", year:"numeric" }).format(now); }
  catch { $("#hijri").textContent = "التاريخ الهجري"; }
}
dateLabels();

$$(".tab").forEach((button) => button.addEventListener("click", () => {
  $$(".tab, .panel").forEach((element) => element.classList.remove("active"));
  button.classList.add("active");
  $("#" + button.dataset.tab).classList.add("active");
}));

function cleanTime(value) {
  const candidate = String(value || "").trim().split(/\s+/)[0];
  const match = candidate.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  return match ? match[1].padStart(2, "0") + ":" + match[2] : "—";
}
function hasValidPrayerTimings(value) {
  const required = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
  return Boolean(value && required.every((key) => cleanTime(value[key]) !== "—"));
}
function renderPrayer() {
  if (!hasValidPrayerTimings(timings)) return;
  const order = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
  $("#prayerList").innerHTML = order.map((key) =>
    '<div class="prayer-item" data-key="' + key + '"><span>' + prayerNames[key] + '</span><b>' + cleanTime(timings[key]) + '</b></div>'
  ).join("");
}
function nextPrayer() {
  if (!timings) return null;
  const order = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const now = new Date();
  const today = prayerDateKey();
  for (const key of order) {
    const time = cleanTime(timings[key]);
    if (time === "—") continue;
    const date = prayerDateTime(today, time);
    if (date > now) return { key, date };
  }
  const [year, month, day] = today.split("-").map(Number);
  const tomorrow = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
  return { key:"Fajr", date:prayerDateTime(tomorrow, cleanTime(timings.Fajr)) };
}
function isMatchingPrayerCache(cached, latitude, longitude) {
  if (!cached ||
      Number(cached.lat) !== Number(latitude) ||
      Number(cached.lon) !== Number(longitude) ||
      cached.method !== $("#method").value ||
      cached.asr !== $("#asr").value ||
      !hasValidPrayerTimings(cached.timings)) return false;
  const cachedZone = isValidTimeZone(cached.timeZone) ? cached.timeZone : prayerTimeZone;
  return cached.date === prayerDateKey(cachedZone) || cached.date === new Date().toDateString();
}

const adhanDefaults = { enabled:false, volume:0.6, prayers:{ Fajr:true, Dhuhr:true, Asr:true, Maghrib:true, Isha:true } };
let adhanSettings = (() => {
  const saved = safeRead("zad-adhan-settings", {});
  const prayers = saved && saved.prayers && typeof saved.prayers === "object" ? saved.prayers : {};
  const volume = Number(saved && saved.volume);
  return { enabled:Boolean(saved && saved.enabled), volume:Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : adhanDefaults.volume,
    prayers:Object.fromEntries(Object.keys(adhanDefaults.prayers).map((key) => [key, typeof prayers[key] === "boolean" ? prayers[key] : true])) };
})();
const DEFAULT_ADHAN_URL = "./adhan-yasser-aldosari.mp3";
let adhanAudioContext = null, adhanUnlocked = false, storedAdhanBlob = null, storedAdhanUrl = null, customAdhanAudio = null;
let defaultAdhanBlob = null, defaultAdhanUrl = null;
let defaultAdhanAudio = new Audio(DEFAULT_ADHAN_URL);
defaultAdhanAudio.preload = "none";
defaultAdhanAudio.volume = adhanSettings.volume;
defaultAdhanAudio.addEventListener("ended", () => {
  if(defaultAdhanUrl) defaultAdhanAudio.src = defaultAdhanUrl;
});
const pendingAdhanKeys = new Set();
function openAdhanDatabase() {
  return new Promise((resolve,reject) => {
    if (!("indexedDB" in window)) return reject(new Error("storage-unavailable"));
    const request=indexedDB.open("zad-almuslim-media",1);
    request.onupgradeneeded=()=>{ if(!request.result.objectStoreNames.contains("audio")) request.result.createObjectStore("audio"); };
    request.onsuccess=()=>resolve(request.result); request.onerror=()=>reject(request.error||new Error("database-open-failed"));
  });
}
async function saveAdhanBlob(blob) {
  const db=await openAdhanDatabase();
  await new Promise((resolve,reject)=>{ const tx=db.transaction("audio","readwrite"); tx.objectStore("audio").put(blob,"custom-adhan");
    tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error||new Error("database-write-failed")); tx.onabort=()=>reject(tx.error||new Error("database-write-aborted")); });
  db.close();
}
async function readAdhanBlob() {
  const db=await openAdhanDatabase();
  const blob=await new Promise((resolve,reject)=>{ const tx=db.transaction("audio","readonly"); const req=tx.objectStore("audio").get("custom-adhan");
    req.onsuccess=()=>resolve(req.result||null); req.onerror=()=>reject(req.error||new Error("database-read-failed")); });
  db.close(); return blob;
}
async function readDefaultAdhanBlob() {
  const db=await openAdhanDatabase();
  try {
    return await new Promise((resolve,reject)=>{ const tx=db.transaction("audio","readonly"); const req=tx.objectStore("audio").get("default-adhan-yasser-v1");
      req.onsuccess=()=>resolve(req.result||null); req.onerror=()=>reject(req.error||new Error("database-read-failed")); });
  } finally { db.close(); }
}
async function saveDefaultAdhanBlob(blob) {
  const db=await openAdhanDatabase();
  try {
    await new Promise((resolve,reject)=>{ const tx=db.transaction("audio","readwrite"); tx.objectStore("audio").put(blob,"default-adhan-yasser-v1"); tx.objectStore("audio").delete("default-adhan");
      tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error||new Error("database-write-failed")); tx.onabort=()=>reject(tx.error||new Error("database-write-aborted")); });
  } finally { db.close(); }
}
function useDefaultAdhanBlob(blob) {
  defaultAdhanBlob=blob;
  if(defaultAdhanUrl) URL.revokeObjectURL(defaultAdhanUrl);
  defaultAdhanUrl=blob?URL.createObjectURL(blob):null;
  if(defaultAdhanAudio.paused) defaultAdhanAudio.src=defaultAdhanUrl||DEFAULT_ADHAN_URL;
}
let defaultAdhanLoadPromise = null;
function loadDefaultAdhan() {
  if(defaultAdhanBlob) return Promise.resolve(true);
  if(defaultAdhanLoadPromise) return defaultAdhanLoadPromise;
  defaultAdhanLoadPromise = (async() => {
    try {
      let blob=await readDefaultAdhanBlob();
      if(!(blob instanceof Blob) || blob.size<=0 || blob.size>5*1024*1024) {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 15000);
        let response;
        try {
          response=await fetch(DEFAULT_ADHAN_URL,{cache:"force-cache",signal:controller.signal});
        } finally {
          window.clearTimeout(timeout);
        }
        if(!response.ok || response.type==="opaque") throw new Error("default-adhan-download-failed");
        const downloaded=await response.blob();
        if(downloaded.size<=0 || downloaded.size>5*1024*1024) throw new Error("default-adhan-invalid-size");
        blob=new Blob([downloaded],{type:"audio/mpeg"});
        await saveDefaultAdhanBlob(blob);
      }
      useDefaultAdhanBlob(blob);
      return true;
    } catch {
      // Streaming remains available when the browser cannot cache the audio locally.
      defaultAdhanAudio.src=DEFAULT_ADHAN_URL;
      return false;
    } finally {
      defaultAdhanLoadPromise=null;
    }
  })();
  return defaultAdhanLoadPromise;
}
async function deleteAdhanBlob() {
  const db=await openAdhanDatabase();
  await new Promise((resolve,reject)=>{ const tx=db.transaction("audio","readwrite"); tx.objectStore("audio").delete("custom-adhan");
    tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error||new Error("database-delete-failed")); tx.onabort=()=>reject(tx.error||new Error("database-delete-aborted")); });
  db.close();
}
function useAdhanBlob(blob) {
  if(storedAdhanUrl) URL.revokeObjectURL(storedAdhanUrl);
  storedAdhanBlob=blob; storedAdhanUrl=blob?URL.createObjectURL(blob):null;
  customAdhanAudio=storedAdhanUrl?new Audio(storedAdhanUrl):null;
  if(customAdhanAudio){customAdhanAudio.preload="auto";customAdhanAudio.volume=adhanSettings.volume;}
}
async function loadSavedAdhan() {
  try {
    const blob=await readAdhanBlob();
    if(blob instanceof Blob && blob.size>0 && blob.size<=15*1024*1024 && blob.type.startsWith("audio/")){
      useAdhanBlob(blob); $("#adhanFileStatus").textContent="يوجد ملف أذان محفوظ على هذا الجهاز.";
    } else $("#adhanFileStatus").textContent="الأذان الافتراضي جاهز تلقائياً؛ يمكنك اختيار تسجيلك الخاص اختيارياً.";
  } catch { $("#adhanFileStatus").textContent="تعذر قراءة ملفك الشخصي؛ سيبقى الأذان الافتراضي متاحاً."; }
}
function persistAdhanSettings(){try{localStorage.setItem("zad-adhan-settings",JSON.stringify(adhanSettings));}catch{$("#adhanStatus").textContent="تعذر حفظ الإعدادات؛ قد تكون مساحة التخزين ممتلئة.";}}
function syncAdhanControls(){
  $("#adhanEnabled").checked=adhanSettings.enabled; $("#adhanVolume").value=String(adhanSettings.volume);
  $("[data-adhan-prayer]").forEach(input=>{input.checked=adhanSettings.prayers[input.dataset.adhanPrayer]!==false;input.disabled=!adhanSettings.enabled;});
  $("#adhanVolume").disabled=!adhanSettings.enabled; $("#adhanFile").disabled=!adhanSettings.enabled;
  $("#removeAdhanFile").disabled=!adhanSettings.enabled||!storedAdhanBlob;
}
async function playPrayerAlert(){
  const selectedAudio=storedAdhanBlob&&customAdhanAudio?customAdhanAudio:defaultAdhanAudio;
  if(selectedAudio){
    selectedAudio.pause();
    try { selectedAudio.currentTime=0; } catch {}
    selectedAudio.volume=adhanSettings.volume;
    await selectedAudio.play();
    return;
  }
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(!AudioContextClass) throw new Error("audio-unavailable");
  if(!adhanAudioContext) adhanAudioContext=new AudioContextClass();
  const context=adhanAudioContext; if(context.state==="suspended") await context.resume();
  const now=context.currentTime,gain=context.createGain(),oscillator=context.createOscillator();
  gain.gain.setValueAtTime(Math.max(0.001,adhanSettings.volume*0.16),now);gain.gain.exponentialRampToValueAtTime(0.001,now+1.15);gain.connect(context.destination);
  oscillator.type="sine";oscillator.frequency.setValueAtTime(660,now);oscillator.frequency.setValueAtTime(880,now+0.22);oscillator.frequency.setValueAtTime(660,now+0.48);
  oscillator.connect(gain);oscillator.start(now);oscillator.stop(now+1.2);
}
async function checkPrayerAlerts(){
  if(!adhanSettings.enabled||!adhanUnlocked||!timings)return;
  const now = new Date();
  const today = prayerDateKey();
  const eligible = ["Fajr","Dhuhr","Asr","Maghrib","Isha"].find((key) => {
    if (!adhanSettings.prayers[key]) return false;
    const time = cleanTime(timings[key]);
    if (time === "—") return false;
    const prayerDate = prayerDateTime(today, time);
    const delta = now.getTime() - prayerDate.getTime();
    return delta >= 0 && delta < 45000;
  });
  if(!eligible)return;
  const sentKey="zad-adhan-played-"+prayerDateKey()+"-"+eligible;
  if(pendingAdhanKeys.has(sentKey))return;
  try{if(localStorage.getItem(sentKey))return;}catch{$("#adhanStatus").textContent="تعذر التحقق من سجل التنبيهات المحفوظ.";return;}
  pendingAdhanKeys.add(sentKey);
  try{localStorage.setItem(sentKey,"pending");}
  catch{pendingAdhanKeys.delete(sentKey);$("#adhanStatus").textContent="تعذر حفظ سجل التنبيه لمنع التكرار.";return;}
  try{await playPrayerAlert();localStorage.setItem(sentKey,"1");}
  catch{try{localStorage.removeItem(sentKey);}catch{}$("#adhanStatus").textContent="تعذر تشغيل الصوت؛ افتح التطبيق واضغط تجربة الصوت للتحقق من السماح بالتشغيل.";}
  finally{pendingAdhanKeys.delete(sentKey);}
}
$("#adhanEnabled").addEventListener("change",()=>{
  adhanSettings.enabled=$("#adhanEnabled").checked;
  if(adhanSettings.enabled){
    adhanUnlocked=false;
    $("#adhanStatus").textContent="تم التفعيل. اضغط تجربة الأذان مرة واحدة للسماح بالتشغيل في هذه الجلسة.";
  }else{
    adhanUnlocked=false;
    $("#adhanStatus").textContent="التنبيه الصوتي متوقف.";
  }
  persistAdhanSettings();syncAdhanControls();
});
$("[data-adhan-prayer]").forEach(input=>input.addEventListener("change",()=>{adhanSettings.prayers[input.dataset.adhanPrayer]=input.checked;persistAdhanSettings();}));
$("#adhanVolume").addEventListener("input",()=>{
  const value=Number($("#adhanVolume").value);adhanSettings.volume=Number.isFinite(value)?Math.max(0,Math.min(1,value)):adhanDefaults.volume;
  if(customAdhanAudio)customAdhanAudio.volume=adhanSettings.volume;
  defaultAdhanAudio.volume=adhanSettings.volume;persistAdhanSettings();
});
$("#adhanFile").addEventListener("change",async()=>{
  const file=$("#adhanFile").files&&$("#adhanFile").files[0];if(!file)return;
  if((file.type && !file.type.startsWith("audio/"))||file.size<=0||file.size>15*1024*1024){$("#adhanFileStatus").textContent="اختر ملفاً صوتياً صالحاً لا يتجاوز حجمه 15 ميغابايت.";$("#adhanFile").value="";return;}
  try{await saveAdhanBlob(file);useAdhanBlob(file);adhanUnlocked=false;$("#adhanFileStatus").textContent="تم حفظ ملف الأذان على هذا الجهاز. اضغط تجربة الصوت لتفعيله لهذه الجلسة.";syncAdhanControls();}
  catch{$("#adhanFileStatus").textContent="تعذر حفظ الملف؛ تحقق من مساحة التخزين ودعم المتصفح.";}
});
$("#removeAdhanFile").addEventListener("click",async()=>{
  try{await deleteAdhanBlob();useAdhanBlob(null);$("#adhanFile").value="";$("#adhanFileStatus").textContent="أزيل التسجيل الشخصي؛ عاد التطبيق إلى الأذان الافتراضي.";syncAdhanControls();}
  catch{$("#adhanFileStatus").textContent="تعذر إزالة الملف المحفوظ.";}
});
$("#testAdhan").addEventListener("click",async()=>{
  try{
    // Start HTMLAudio playback directly inside this user gesture for autoplay-policy compatibility.
    const playback=playPrayerAlert();
    await playback;
    adhanUnlocked=true;
    $("#adhanStatus").textContent=storedAdhanBlob?"يعمل تسجيل الأذان الشخصي.":"يعمل الأذان الافتراضي. سيُحفظ تلقائياً على هذا الجهاز عند توفر الاتصال.";
  }catch{$("#adhanStatus").textContent="تعذر تشغيل الأذان. تحقق من اتصال الإنترنت وإعدادات صوت الجهاز، ثم أعد التجربة.";}
});
syncAdhanControls();
loadSavedAdhan().then(async() => {
  syncAdhanControls();
  const cached=await loadDefaultAdhan();
  if(!storedAdhanBlob) $("#adhanFileStatus").textContent=cached?"الأذان الافتراضي محفوظ على هذا الجهاز ويعمل دون إنترنت.":"الأذان الافتراضي متاح عبر الإنترنت؛ سيُعاد تجهيز النسخة دون إنترنت عند عودة الاتصال.";
  if(adhanSettings.enabled) $("#adhanStatus").textContent="الإعداد محفوظ؛ اضغط تجربة الصوت لتفعيله في هذه الجلسة.";
});
window.addEventListener("online",async()=>{
  if(defaultAdhanBlob) return;
  const cached=await loadDefaultAdhan();
  if(cached&&!storedAdhanBlob) $("#adhanFileStatus").textContent="تم حفظ الأذان الافتراضي على هذا الجهاز؛ أصبح متاحاً دون إنترنت.";
});

let prayerScheduleDate = prayerDateKey();
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkPrayerAlerts(); });
function startCountdown() {
  const tick = () => {
    if (prayerDateKey() !== prayerScheduleDate) {
      prayerScheduleDate = prayerDateKey();
      if (coords) loadPrayer(coords.lat, coords.lon, coords.label);
      return;
    }
    const next = nextPrayer();
    if (!next) return;
    $("#nextName").textContent = prayerNames[next.key];
    $("#nextTime").textContent = "موعدها " + cleanTime(timings[next.key]);
    const remaining = Math.max(0, next.date - new Date());
    const hours = Math.floor(remaining / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    $("#countdown").textContent = [hours, minutes, seconds].map((n) => String(n).padStart(2, "0")).join(":");
    $(".prayer-item").forEach((item) => item.classList.toggle("next", item.dataset.key === next.key));
    checkPrayerAlerts();
  };
  tick();
  clearInterval(window.zadPrayerTimer);
  window.zadPrayerTimer = setInterval(tick, 1000);
}
let prayerRequestId = 0;
let locationIntentId = 0;
async function loadPrayer(latitude, longitude, label) {
  locationIntentId++;
  const requestId = ++prayerRequestId;
  coords = { lat:latitude, lon:longitude, label };
  saveSettings();
  timings = null;
  clearInterval(window.zadPrayerTimer);
  $("#nextName").textContent = "—";
  $("#nextTime").textContent = "—";
  $("#countdown").textContent = "—";
  $("#locationLabel").textContent = "الموقع: " + label;
  $("#prayerList").innerHTML = '<div class="loading">جارٍ جلب مواقيت الصلاة…</div>';
  try {
    const url = "https://api.aladhan.com/v1/timings/" + Math.floor(Date.now() / 1000) +
      "?latitude=" + encodeURIComponent(latitude) + "&longitude=" + encodeURIComponent(longitude) +
      "&method=" + encodeURIComponent($("#method").value) + "&school=" + encodeURIComponent($("#asr").value);
    const response = await fetch(url);
    if (!response.ok) throw new Error("network");
    const payload = await response.json();
    if (requestId !== prayerRequestId) return;
    if (payload.code !== 200 || !payload.data || !hasValidPrayerTimings(payload.data.timings)) throw new Error("api");
    timings = payload.data.timings;
    const apiTimeZone = payload.data.meta && payload.data.meta.timezone;
    if (isValidTimeZone(apiTimeZone)) prayerTimeZone = apiTimeZone;
    prayerScheduleDate = prayerDateKey();
    localStorage.setItem("noor-last-times", JSON.stringify({
      timings, date:prayerDateKey(), timeZone:prayerTimeZone, label, lat:latitude, lon:longitude,
      method:$("#method").value, asr:$("#asr").value
    }));
    renderPrayer();
    startCountdown();
  } catch {
    if (requestId !== prayerRequestId) return;
    const cached = safeRead("noor-last-times", null);
    if (isMatchingPrayerCache(cached, latitude, longitude)) {
      if (isValidTimeZone(cached.timeZone)) prayerTimeZone = cached.timeZone;
      timings = cached.timings;
      $("#locationLabel").textContent = "تعذر الاتصال؛ نعرض مواقيات اليوم المحفوظة لهذا الموقع.";
      renderPrayer();
      startCountdown();
    } else {
      timings = null;
      $("#nextName").textContent = "—";
      $("#nextTime").textContent = "—";
      $("#countdown").textContent = "—";
      $("#prayerList").innerHTML = '<p class="hint">تعذر جلب مواقيت هذا الموقع. لا توجد مواقيت محفوظة مطابقة لليوم وطريقة الحساب المحددة.</p>';
    }
  }
}
function locate() {
  const intentId = ++locationIntentId;
  ++prayerRequestId; // Invalidate any in-flight timings request while a newer location is being resolved.
  if (!navigator.geolocation) {
    $("#locationLabel").textContent = "تعذر تحديد الموقع تلقائياً؛ أدخل مدينتك.";
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (position) => {
      if (intentId !== locationIntentId) return;
      loadPrayer(position.coords.latitude, position.coords.longitude, "موقعك الحالي");
    },
    () => {
      if (intentId !== locationIntentId) return;
      $("#locationLabel").textContent = "لم يُسمح بالوصول للموقع؛ أدخل مدينتك أدناه.";
    },
    { enableHighAccuracy:false, timeout:10000, maximumAge:3600000 }
  );
}
async function citySearch(city) {
  const intentId = ++locationIntentId;
  ++prayerRequestId; // A previous location must not win while this city search is pending.
  $("#locationLabel").textContent = "جارٍ البحث عن المدينة…";
  try {
    const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=" + encodeURIComponent(city);
    const response = await fetch(url, { headers:{ "Accept-Language":"ar" } });
    if (!response.ok) throw new Error("network");
    const results = await response.json();
    if (intentId !== locationIntentId) return;
    if (!results.length) throw new Error("not-found");
    const place = results[0];
    await loadPrayer(Number(place.lat), Number(place.lon), place.display_name.split(",").slice(0, 2).join(","));
  } catch {
    if (intentId !== locationIntentId) return;
    $("#locationLabel").textContent = "لم نعثر على المدينة. اكتب اسم المدينة مع الدولة.";
  }
}
$("#cityBtn").addEventListener("click", () => {
  const city = $("#cityInput").value.trim();
  if (city) citySearch(city);
});
$("#cityInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter") $("#cityBtn").click();
});
$("#refresh").addEventListener("click", () => coords ? loadPrayer(coords.lat, coords.lon, coords.label) : locate());
["method", "asr"].forEach((id) => $("#" + id).addEventListener("change", () => {
  saveSettings();
  if (coords) loadPrayer(coords.lat, coords.lon, coords.label);
}));
if (stored.coords && Number.isFinite(stored.coords.lat) && Number.isFinite(stored.coords.lon)) {
  loadPrayer(stored.coords.lat, stored.coords.lon, stored.coords.label || "الموقع المحفوظ");
} else {
  const cached = safeRead("noor-last-times", null);
  if (cached && (cached.date === new Date().toDateString() || cached.date === prayerDateKey(isValidTimeZone(cached.timeZone) ? cached.timeZone : prayerTimeZone)) && hasValidPrayerTimings(cached.timings)) {
    if (isValidTimeZone(cached.timeZone)) prayerTimeZone = cached.timeZone;
    timings = cached.timings;
    $("#locationLabel").textContent = "آخر موقع محفوظ: " + (cached.label || "—") + " • جارٍ تحديث المواقيت";
    renderPrayer();
    startCountdown();
  }
  locate();
}

const adhkar = {
  morning: [
    ["أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ. رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ.", "مرة واحدة", "صحيح مسلم 2723؛ حصن المسلم 77", 1],
    ["اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ.", "مرة واحدة", "أبو داود والترمذي؛ حصن المسلم 78", 1],
    ["سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.", "100 مرة", "صحيح مسلم 2692؛ حصن المسلم 91", 100],
    ["قُلْ هُوَ اللَّهُ أَحَدٌ، اللَّهُ الصَّمَدُ، لَمْ يَلِدْ وَلَمْ يُولَدْ، وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ.", "3 مرات", "سورة الإخلاص؛ أبو داود 5082 والترمذي 3575", 3],
    ["قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ، مِنْ شَرِّ مَا خَلَقَ، وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ، وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ، وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ.", "3 مرات", "سورة الفلق؛ أبو داود 5082 والترمذي 3575", 3],
    ["قُلْ أَعُوذُ بِرَبِّ النَّاسِ، مَلِكِ النَّاسِ، إِلَهِ النَّاسِ، مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ، الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ، مِنَ الْجِنَّةِ وَالنَّاسِ.", "3 مرات", "سورة الناس؛ أبو داود 5082 والترمذي 3575", 3],
    ["اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي وَآمِنْ رَوْعَاتِي، اللَّهُمَّ احْفَظْنِي مِنْ بَيْنِ يَدَيَّ وَمِنْ خَلْفِي وَعَنْ يَمِينِي وَعَنْ شِمَالِي وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي.", "مرة واحدة", "أبو داود 5074 وابن ماجه 3871؛ صحيح الألباني؛ حصن المسلم 84", 1],
    ["أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ. اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ وَلَا يَئُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ.", "مرة واحدة", "آية الكرسي: البقرة 255؛ الحاكم وصححه الألباني", 1],
        ["اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ لَكَ بِذَنْبِي، فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.", "مرة واحدة", "صحيح البخاري 6306؛ حصن المسلم 79", 1],
    ["اللَّهُمَّ عَالِمَ الْغَيْبِ وَالشَّهَادَةِ، فَاطِرَ السَّمَاوَاتِ وَالْأَرْضِ، رَبَّ كُلِّ شَيْءٍ وَمَلِيكَهُ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَعُوذُ بِكَ مِنْ شَرِّ نَفْسِي، وَمِنْ شَرِّ الشَّيْطَانِ وَشِرْكِهِ، وَأَنْ أَقْتَرِفَ عَلَى نَفْسِي سُوءًا أَوْ أَجُرَّهُ إِلَى مُسْلِمٍ.", "مرة واحدة", "أبو داود 5067 والترمذي 3392؛ والزيادة في الترمذي 3529؛ حصن المسلم 85", 1],
    ["اللَّهُمَّ إِنِّي أَصْبَحْتُ أُشْهِدُكَ، وَأُشْهِدُ حَمَلَةَ عَرْشِكَ، وَمَلَائِكَتَكَ، وَجَمِيعَ خَلْقِكَ، أَنَّكَ أَنْتَ اللَّهُ لَا إِلَهَ إِلَّا أَنْتَ وَحْدَكَ لَا شَرِيكَ لَكَ، وَأَنَّ مُحَمَّدًا عَبْدُكَ وَرَسُولُكَ.", "4 مرات", "أبو داود 5069؛ ضعفه الألباني وحسنه ابن باز", 4],
    ["بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ.", "3 مرات", "أبو داود 5088 والترمذي 3388؛ حصن المسلم 86", 3],
    ["رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا.", "3 مرات", "أبو داود 5072 والترمذي 3389؛ حصن المسلم 87 (اختلاف في تقوية الزيادة)", 3],
    ["اللَّهُمَّ مَا أَصْبَحَ بِي مِنْ نِعْمَةٍ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ.", "مرة واحدة", "أبو داود 5073؛ ضعفه الألباني وحسنه ابن باز", 1],
    ["اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ. اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْكُفْرِ وَالْفَقْرِ، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، لَا إِلَهَ إِلَّا أَنْتَ.", "3 مرات", "أبو داود 5090؛ حصن المسلم 82", 3],
    ["لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.", "10 مرات", "النسائي في عمل اليوم والليلة؛ صحيح الترغيب 1/272؛ حصن المسلم 92", 10],
    ["يَا حَيُّ يَا قَيُّومُ، بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ.", "مرة واحدة", "النسائي في الكبرى 10405؛ حصن المسلم 88", 1],
    ["سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ.", "3 مرات", "صحيح مسلم 2726؛ حصن المسلم 94", 3],
    ["أَصْبَحْنَا عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ ﷺ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ حَنِيفًا مُسْلِمًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ.", "مرة واحدة", "مسند أحمد 15360 و15363؛ صحيح في الصباح", 1],
    ["أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ رَبِّ الْعَالَمِينَ، اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ هَذَا الْيَوْمِ: فَتْحَهُ، وَنَصْرَهُ، وَنُورَهُ، وَبَرَكَتَهُ، وَهُدَاهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِيهِ وَشَرِّ مَا بَعْدَهُ.", "مرة واحدة", "أبو داود 5084؛ ضعّفه الألباني وحسّن إسناده حصن المسلم 89", 1]
  ],
  evening: [
    ["أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ. رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ.", "مرة واحدة", "صحيح مسلم 2723؛ حصن المسلم 77", 1],
    ["اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ.", "مرة واحدة", "أبو داود والترمذي؛ حصن المسلم 78", 1],
    ["سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.", "100 مرة", "صحيح مسلم 2692؛ حصن المسلم 91", 100],
    ["قُلْ هُوَ اللَّهُ أَحَدٌ، اللَّهُ الصَّمَدُ، لَمْ يَلِدْ وَلَمْ يُولَدْ، وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ.", "3 مرات", "سورة الإخلاص؛ أبو داود 5082 والترمذي 3575", 3],
    ["قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ، مِنْ شَرِّ مَا خَلَقَ، وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ، وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ، وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ.", "3 مرات", "سورة الفلق؛ أبو داود 5082 والترمذي 3575", 3],
    ["قُلْ أَعُوذُ بِرَبِّ النَّاسِ، مَلِكِ النَّاسِ، إِلَهِ النَّاسِ، مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ، الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ، مِنَ الْجِنَّةِ وَالنَّاسِ.", "3 مرات", "سورة الناس؛ أبو داود 5082 والترمذي 3575", 3],
    ["أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.", "3 مرات", "صحيح مسلم 2709؛ الترمذي 3604؛ حصن المسلم 97", 3],
    ["أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ. اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ وَلَا يَئُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ.", "مرة واحدة", "آية الكرسي: البقرة 255؛ الحاكم وصححه الألباني", 1],
    ["آمَنَ الرَّسُولُ بِمَا أُنْزِلَ إِلَيْهِ مِنْ رَبِّهِ وَالْمُؤْمِنُونَ، كُلٌّ آمَنَ بِاللَّهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ لَا نُفَرِّقُ بَيْنَ أَحَدٍ مِنْ رُسُلِهِ، وَقَالُوا سَمِعْنَا وَأَطَعْنَا غُفْرَانَكَ رَبَّنَا وَإِلَيْكَ الْمَصِيرُ. لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا، لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا اكْتَسَبَتْ، رَبَّنَا لَا تُؤَاخِذْنَا إِنْ نَسِينَا أَوْ أَخْطَأْنَا، رَبَّنَا وَلَا تَحْمِلْ عَلَيْنَا إِصْرًا كَمَا حَمَلْتَهُ عَلَى الَّذِينَ مِنْ قَبْلِنَا، رَبَّنَا وَلَا تُحَمِّلْنَا مَا لَا طَاقَةَ لَنَا بِهِ، وَاعْفُ عَنَّا وَاغْفِرْ لَنَا وَارْحَمْنَا، أَنْتَ مَوْلَانَا فَانْصُرْنَا عَلَى الْقَوْمِ الْكَافِرِينَ.", "مرة واحدة ليلاً", "البقرة 285–286؛ صحيح البخاري ومسلم: كفتاه من قرأهما في ليلة", 1],
    ["اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ لَكَ بِذَنْبِي، فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.", "مرة واحدة", "صحيح البخاري 6306؛ حصن المسلم 79", 1],
    ["اللَّهُمَّ عَالِمَ الْغَيْبِ وَالشَّهَادَةِ، فَاطِرَ السَّمَاوَاتِ وَالْأَرْضِ، رَبَّ كُلِّ شَيْءٍ وَمَلِيكَهُ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَعُوذُ بِكَ مِنْ شَرِّ نَفْسِي، وَمِنْ شَرِّ الشَّيْطَانِ وَشِرْكِهِ، وَأَنْ أَقْتَرِفَ عَلَى نَفْسِي سُوءًا أَوْ أَجُرَّهُ إِلَى مُسْلِمٍ.", "مرة واحدة", "أبو داود 5067 والترمذي 3392؛ حصن المسلم 85", 1],
    ["اللَّهُمَّ إِنِّي أَمْسَيْتُ أُشْهِدُكَ، وَأُشْهِدُ حَمَلَةَ عَرْشِكَ، وَمَلَائِكَتَكَ، وَجَمِيعَ خَلْقِكَ، أَنَّكَ أَنْتَ اللَّهُ لَا إِلَهَ إِلَّا أَنْتَ وَحْدَكَ لَا شَرِيكَ لَكَ، وَأَنَّ مُحَمَّدًا عَبْدُكَ وَرَسُولُكَ.", "4 مرات", "أبو داود 5069؛ حصن المسلم 80 — في إسناده خلاف", 4],
    ["بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ.", "3 مرات", "أبو داود 5088 والترمذي 3388؛ حصن المسلم 86", 3],
    ["رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ ﷺ نَبِيًّا.", "3 مرات", "أبو داود 5072 والترمذي 3389؛ حصن المسلم 87 (اختلاف في تقوية الزيادة)", 3],
    ["اللَّهُمَّ مَا أَمْسَى بِي مِنْ نِعْمَةٍ فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ.", "مرة واحدة", "أبو داود 5073؛ حصن المسلم 81 — في إسناده خلاف", 1],
    ["اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ. اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْكُفْرِ وَالْفَقْرِ، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، لَا إِلَهَ إِلَّا أَنْتَ.", "3 مرات", "أبو داود 5090؛ حصن المسلم 82", 3],
    ["لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.", "10 مرات", "النسائي في عمل اليوم والليلة؛ صحيح الترغيب 1/272؛ حصن المسلم 92", 10],
    ["يَا حَيُّ يَا قَيُّومُ، بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ.", "مرة واحدة", "النسائي في الكبرى 10405؛ حصن المسلم 88", 1],
    ["اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي وَآمِنْ رَوْعَاتِي، اللَّهُمَّ احْفَظْنِي مِنْ بَيْنِ يَدَيَّ وَمِنْ خَلْفِي وَعَنْ يَمِينِي وَعَنْ شِمَالِي وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي.", "مرة واحدة", "أبو داود 5074 وابن ماجه 3871؛ حصن المسلم 84", 1],
    ["أَمْسَيْنَا عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ ﷺ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ حَنِيفًا مُسْلِمًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ.", "مرة واحدة", "مسند أحمد؛ حصن المسلم 90 — في تخصيص المساء خلاف", 1],
    ["أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ.", "100 مرة في اليوم (ذكر عام)", "صحيح مسلم 2702؛ صحيح البخاري 6307", 100],
    ["أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ رَبِّ الْعَالَمِينَ، اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ هَذِهِ اللَّيْلَةِ: فَتْحَهَا، وَنَصْرَهَا، وَنُورَهَا، وَبَرَكَتَهَا، وَهُدَاهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِيهَا وَشَرِّ مَا بَعْدَهَا.", "مرة واحدة", "أبو داود 5084؛ ضعّفه الألباني وحسّن إسناده حصن المسلم 89", 1]
  ],
  daily: [
    ["أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ.", "100 مرة خلال اليوم", "صحيح مسلم 2702؛ صحيح البخاري 6307", 100],
    ["لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.", "100 مرة خلال اليوم", "صحيح مسلم 2691", 100]
  ],
  prayer: [
    ["أَسْتَغْفِرُ اللَّهَ.", "3 مرات", "صحيح مسلم", 3],
    ["اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ.", "مرة واحدة", "صحيح مسلم", 1],
    ["سُبْحَانَ اللَّهِ.", "33 مرة", "صحيح مسلم", 33],
    ["الْحَمْدُ لِلَّهِ.", "33 مرة", "صحيح مسلم", 33],
    ["اللَّهُ أَكْبَرُ.", "33 مرة", "صحيح مسلم", 33],
    ["لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.", "مرة واحدة لإتمام المئة", "صحيح مسلم", 1],
    ["اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ، لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ، لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ، مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ، يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ، وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ، وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ، وَلَا يَئُودُهُ حِفْظُهُمَا، وَهُوَ الْعَلِيُّ الْعَظِيمُ.", "مرة واحدة", "آية الكرسي؛ النسائي في عمل اليوم والليلة؛ صححه الألباني", 1],
    ["قُلْ هُوَ اللَّهُ أَحَدٌ، اللَّهُ الصَّمَدُ، لَمْ يَلِدْ وَلَمْ يُولَدْ، وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ.", "مرة واحدة بعد الصلاة؛ 3 مرات بعد الفجر والمغرب", "أبو داود والترمذي؛ عمل اليوم والليلة", 1],
    ["قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ، مِنْ شَرِّ مَا خَلَقَ، وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ، وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ، وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ.", "مرة واحدة بعد الصلاة؛ 3 مرات بعد الفجر والمغرب", "أبو داود والترمذي؛ عمل اليوم والليلة", 1],
    ["قُلْ أَعُوذُ بِرَبِّ النَّاسِ، مَلِكِ النَّاسِ، إِلَهِ النَّاسِ، مِنْ شَرِّ الْوَسْوَاسِ الْخَنَّاسِ، الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ، مِنَ الْجِنَّةِ وَالنَّاسِ.", "مرة واحدة بعد الصلاة؛ 3 مرات بعد الفجر والمغرب", "أبو داود والترمذي؛ عمل اليوم والليلة", 1],
    ["اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.", "مرة واحدة", "أبو داود 1522؛ النسائي 1303", 1],
    ["اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ، وَلَا مُعْطِيَ لِمَا مَنَعْتَ، وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ.", "مرة واحدة", "صحيح البخاري ومسلم", 1],
    ["لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ. لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَلَا نَعْبُدُ إِلَّا إِيَّاهُ، لَهُ النِّعْمَةُ وَلَهُ الْفَضْلُ وَلَهُ الثَّنَاءُ الْحَسَنُ، لَا إِلَهَ إِلَّا اللَّهُ مُخْلِصِينَ لَهُ الدِّينَ وَلَوْ كَرِهَ الْكَافِرُونَ.", "مرة واحدة", "صحيح مسلم؛ الذكر بعد الصلاة", 1],
    ["اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْجُبْنِ، وَأَعُوذُ بِكَ أَنْ أُرَدَّ إِلَى أَرْذَلِ الْعُمُرِ، وَأَعُوذُ بِكَ مِنْ فِتْنَةِ الدُّنْيَا، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ.", "مرة واحدة (دعاء وارد في بعض صيغ التعقيب)", "صحيح البخاري 2822؛ دعاء دبر الصلاة", 1]
  ]
};

let prayerSession = "Fajr";
function adhkarTarget(item, index) {
  if (currentKind === "prayer" && [7, 8, 9].includes(index) && ["Fajr", "Maghrib"].includes(prayerSession)) return 3;
  return item[3] || 1;
}
const sessionSelect = $("#prayerSession");
sessionSelect.addEventListener("change", () => { prayerSession = sessionSelect.value; renderAdhkar(); });
function adhkarSessionKey() {
  return "noor-adhkar-progress-" + dateKey() + "-" + currentKind + (currentKind === "prayer" ? "-" + prayerSession : "");
}
function getProgress() {
  const raw = safeRead(adhkarSessionKey(), {});
  if (raw && raw.version === 2 && raw.counts && typeof raw.counts === "object" && raw.done && typeof raw.done === "object") {
    const normalized = { version:2, counts:{}, done:{} };
    adhkar[currentKind].forEach((item, index) => {
      const target = adhkarTarget(item, index);
      const value = Number(raw.counts[index]);
      let count = Math.max(0, Math.min(target, Number.isFinite(value) ? Math.floor(value) : 0));
      if (Boolean(raw.done[index])) {
        count = target;
        normalized.done[index] = true;
      }
      normalized.counts[index] = count;
    });
    if (JSON.stringify(normalized) !== JSON.stringify(raw)) setProgress(normalized);
    return normalized;
  }

  const sourceCounts = raw && raw.counts && typeof raw.counts === "object" ? raw.counts : (raw || {});
  const sourceDone = raw && raw.done && typeof raw.done === "object" ? raw.done : {};
  const counts = {};
  const done = {};
  const copyStage = (fromIndex, toIndex, target) => {
    const value = Number(sourceCounts[fromIndex]);
    counts[toIndex] = Math.max(0, Math.min(target, Number.isFinite(value) ? Math.floor(value) : 0));
    if (Boolean(sourceDone[fromIndex])) done[toIndex] = true;
  };

  if (currentKind === "morning" || currentKind === "evening") {
    [1, 1, 100].forEach((target, index) => copyStage(index, index, target));
    [3, 4, 5].forEach((index) => copyStage(3, index, 3));
    copyStage(4, 6, 1);
  } else if (currentKind === "prayer") {
    [3, 1, 33, 33, 33, 1, 1].forEach((target, index) => copyStage(index, index, target));
  }

  const migrated = { version:2, counts, done };
  localStorage.setItem(adhkarSessionKey(), JSON.stringify(migrated));
  return migrated;
}
function setProgress(progress) {
  localStorage.setItem(adhkarSessionKey(), JSON.stringify({ version:2, counts:progress.counts || {}, done:progress.done || {} }));
}
function renderDhikrCard(index, item, progress, stage) {
  const target = adhkarTarget(item, index);
  const count = Math.min(Number(progress.counts[index] || 0), target);
  const done = Boolean(progress.done[index]);
  const reached = count >= target;
  return '<article class="dhikr ' + (done ? "is-complete " : "") + (stage ? "dhikr-stage" : "") + '">' +
    '<p>' + item[0] + '</p><span class="source">المصدر: ' + item[2] + '</span>' +
    '<div class="dhikr-counter"><div class="dhikr-count"><strong>' + count + '</strong><span> / ' + target + '</span><small>العدد المطلوب: ' + item[1] + '</small></div>' +
    (done ? '<div class="dhikr-locked">تم الإنجاز ✓</div>' :
      '<button class="dhikr-bead" type="button" data-i="' + index + '" ' + (reached ? "disabled" : "") + ' aria-label="زيادة عدّ الذكر"><span class="bead-mark">●</span><b>' + (reached ? "اكتمل العد" : "سبّح") + '</b><small>اضغط للعدّ</small></button>') +
    '</div><div class="dhikr-progress"><span style="width:' + Math.round(count / target * 100) + '%"></span></div>' +
    '<div class="dhikr-bottom"><small>' + (done ? "تم تثبيت الإنجاز" : reached ? "اكتمل العدد؛ ثبّت الإنجاز" : "استخدم العداد لإتمام العدد") + '</small>' +
    (done ? '<span class="locked-status done">منجز ✓</span>' :
      '<button class="dhikr-complete" type="button" data-complete="' + index + '" ' + (!reached ? "disabled" : "") + '>' + (reached ? (stage ? "إنهاء المرحلة والانتقال" : "تأكيد الإنجاز") : "أكمل العد أولاً") + '</button>') +
    '</div></article>';
}
function renderAdhkar() {
  const items = adhkar[currentKind];
  const progress = getProgress();
  const completed = items.reduce((total, item, index) => total + (progress.done[index] ? 1 : 0), 0);
  const activeIndex = items.findIndex((item, index) => !progress.done[index]);
  const finished = activeIndex < 0;
  const groupLabels = { morning:"أذكار الصباح", evening:"أذكار المساء", daily:"أذكار يومية", prayer:"أذكار هذه الصلاة" };
  const groupLabel = groupLabels[currentKind] || "الأذكار";
  $("#adhkarList").innerHTML =
    '<div class="stage-head"><span>' + groupLabel + ' • المراحل</span><strong>' + (finished ? items.length : activeIndex + 1) + ' / ' + items.length + '</strong>' +
    '<div class="stage-track"><span style="width:' + Math.round(completed / items.length * 100) + '%"></span></div>' +
    '<small>' + completed + ' من ' + items.length + ' مراحل مكتملة</small></div>' +
    (finished ? '<article class="stage-finished"><strong>أتممت ' + groupLabel + '</strong><p>تقبّل الله منك. يمكنك اختيار مجموعة أخرى أو إعادة هذه المجموعة عند الحاجة.</p><button class="dhikr-restart" type="button">إعادة المجموعة</button></article>' :
      renderDhikrCard(activeIndex, items[activeIndex], progress, true));

  $$(".dhikr-bead").forEach((button) => button.addEventListener("click", () => {
    const index = Number(button.dataset.i);
    const latest = getProgress();
    const target = adhkarTarget(items[index], index);
    if (latest.done[index] || Number(latest.counts[index] || 0) >= target) return;
    latest.counts[index] = Math.min(target, Number(latest.counts[index] || 0) + 1);
    setProgress(latest);
    renderAdhkar();
  }));
  $$(".dhikr-complete").forEach((button) => button.addEventListener("click", () => {
    const index = Number(button.dataset.complete);
    const latest = getProgress();
    const target = adhkarTarget(items[index], index);
    if (latest.done[index] || Number(latest.counts[index] || 0) < target) return;
    latest.done[index] = true;
    setProgress(latest);
    renderAdhkar();
  }));
  $$(".dhikr-restart").forEach((button) => button.addEventListener("click", () => {
    setProgress({ version:2, counts:{}, done:{} });
    renderAdhkar();
  }));
}
$$("[data-kind]").forEach((button) => button.addEventListener("click", () => {
  $$("[data-kind]").forEach((item) => item.classList.remove("active"));
  button.classList.add("active");
  currentKind = button.dataset.kind;
  $("#prayerSessionWrap").hidden = currentKind !== "prayer";
  renderAdhkar();
}));
renderAdhkar();

const reminderDefaults = { morning:"07:00", evening:"17:00", enabledMorning:true, enabledEvening:true };
let reminderSettings = Object.assign({}, reminderDefaults, safeRead("noor-reminders", safeRead("zad-reminders", {})) || {});
$("#morningReminderTime").value = reminderSettings.morning;
$("#eveningReminderTime").value = reminderSettings.evening;
$("#morningReminderEnabled").checked = Boolean(reminderSettings.enabledMorning);
$("#eveningReminderEnabled").checked = Boolean(reminderSettings.enabledEvening);
function saveReminders() {
  reminderSettings = {
    morning:$("#morningReminderTime").value || "07:00",
    evening:$("#eveningReminderTime").value || "17:00",
    enabledMorning:$("#morningReminderEnabled").checked,
    enabledEvening:$("#eveningReminderEnabled").checked
  };
  localStorage.setItem("noor-reminders", JSON.stringify(reminderSettings));
  localStorage.setItem("zad-reminders", JSON.stringify(reminderSettings));
}
["morningReminderTime", "eveningReminderTime", "morningReminderEnabled", "eveningReminderEnabled"].forEach((id) =>
  $("#" + id).addEventListener("change", saveReminders)
);
$("#enableNotifications").addEventListener("click", async () => {
  if (!("Notification" in window)) {
    $("#notificationStatus").textContent = "هذا المتصفح لا يدعم الإشعارات.";
    return;
  }
  if (!("serviceWorker" in navigator)) {
    $("#notificationStatus").textContent = "الإشعارات غير متاحة في هذا المتصفح.";
    return;
  }
  const permission = await Notification.requestPermission();
  $("#notificationStatus").textContent = permission === "granted" ? "تم السماح بالإشعارات على هذا الجهاز." : "لم يتم السماح بالإشعارات.";
  if (permission === "granted") {
    const registration = await navigator.serviceWorker.ready;
    registration.showNotification("زاد المسلم", {
      body:"تم تفعيل تذكيرات الأذكار. ستعمل عند بقاء التطبيق مفتوحاً.",
      icon:"./icon.svg", tag:"zad-enabled"
    });
  }
});
async function checkReminders() {
  if (!("Notification" in window) || Notification.permission !== "granted" || !("serviceWorker" in navigator)) return;
  const now = new Date();
  const currentTime = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  const key = dateKey();
  const items = [
    { kind:"morning", time:reminderSettings.morning, enabled:reminderSettings.enabledMorning, label:"حان وقت أذكار الصباح" },
    { kind:"evening", time:reminderSettings.evening, enabled:reminderSettings.enabledEvening, label:"حان وقت أذكار المساء" }
  ];
  for (const item of items) {
    const sentKey = "zad-reminder-sent-" + key + "-" + item.kind;
    if (item.enabled && item.time === currentTime && !localStorage.getItem(sentKey)) {
      localStorage.setItem(sentKey, "1");
      const registration = await navigator.serviceWorker.ready;
      registration.showNotification("زاد المسلم", {
        body:item.label + "، افتح التطبيق لقراءتها.",
        icon:"./icon.svg", tag:"zad-" + item.kind
      });
    }
  }
}
window.setInterval(checkReminders, 20000);
window.setInterval(checkPrayerAlerts, 10000);
window.addEventListener("focus", checkPrayerAlerts);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkPrayerAlerts(); });
checkReminders();

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  $("#installBtn").hidden = false;
});
$("#installBtn").addEventListener("click", async () => {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    $("#installBtn").hidden = true;
  } else {
    alert("من قائمة المتصفح اختر: إضافة إلى الشاشة الرئيسية");
  }
});
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}