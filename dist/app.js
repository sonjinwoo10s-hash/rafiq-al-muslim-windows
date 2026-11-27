// ====== Configuration & State ======
const REPO_BASE = "https://sonjinwoo10s-hash.github.io/adhan-repo/";
const MUEZZINS_URL = REPO_BASE + "muezzins.json";

const CITIES = [
  { name: "القاهرة، مصر", lat: 30.0444, lng: 31.2357, tz: 2 },
  { name: "الجيزة، مصر", lat: 30.0131, lng: 31.2089, tz: 2 },
  { name: "الإسكندرية، مصر", lat: 31.2001, lng: 29.9187, tz: 2 },
  { name: "مكة المكرمة، السعودية", lat: 21.3891, lng: 39.8579, tz: 3 },
  { name: "المدينة المنورة، السعودية", lat: 24.5247, lng: 39.5692, tz: 3 },
  { name: "الرياض، السعودية", lat: 24.7136, lng: 46.6753, tz: 3 }
];

const WIRD_ITEMS = [
  { id: "sabah", title: "أذكار الصباح" },
  { id: "masaa", title: "أذكار المساء" },
  { id: "quran", title: "ورد القرآن اليومي" },
  { id: "witr", title: "صلاة الوتر" }
];

let cityIdx = parseInt(localStorage.getItem("cityIdx") || "0", 10);
let muezzins = [];
let selectedMuezzin = JSON.parse(localStorage.getItem("selectedMuezzin") || "null");
let audioEl = document.getElementById("azan-audio");
let isPlaying = false;
let lastPlayedPrayer = "";

// ====== Navigation & Theme ======
document.querySelectorAll(".nav-item").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("page-" + btn.dataset.page).classList.add("active");
  });
});

const themeBtn = document.getElementById("theme-toggle");
if (localStorage.getItem("theme") === "light") {
  document.body.classList.add("light-mode");
  themeBtn.textContent = "🌙";
}
themeBtn.addEventListener("click", () => {
  document.body.classList.toggle("light-mode");
  const isLight = document.body.classList.contains("light-mode");
  localStorage.setItem("theme", isLight ? "light" : "dark");
  themeBtn.textContent = isLight ? "🌙" : "☀";
});

// Greeting
const hr = new Date().getHours();
document.getElementById("greeting-text").textContent =
  hr < 12 ? "صباح الخير، لا تنسَ أذكار الصباح" : "مساء الخير، لا تنسَ أذكار المساء";

// ====== Offline Astronomical Prayer Calculator (Egyptian Survey: Fajr 19.5°, Isha 17.5°) ======
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
function calcPrayerTimes(date, lat, lng, tz) {
  const jd = Math.floor(date.getTime() / 86400000) + 2440587.5;
  const d = jd - 2451545.0;
  const g = (357.529 + 0.98560028 * d) % 360;
  const q = (280.459 + 0.98564736 * d) % 360;
  const L = (q + 1.915 * Math.sin(g * D2R) + 0.020 * Math.sin(2 * g * D2R)) % 360;
  const e = 23.439 - 0.00000036 * d;
  const RA = Math.atan2(Math.cos(e * D2R) * Math.sin(L * D2R), Math.cos(L * D2R)) * R2D / 15;
  const decl = Math.asin(Math.sin(e * D2R) * Math.sin(L * D2R)) * R2D;
  const eqT = (q / 15) - ((RA + 24) % 24);
  const dhuhr = 12 + tz - (lng / 15) - eqT;

  function timeForAngle(angle, isMorning) {
    const cosH = (-Math.sin(angle * D2R) - Math.sin(lat * D2R) * Math.sin(decl * D2R)) /
                 (Math.cos(lat * D2R) * Math.cos(decl * D2R));
    const H = Math.acos(Math.max(-1, Math.min(1, cosH))) * R2D / 15;
    return isMorning ? dhuhr - H : dhuhr + H;
  }

  const fajr = timeForAngle(19.5, true);
  const sunrise = timeForAngle(0.833, true);
  const asrAngle = -Math.atan(1 / (1 + Math.tan(Math.abs(lat - decl) * D2R))) * R2D;
  const asr = timeForAngle(asrAngle, false);
  const maghrib = timeForAngle(0.833, false);
  const isha = timeForAngle(17.5, false);

  const nightDuration = (fajr + 24) - maghrib;
  const midnight = (maghrib + nightDuration / 2) % 24;
  const lastThird = (maghrib + (nightDuration * 2) / 3) % 24;

  return [
    { key: "fajr", name: "الفجر", hours: fajr },
    { key: "dhuhr", name: "الظهر", hours: dhuhr },
    { key: "asr", name: "العصر", hours: asr },
    { key: "maghrib", name: "المغرب", hours: maghrib },
    { key: "isha", name: "العشاء", hours: isha }
  ].map(p => ({ ...p, date: hoursToDate(date, p.hours) }))
   .concat([{ key: "midnight", hours: midnight }, { key: "lastThird", hours: lastThird }]);
}

