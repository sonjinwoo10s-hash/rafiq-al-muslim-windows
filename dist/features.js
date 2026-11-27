// ====== 1. QURAN MODULE ======
let surahsList = [];
let readerFontSize = parseInt(localStorage.getItem("quranFontSize") || "22", 10);

async function initQuran() {
  const grid = document.getElementById("surah-grid");
  try {
    const cached = localStorage.getItem("surahsList");
    if (cached) {
      surahsList = JSON.parse(cached);
    } else {
      const res = await fetch("https://api.alquran.cloud/v1/surah");
      const json = await res.json();
      surahsList = json.data || [];
      localStorage.setItem("surahsList", JSON.stringify(surahsList));
    }
    renderSurahs(surahsList);
  } catch {
    grid.innerHTML = "<p>يرجى الاتصال بالإنترنت لتحميل فهرس المصحف لأول مرة.</p>";
  }
}

function renderSurahs(list) {
  const grid = document.getElementById("surah-grid");
  grid.innerHTML = list.map(s => `
    <div class="surah-card" onclick="openSurah(${s.number}, '${s.name}')">
      <div>
        <div style="font-weight:700;">${s.name}</div>
        <div style="font-size:0.78rem; color:var(--text-muted);">${s.numberOfAyahs} آية</div>
      </div>
      <div class="surah-num">${s.number}</div>
    </div>
  `).join("");
}

document.getElementById("surah-search").addEventListener("input", e => {
  const q = e.target.value.trim();
  renderSurahs(surahsList.filter(s => s.name.includes(q) || String(s.number) === q));
});

window.openSurah = async function(num, name) {
  document.getElementById("quran-list-view").style.display = "none";
  document.getElementById("quran-reader-view").style.display = "block";
  document.getElementById("reader-surah-title").textContent = name;
  const container = document.getElementById("ayah-container");
  container.style.fontSize = readerFontSize + "px";
  container.innerHTML = "جاري تحميل السورة...";

  try {
    const cacheKey = "surah_" + num;
    let ayahs = JSON.parse(localStorage.getItem(cacheKey) || "null");
    if (!ayahs) {
      const res = await fetch(`https://api.alquran.cloud/v1/surah/${num}`);
      const json = await res.json();
      ayahs = json.data.ayahs;
      localStorage.setItem(cacheKey, JSON.stringify(ayahs));
    }
    container.innerHTML = ayahs.map(a => `${a.text} <span class="ayah-num">${a.numberInSurah}</span>`).join(" ");
  } catch {
    container.innerHTML = "تعذر تحميل السورة. تأكد من اتصالك بالإنترنت.";
  }
};

document.getElementById("back-to-surahs").addEventListener("click", () => {
  document.getElementById("quran-reader-view").style.display = "none";
  document.getElementById("quran-list-view").style.display = "block";
});
document.getElementById("font-inc").addEventListener("click", () => {
  readerFontSize = Math.min(36, readerFontSize + 2);
  localStorage.setItem("quranFontSize", String(readerFontSize));
  document.getElementById("ayah-container").style.fontSize = readerFontSize + "px";
});
document.getElementById("font-dec").addEventListener("click", () => {
  readerFontSize = Math.max(16, readerFontSize - 2);
  localStorage.setItem("quranFontSize", String(readerFontSize));
  document.getElementById("ayah-container").style.fontSize = readerFontSize + "px";
});

// ====== 2. AZKAR & TASBIH ======
const AZKAR_DATA = {
  sabah: [
    { text: "أصبحنا وأصبح الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير.", count: 1 },
    { text: "اللهم بك أصبحنا وبك أمسينا وبك نحيا وبك نموت وإليك النشور.", count: 1 },
    { text: "بسم الله الذي لا يضر مع اسمه شيء في الأرض ولا في السماء وهو السميع العليم.", count: 3 },
    { text: "رضيت بالله رباً، وبالإسلام ديناً، وبمحمد صلى الله عليه وسلم نبياً.", count: 3 },
    { text: "سبحان الله وبحمده.", count: 100 }
  ],
  masaa: [
    { text: "أمسينا وأمسى الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير.", count: 1 },
    { text: "اللهم بك أمسينا وبك أصبحنا وبك نحيا وبك نموت وإليك المصير.", count: 1 },
    { text: "أعوذ بكلمات الله التامات من شر ما خلق.", count: 3 },
    { text: "اللهم إني أسألك العفو والعافية في الدنيا والآخرة.", count: 1 }
  ],
  prayer: [
    { text: "أستغفر الله (ثلاثاً) اللهم أنت السلام ومنك السلام تباركت يا ذا الجلال والإكرام.", count: 1 },
    { text: "سبحان الله.", count: 33 },
    { text: "الحمد لله.", count: 33 },
    { text: "الله أكبر.", count: 33 }
  ]
};

