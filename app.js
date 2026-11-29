const API_VERSION = "5.199";

const NICHE_KEYWORDS = {
  "холсты и портреты по фото": ["холст", "портрет", "картин", "подрамник", "арт"],
  "кружки, футболки и сувениры": ["кружк", "футболк", "сувенир", "чехл", "брелок", "подушк", "подар"],
  "фотопечать и постеры": ["фото на документы", "фотопечать", "ксерокс", "распечатка", "постер", "фотосалон"]
};

let isRunning = false;
let validResults = [];

const tokenInput = document.getElementById("vkToken");
const daysInput = document.getElementById("daysLimit");
const groupListInput = document.getElementById("groupList");
const stopWordsInput = document.getElementById("stopWords");
const templateInput = document.getElementById("templateOffer");

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const downloadTxtBtn = document.getElementById("downloadTxtBtn");
const downloadCsvBtn = document.getElementById("downloadCsvBtn");

const progressWrapper = document.getElementById("progressWrapper");
const progressFill = document.getElementById("progressFill");
const progressStats = document.getElementById("progressStats");
const resultsBody = document.getElementById("resultsBody");
const foundCount = document.getElementById("foundCount");
const logBox = document.getElementById("logBox");

// Загружаем сохранённый токен из localStorage
if (localStorage.getItem("vk_parser_token")) {
  tokenInput.value = localStorage.getItem("vk_parser_token");
}

tokenInput.addEventListener("input", () => {
  localStorage.setItem("vk_parser_token", tokenInput.value.trim());
});

function log(msg) {
  const time = new Date().toLocaleTimeString();
  logBox.textContent += `\n[${time}] ${msg}`;
  logBox.scrollTop = logBox.scrollHeight;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// JSONP-запрос к VK API (позволяет работать напрямую с GitHub Pages без CORS-блокировок)
function callVkApi(method, params) {
  return new Promise((resolve, reject) => {
    const callbackName = "vk_cb_" + Math.random().toString(36).substring(2, 10);
    const urlParams = new URLSearchParams({
      ...params,
      v: API_VERSION,
      callback: callbackName
    });

    const script = document.createElement("script");
    script.src = `https://api.vk.com/method/${method}?${urlParams.toString()}`;

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("Таймаут запроса к VK API"));
    }, 10000);

    function cleanup() {
      clearTimeout(timeout);
      delete window[callbackName];
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    window[callbackName] = (data) => {
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("Ошибка сети при обращении к VK API"));
    };

    document.body.appendChild(script);
  });
}