function hoursToDate(base, h) {
  const d = new Date(base);
  const totalMin = Math.round(((h + 24) % 24) * 60);
  d.setHours(Math.floor(totalMin / 60), totalMin % 60, 0, 0);
  return d;
}

function formatTime12(h) {
  const totalMin = Math.round(((h + 24) % 24) * 60);
  let hr = Math.floor(totalMin / 60) % 24;
  const min = totalMin % 60;
  const suffix = hr >= 12 ? "م" : "ص";
  hr = hr % 12 || 12;
  return `${hr}:${String(min).padStart(2, "0")} ${suffix}`;
}

// ====== Render UI ======
function getTodayKey() { return new Date().toISOString().slice(0, 10); }

function renderDates() {
  const now = new Date();
  document.getElementById("hijri-date").textContent =
    new Intl.DateTimeFormat("ar-SA-u-ca-islamic", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);
  document.getElementById("gregorian-date").textContent =
    new Intl.DateTimeFormat("ar-EG", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);
}

function renderPrayers() {
  const city = CITIES[cityIdx];
  document.getElementById("city-name").textContent = city.name;
  const now = new Date();
  const res = calcPrayerTimes(now, city.lat, city.lng, city.tz);
  const prayers = res.slice(0, 5);
  const midnight = res[5].hours;
  const lastThird = res[6].hours;

  document.getElementById("midnight-time").textContent = formatTime12(midnight);
  document.getElementById("last-third-time").textContent = formatTime12(lastThird);

  let next = prayers.find(p => p.date > now);
  if (!next) {
    const tomorrow = new Date(now.getTime() + 86400000);
    const tFajr = calcPrayerTimes(tomorrow, city.lat, city.lng, city.tz)[0];
    next = { ...tFajr, date: new Date(tomorrow.setHours(tFajr.date.getHours(), tFajr.date.getMinutes(), 0, 0)) };
  }

  document.getElementById("next-prayer-name").textContent = next.name;
  const diffSec = Math.max(0, Math.floor((next.date - now) / 1000));
  const hh = String(Math.floor(diffSec / 3600)).padStart(2, "0");
  const mm = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
  const ss = String(diffSec % 60).padStart(2, "0");
  document.getElementById("countdown").textContent = `${hh}:${mm}:${ss}`;

  // Trigger Azan automatically
  if (diffSec === 0 && lastPlayedPrayer !== next.key + getTodayKey()) {
    lastPlayedPrayer = next.key + getTodayKey();
    playCurrentAzan();
  }

  const doneMap = JSON.parse(localStorage.getItem("prayers_" + getTodayKey()) || "{}");
  const totalLogged = parseInt(localStorage.getItem("totalPrayersLogged") || "0", 10);
  document.getElementById("prayer-log-count").textContent = totalLogged;

  const grid = document.getElementById("prayers-grid");
  grid.innerHTML = prayers.map(p => {
    const isNext = p.key === next.key;
    const isDone = !!doneMap[p.key];
    return `
      <div class="prayer-item ${isNext ? "next" : ""} ${isDone ? "done" : ""}" onclick="togglePrayer('${p.key}')">
        <div class="p-name">${p.name}</div>
        <div class="p-time">${formatTime12(p.hours)}</div>
        <div class="p-check">${isDone ? "✓" : ""}</div>
      </div>`;
  }).join("");
}

window.togglePrayer = function(key) {
  const k = "prayers_" + getTodayKey();
  const doneMap = JSON.parse(localStorage.getItem(k) || "{}");
  let total = parseInt(localStorage.getItem("totalPrayersLogged") || "0", 10);
  if (doneMap[key]) { delete doneMap[key]; total = Math.max(0, total - 1); }
  else { doneMap[key] = true; total += 1; }
  localStorage.setItem(k, JSON.stringify(doneMap));
  localStorage.setItem("totalPrayersLogged", String(total));
  renderPrayers();
};