let azkarState = {};
function renderAzkar(cat) {
  const cont = document.getElementById("azkar-container");
  const tasbih = document.getElementById("tasbih-view");
  if (cat === "tasbih") {
    cont.style.display = "none";
    tasbih.style.display = "block";
    return;
  }
  cont.style.display = "block";
  tasbih.style.display = "none";
  const items = AZKAR_DATA[cat] || [];
  cont.innerHTML = items.map((item, i) => {
    const key = `${cat}_${i}`;
    const rem = azkarState[key] !== undefined ? azkarState[key] : item.count;
    return `
      <div class="zikr-card ${rem === 0 ? "done" : ""}" onclick="decZikr('${cat}', ${i}, ${item.count})">
        <div style="line-height:1.8;">${item.text}</div>
        <div class="zikr-footer">
          <span>اضغط للعد</span>
          <strong>${rem === 0 ? "تم بحمد الله ✓" : "المتبقي: " + rem}</strong>
        </div>
      </div>`;
  }).join("");
}

window.decZikr = function(cat, i, max) {
  const key = `${cat}_${i}`;
  const cur = azkarState[key] !== undefined ? azkarState[key] : max;
  if (cur > 0) azkarState[key] = cur - 1;
  renderAzkar(cat);
};

document.querySelectorAll("[data-azkar]").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-azkar]").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    renderAzkar(btn.dataset.azkar);
  });
});

let tasbihCount = 0;
let tasbihTotal = parseInt(localStorage.getItem("tasbihTotal") || "0", 10);
document.getElementById("tasbih-total").textContent = tasbihTotal;
document.getElementById("tasbih-btn").addEventListener("click", () => {
  tasbihCount++; tasbihTotal++;
  localStorage.setItem("tasbihTotal", String(tasbihTotal));
  document.getElementById("tasbih-btn").textContent = tasbihCount;
  document.getElementById("tasbih-total").textContent = tasbihTotal;
});
document.getElementById("tasbih-reset").addEventListener("click", () => {
  tasbihCount = 0;
  document.getElementById("tasbih-btn").textContent = "0";
});

// ====== 3. HADITH MODULE ======
const HADITH_BOOKS = [
  { id: "ara-bukhari", name: "صحيح البخاري" },
  { id: "ara-muslim", name: "صحيح مسلم" },
  { id: "ara-tirmidhi", name: "جامع الترمذي" },
  { id: "ara-nasai", name: "سنن النسائي" },
  { id: "ara-abudawud", name: "سنن أبي داود" },
  { id: "ara-ibnmajah", name: "سنن ابن ماجه" }
];

function initHadith() {
  const bar = document.getElementById("hadith-books-bar");
  bar.innerHTML = HADITH_BOOKS.map(b =>
    `<button class="tab-btn" onclick="loadHadithBook('${b.id}', this)">${b.name}</button>`
  ).join("");
}

window.loadHadithBook = async function(bookId, btnEl) {
  document.querySelectorAll("#hadith-books-bar .tab-btn").forEach(b => b.classList.remove("active"));
  btnEl.classList.add("active");
  const cont = document.getElementById("hadith-content");
  cont.innerHTML = "جاري تحميل الأحاديث...";
  try {
    let hadiths = JSON.parse(localStorage.getItem("hadith_" + bookId) || "null");
    if (!hadiths) {
      const res = await fetch(`https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${bookId}.min.json`);
      const json = await res.json();
      hadiths = (json.hadiths || []).slice(0, 50);
      localStorage.setItem("hadith_" + bookId, JSON.stringify(hadiths));
    }
    cont.innerHTML = hadiths.map(h => `
      <div style="padding:14px 0; border-bottom:1px solid var(--border-color); line-height:1.9;">
        <div style="color:var(--gold-soft); font-size:0.82rem; margin-bottom:4px;">حديث رقم ${h.hadithnumber}</div>
        <div>${h.text}</div>
      </div>
    `).join("");
  } catch {
    cont.innerHTML = "تعذر تحميل الكتاب. تأكد من اتصالك بالإنترنت.";
  }
};

// ====== 4. ACCORDIONS & BACKUP ======
document.querySelectorAll(".accordion-header").forEach(hdr => {
  hdr.addEventListener("click", () => hdr.parentElement.classList.toggle("open"));
});

document.getElementById("export-backup-btn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(localStorage)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "rafiq-al-muslim-backup.json";
  a.click();
});

document.getElementById("import-backup-btn").addEventListener("click", () => {
  document.getElementById("import-file-input").click();
});
document.getElementById("import-file-input").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      Object.keys(data).forEach(k => localStorage.setItem(k, data[k]));
      location.reload();
    } catch {}
  };
  reader.readAsText(file);
});

// Init Phase 4
initQuran();
renderAzkar("sabah");
initHadith();