function extractScreenName(rawLine) {
  let line = rawLine.trim();
  if (!line) return null;
  line = line.replace(/^https?:\/\/(m\.)?vk\.com\//i, "");
  line = line.split("?")[0].split("#")[0].replace(/\/+$/, "");
  if (line.startsWith("public") && /^public\d+$/.test(line)) {
    return line.replace("public", "");
  }
  if (line.startsWith("club") && /^club\d+$/.test(line)) {
    return line.replace("club", "");
  }
  return line;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderRow(item) {
  if (validResults.length === 1) {
    resultsBody.innerHTML = "";
  }
  const tr = document.createElement("tr");
  const badges = item.niches.map(n => `<span class="badge">${escapeHtml(n)}</span>`).join(" ");
  const siteHtml = item.site && item.site !== "Нет"
    ? `<a href="${escapeHtml(item.site.startsWith("http") ? item.site : "https://" + item.site)}" target="_blank" rel="noopener">${escapeHtml(item.site)}</a>`
    : "—";

  tr.innerHTML = `
    <td><strong>${escapeHtml(item.name)}</strong><br><a href="${escapeHtml(item.vkUrl)}" target="_blank" rel="noopener">${escapeHtml(item.vkUrl)}</a></td>
    <td>${escapeHtml(item.city)}</td>
    <td>${badges}</td>
    <td>${escapeHtml(item.lastDate)}</td>
    <td>${siteHtml}</td>
    <td>${escapeHtml(item.contacts)}</td>
  `;
  resultsBody.appendChild(tr);
  foundCount.textContent = validResults.length;
}

startBtn.addEventListener("click", async () => {
  const token = tokenInput.value.trim();
  if (!token) {
    alert("Пожалуйста, вставьте ваш VK_TOKEN.");
    return;
  }

  const rawLines = groupListInput.value.split("\n").map(extractScreenName).filter(Boolean);
  const uniqueGroups = [...new Set(rawLines)];

  if (uniqueGroups.length === 0) {
    alert("Добавьте хотя бы одну ссылку или ID группы ВК.");
    return;
  }

  const daysLimit = parseInt(daysInput.value, 10) || 14;
  const cutoffTs = Math.floor(Date.now() / 1000) - daysLimit * 86400;
  const stopWords = stopWordsInput.value
    .split(",")
    .map(w => w.trim().toLowerCase())
    .filter(Boolean);
  const baseTemplate = templateInput.value.trim();

  isRunning = true;
  validResults = [];
  resultsBody.innerHTML = `<tr><td colspan="6" class="empty-state">Идёт проверка...</td></tr>`;
  foundCount.textContent = "0";
  logBox.textContent = "Запуск проверки...";
  progressWrapper.style.display = "block";

  startBtn.disabled = true;
  stopBtn.disabled = false;
  downloadTxtBtn.disabled = true;
  downloadCsvBtn.disabled = true;

  for (let i = 0; i < uniqueGroups.length; i++) {
    if (!isRunning) {
      log("Проверка остановлена пользователем.");
      break;
    }

    const screenName = uniqueGroups[i];
    const pct = Math.round(((i + 1) / uniqueGroups.length) * 100);
    progressFill.style.width = `${pct}%`;
    progressStats.textContent = `Обработано: ${i + 1} / ${uniqueGroups.length} | Найдено активных: ${validResults.length}`;

    try {
      const infoRes = await callVkApi("groups.getById", {
        group_id: screenName,
        fields: "description,status,site,contacts,city",
        access_token: token
      });

      if (infoRes.error) {
        log(`[Ошибка] ${screenName}: ${infoRes.error.error_msg}`);
        if (infoRes.error.error_code === 5) {
          log("Остановка: неверный или истёкший VK_TOKEN.");
          break;
        }
        await sleep(350);
        continue;
      }

      const group = infoRes.response?.groups?.[0] || infoRes.response?.[0];
      if (!group) {
        log(`[Пропуск] ${screenName}: группа не найдена`);
        await sleep(350);
        continue;
      }

      const gid = group.id;
      const name = group.name || screenName;
      const desc = `${group.description || ""} ${group.status || ""} ${name}`.toLowerCase();

      if (stopWords.some(sw => desc.includes(sw))) {
        log(`[Отсев B2B] ${name}`);
        await sleep(350);
        continue;
      }

      await sleep(350);

      const wallRes = await callVkApi("wall.get", {
        owner_id: -gid,
        count: 3,
        access_token: token
      });

      if (wallRes.error) {
        log(`[Закрытая стена / ошибка] ${name}: ${wallRes.error.error_msg}`);
        await sleep(350);
        continue;
      }

      const items = wallRes.response?.items || [];
      if (items.length === 0) {
        log(`[Пустая стена] ${name}`);
        await sleep(350);
        continue;
      }

      const latestPostDate = Math.max(...items.map(it => it.date));
      if (latestPostDate < cutoffTs) {
        const oldDate = new Date(latestPostDate * 1000).toISOString().slice(0, 10);
        log(`[Заброшена] ${name} (последний пост: ${oldDate})`);
        await sleep(350);
        continue;
      }

      const recentTexts = items.map(it => (it.text || "").toLowerCase()).join(" ");
      const fullText = `${desc} ${recentTexts}`;

      let detectedNiches = Object.entries(NICHE_KEYWORDS)
        .filter(([, words]) => words.some(w => fullText.includes(w)))
        .map(([label]) => label);

      if (detectedNiches.length === 0) {
        detectedNiches = ["локальная фотопечать и сувениры"];
      }

      const contactsArr = [];
      for (const c of (group.contacts || [])) {
        if (c.user_id) {
          contactsArr.push(`https://vk.com/id${c.user_id}${c.desc ? ` (${c.desc})` : ""}`);
        } else if (c.phone) {
          contactsArr.push(c.phone);
        } else if (c.email) {
          contactsArr.push(c.email);
        }
      }

      const lastDate = new Date(latestPostDate * 1000).toISOString().slice(0, 10);
      const city = group.city?.title || "Не указан";
      const site = group.site || "Нет";
      const vkUrl = `https://vk.com/${group.screen_name || "club" + gid}`;
      const contacts = contactsArr.length > 0 ? contactsArr.join(", ") : "через сообщения группы";

      const customOffer = baseTemplate
        .replace(/\{NICHE\}/g, detectedNiches.join(", "))
        .replace(/\{CITY\}/g, city);

      const entry = {
        name,
        city,
        niches: detectedNiches,
        lastDate,
        vkUrl,
        site,
        contacts,
        customOffer
      };

      validResults.push(entry);
      renderRow(entry);
      log(`[ОК] ${name} (${city}) — пост от ${lastDate}`);
    } catch (err) {
      log(`[Сбой] ${screenName}: ${err.message}`);
    }

    await sleep(350);
  }

  isRunning = false;
  startBtn.disabled = false;
  stopBtn.disabled = true;

  if (validResults.length > 0) {
    downloadTxtBtn.disabled = false;
    downloadCsvBtn.disabled = false;
  } else {
    resultsBody.innerHTML = `<tr><td colspan="6" class="empty-state">Подходящих активных сообществ не найдено.</td></tr>`;
  }

  log(`Готово! Всего найдено активных площадок: ${validResults.length}`);
});

stopBtn.addEventListener("click", () => {
  isRunning = false;
  stopBtn.disabled = true;
});

downloadTxtBtn.addEventListener("click", () => {
  const content = validResults.map(r => (
    `Название: ${r.name}\n` +
    `Город: ${r.city}\n` +
    `Специализация: ${r.niches.join(", ")}\n` +
    `Дата последнего поста: ${r.lastDate}\n` +
    `ВК: ${r.vkUrl}\n` +
    `Сайт / ТГ: ${r.site}\n` +
    `Контакты админа: ${r.contacts}\n` +
    `Персонализированный шаблон: ${r.customOffer}\n` +
    `${"-".repeat(55)}`
  )).join("\n");

  downloadFile(content, "baza_pechat_malye_goroda.txt", "text/plain;charset=utf-8");
});

downloadCsvBtn.addEventListener("click", () => {
  const header = ["Название", "Город", "Специализация", "Последний пост", "ВК", "Сайт / ТГ", "Контакты админа", "Шаблон оффера"];
  const rows = validResults.map(r => [
    r.name,
    r.city,
    r.niches.join("; "),
    r.lastDate,
    r.vkUrl,
    r.site,
    r.contacts,
    r.customOffer
  ].map(val => `"${String(val).replace(/"/g, '""')}"`).join(";"));

  const csvContent = "\uFEFF" + [header.join(";"), ...rows].join("\n");
  downloadFile(csvContent, "baza_pechat_malye_goroda.csv", "text/csv;charset=utf-8");
});

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