document.getElementById("city-btn").addEventListener("click", () => {
  cityIdx = (cityIdx + 1) % CITIES.length;
  localStorage.setItem("cityIdx", String(cityIdx));
  renderPrayers();
});

// ====== Wird ======
function renderWird() {
  const k = "wird_" + getTodayKey();
  const done = JSON.parse(localStorage.getItem(k) || "{}");
  const count = Object.keys(done).length;
  document.getElementById("wird-progress").textContent = `${Math.round((count / WIRD_ITEMS.length) * 100)}% مكتمل`;
  document.getElementById("wird-list").innerHTML = WIRD_ITEMS.map(w => `
    <div class="wird-item ${done[w.id] ? "done" : ""}" onclick="toggleWird('${w.id}')">
      <span>${w.title}</span>
      <span>${done[w.id] ? "✅" : "⬜"}</span>
    </div>
  `).join("");
}
window.toggleWird = function(id) {
  const k = "wird_" + getTodayKey();
  const done = JSON.parse(localStorage.getItem(k) || "{}");
  if (done[id]) delete done[id]; else done[id] = true;
  localStorage.setItem(k, JSON.stringify(done));
  renderWird();
};

// ====== Muezzins Integration (adhan-repo) ======
async function loadMuezzins() {
  try {
    const res = await fetch(MUEZZINS_URL);
    const data = await res.json();
    muezzins = Array.isArray(data) ? data : (data.muezzins || []);
    localStorage.setItem("cachedMuezzins", JSON.stringify(muezzins));
  } catch {
    muezzins = JSON.parse(localStorage.getItem("cachedMuezzins") || "[]");
  }
  if (!selectedMuezzin && muezzins.length > 0) {
    selectedMuezzin = muezzins[0];
    localStorage.setItem("selectedMuezzin", JSON.stringify(selectedMuezzin));
  }
  updateMuezzinUI();
}

function getAudioUrl(m) {
  const raw = m.url || m.audio || m.file || m.path || "";
  if (raw.startsWith("http")) return raw;
  return REPO_BASE + raw.replace(/^\/+/, "");
}

function updateMuezzinUI() {
  document.getElementById("current-muezzin-name").textContent =
    selectedMuezzin ? (selectedMuezzin.name || selectedMuezzin.title || "مؤذن") : "لا يوجد مؤذن محدد";
}

function playCurrentAzan() {
  if (!selectedMuezzin) return;
  audioEl.src = getAudioUrl(selectedMuezzin);
  audioEl.play().then(() => {
    isPlaying = true;
    document.getElementById("preview-btn").textContent = "⏹";
  }).catch(() => {});
}

document.getElementById("preview-btn").addEventListener("click", () => {
  if (isPlaying) {
    audioEl.pause(); audioEl.currentTime = 0; isPlaying = false;
    document.getElementById("preview-btn").textContent = "▶";
  } else {
    playCurrentAzan();
  }
});
audioEl.addEventListener("ended", () => {
  isPlaying = false;
  document.getElementById("preview-btn").textContent = "▶";
});

const modal = document.getElementById("muezzin-modal");
document.getElementById("open-muezzins-btn").addEventListener("click", () => {
  modal.classList.add("open");
  const list = document.getElementById("muezzin-list");
  if (!muezzins.length) {
    list.innerHTML = "<p>تأكد من اتصالك بالإنترنت لتحميل قائمة المؤذنين لأول مرة.</p>";
    return;
  }
  list.innerHTML = muezzins.map((m, idx) => {
    const name = m.name || m.title || `مؤذن ${idx + 1}`;
    const isSel = selectedMuezzin && (selectedMuezzin.name === m.name);
    return `
      <div class="muezzin-row ${isSel ? "selected" : ""}">
        <span>${name}</span>
        <button class="muezzin-btn" onclick="selectMuezzin(${idx})">${isSel ? "مُختار ✓" : "اختيار"}</button>
      </div>`;
  }).join("");
});
document.getElementById("close-modal-btn").addEventListener("click", () => modal.classList.remove("open"));
window.selectMuezzin = function(idx) {
  selectedMuezzin = muezzins[idx];
  localStorage.setItem("selectedMuezzin", JSON.stringify(selectedMuezzin));
  updateMuezzinUI();
  modal.classList.remove("open");
};

// Init
renderDates();
renderPrayers();
renderWird();
loadMuezzins();
setInterval(renderPrayers, 1000);
