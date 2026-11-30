const API_VERSION = "5.199";

// Малые города России (население ~25–150 тыс. чел.)
const SMALL_CITIES_PRESET = [
  "Сызрань", "Березники", "Нефтекамск", "Альметьевск", "Ковров",
  "Муром", "Армавир", "Пятигорск", "Миасс", "Златоуст",
  "Каменск-Уральский", "Рыбинск", "Северодвинск", "Елец", "Балаково",
  "Новомосковск", "Димитровград", "Первоуральск", "Невинномысск", "Октябрьский",
  "Камышин", "Арзамас", "Ачинск", "Ноябрьск", "Евпатория",
  "Котлас", "Ухта", "Глазов", "Воткинск", "Чайковский",
  "Бугульма", "Зеленодольск", "Салават", "Стерлитамак", "Копейск",
  "Батайск", "Новочеркасск", "Обнинск", "Серпухов", "Орехово-Зуево",
  "Ногинск", "Электросталь", "Коломна", "Домодедово", "Раменское",
  "Пушкино", "Щёлково", "Жуковский", "Бердск", "Северск",
  "Рубцовск", "Кызыл", "Абакан", "Магадан", "Южно-Сахалинск"
];

// Средние города России (население ~150–700 тыс. чел.)
const MEDIUM_CITIES_PRESET = [
  "Киров", "Тольятти", "Набережные Челны", "Ульяновск", "Рязань",
  "Ижевск", "Ярославль", "Оренбург", "Томск", "Кемерово",
  "Новокузнецк", "Пенза", "Липецк", "Тула", "Курск",
  "Тверь", "Иваново", "Брянск", "Белгород", "Ставрополь",
  "Сочи", "Магнитогорск", "Нижний Тагил", "Сургут", "Череповец",
  "Волжский", "Энгельс", "Таганрог", "Шахты", "Братск",
  "Ангарск", "Бийск", "Прокопьевск", "Норильск", "Сыктывкар",
  "Нижнекамск", "Старый Оскол", "Севастополь", "Симферополь", "Калининград",
  "Чебоксары", "Вологда", "Курган", "Смоленск", "Калуга",
  "Орёл", "Владимир", "Чита", "Саранск", "Тамбов",
  "Мурманск", "Петрозаводск", "Кострома", "Нижневартовск", "Новороссийск", "Йошкар-Ола"
];

const ALL_KNOWN_CITIES = [...SMALL_CITIES_PRESET, ...MEDIUM_CITIES_PRESET].map(c => c.toLowerCase());

// Признаки реальной студии печати (а не просто художника/иллюстратора)
const PRINT_STUDIO_MARKERS = [
  "студия печати", "печать на", "напечатаем", "собственное производство",
  "плоттер", "сублимац", "dtf", "термоперенос", "уф-печать", "уф печать",
  "подрамник", "фотосалон", "фотоцентр", "копицентр", "напечатать", "изготовление фото"
];

// Признаки того, что человек именно рисует вручную/цифрой, а не печатает
const DRAW_ONLY_MARKERS = [
  "рисую на заказ", "нарисую портрет", "от руки", "акварель", "маслом",
  "карандаш", "скетч", "иллюстратор", "цифровой художник", "прорисовка",
  "шарж", "арт-портрет от руки", "рисунок по фото"
];

// Что именно печатают
const PRINT_TECH_KEYWORDS = {
  "холсты и портреты": ["холст", "подрамник", "модульн", "фотокартин"],
  "кружки, футболки и сувениры": ["кружк", "футболк", "сувенир", "чехл", "брелок", "подушк", "свитшот", "худи"],
  "постеры, фото и декор": ["постер", "фотопечать", "фото на документы", "наклейк", "стикерпак", "фотозона"]
};

// Готовые услуги печати разных стилей на день рождения / праздник
const HOLIDAY_STYLE_KEYWORDS = {
  "день рождения / юбилей": ["день рождения", "днём рождения", "юбилей", "именинник", "с днём рождения", "празднич"],
  "поп-арт / комикс / гранж / ретро": ["поп-арт", "поп арт", "комикс", "гранж", "ретро", "винтаж", "в стиле"],
  "коллаж / дрим-арт / готовые стили": ["коллаж", "дрим-арт", "дрим арт", "шаблон", "макет", "готовые стили", "подарок на праздник", "8 марта", "23 февраля", "новый год", "свадьб"]
};

let isRunning = false;
let validResults = [];

const tokenInput = document.getElementById("vkToken");
const daysInput = document.getElementById("daysLimit");
const minMembersInput = document.getElementById("minMembers");
const citiesInput = document.getElementById("citiesInput");
const searchQueriesInput = document.getElementById("searchQueries");
const stopWordsInput = document.getElementById("stopWords");
const templateInput = document.getElementById("templateOffer");
const strictHolidayInput = document.getElementById("strictHolidayFilter");

const cityChipsContainer = document.getElementById("cityChips");
const addSmallCitiesBtn = document.getElementById("addSmallCitiesBtn");
const addMediumCitiesBtn = document.getElementById("addMediumCitiesBtn");
const addAllCitiesBtn = document.getElementById("addAllCitiesBtn");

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
const toastEl = document.getElementById("toast");

function syncCityChipsState() {
  const activeSet = new Set(
    citiesInput.value
      .split(/[,\n]+/)
      .map(c => c.trim().toLowerCase())
      .filter(Boolean)
  );
  cityChipsContainer.querySelectorAll(".city-chip").forEach(chip => {
    const cityName = chip.dataset.city;
    if (activeSet.has(cityName.toLowerCase())) {
      chip.textContent = `✓ ${cityName}`;
      chip.style.background = "#dbeafe";
      chip.style.borderColor = "#2563eb";
      chip.style.color = "#1e40af";
      chip.style.fontWeight = "600";
    } else {
      chip.textContent = `+ ${cityName}`;
      chip.style.background = "";
      chip.style.borderColor = "";
      chip.style.color = "";
      chip.style.fontWeight = "";
    }
  });
}

function toggleCityInInput(cityName) {
  const existing = citiesInput.value
    .split(/[,\n]+/)
    .map(c => c.trim())
    .filter(Boolean);
  const idx = existing.findIndex(c => c.toLowerCase() === cityName.toLowerCase());
  if (idx === -1) {
    existing.push(cityName);
  } else {
    existing.splice(idx, 1);
  }
  citiesInput.value = existing.join(", ");
  syncCityChipsState();
}

function addCityToInput(cityName) {
  const existing = citiesInput.value
    .split(/[,\n]+/)
    .map(c => c.trim())
    .filter(Boolean);
  if (!existing.some(c => c.toLowerCase() === cityName.toLowerCase())) {
    existing.push(cityName);
    citiesInput.value = existing.join(", ");
  }
  syncCityChipsState();
}

SMALL_CITIES_PRESET.forEach(city => {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "city-chip";
  chip.dataset.city = city;
  chip.textContent = `+ ${city}`;
  chip.addEventListener("click", () => toggleCityInInput(city));
  cityChipsContainer.appendChild(chip);
});

MEDIUM_CITIES_PRESET.forEach(city => {
  const chip = document.createElement("button");
  chip.type = "button";
  chip.className = "city-chip med";
  chip.dataset.city = city;
  chip.textContent = `+ ${city}`;
  chip.addEventListener("click", () => toggleCityInInput(city));
  cityChipsContainer.appendChild(chip);
});

citiesInput.addEventListener("input", syncCityChipsState);
syncCityChipsState();

addSmallCitiesBtn.addEventListener("click", () => {
  SMALL_CITIES_PRESET.forEach(city => addCityToInput(city));
});

addMediumCitiesBtn.addEventListener("click", () => {
  MEDIUM_CITIES_PRESET.forEach(city => addCityToInput(city));
});

addAllCitiesBtn.addEventListener("click", () => {
  SMALL_CITIES_PRESET.forEach(city => addCityToInput(city));
  MEDIUM_CITIES_PRESET.forEach(city => addCityToInput(city));
});

if (localStorage.getItem("vk_parser_token")) {
  tokenInput.value = localStorage.getItem("vk_parser_token");
}

tokenInput.addEventListener("input", () => {
  localStorage.setItem("vk_parser_token", tokenInput.value.trim());
});

function showToast(text) {
  toastEl.textContent = text;
  toastEl.classList.add("show");
  setTimeout(() => toastEl.classList.remove("show"), 2600);
}

function log(msg) {
  const time = new Date().toLocaleTimeString();
  logBox.textContent += `\n[${time}] ${msg}`;
  logBox.scrollTop = logBox.scrollHeight;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function sanitizeOfferText(text) {
  return text
    .replace(/[—–]/g, "-")
    .replace(/[«»"“”„*]/g, "")
    .replace(/ {2,}/g, " ")
    .trim();
}

// Строгая проверка принадлежности группы к выбранным городам
function matchTargetCity(group, targetCityObj, allResolvedCities) {
  const groupCityId = group.city?.id;
  const groupCityTitle = (group.city?.title || "").trim();

  // 1. Если в настройках сообщества ВК явно указан город:
  if (groupCityId || groupCityTitle) {
    const matchedById = allResolvedCities.find(c => c.id === groupCityId);
    if (matchedById) return matchedById.title;

    const matchedByName = allResolvedCities.find(
      c => c.title.toLowerCase() === groupCityTitle.toLowerCase()
    );
    if (matchedByName) return matchedByName.title;

    // Город указан, но он чужой (например, Москва или СПб) — отклоняем
    return null;
  }

  // 2. Если город в профиле группы не заполнен, ищем упоминание целевого города в названии/статусе/описании
  const textToScan = `${group.name || ""} ${group.status || ""} ${group.description || ""}`.toLowerCase();
  for (const cObj of allResolvedCities) {
    const cLow = cObj.title.toLowerCase();
    const stem = cLow.length > 5 ? cLow.slice(0, -1) : cLow;
    const escaped = stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|[^а-яё])${escaped}[а-яё]{0,3}([^а-яё]|$)`, "i");
    if (regex.test(textToScan)) {
      return cObj.title;
    }
  }

  // Ни в настройках, ни в тексте нет нужного города — отклоняем
  return null;
}

// Очищаем название группы от города и приставок, чтобы отсеивать сетевые дубли
function normalizeBrandName(name, cityTitle, extraCities = []) {
  let clean = name.toLowerCase();
  const citiesToStrip = new Set([
    ...ALL_KNOWN_CITIES,
    ...extraCities.map(c => c.toLowerCase()),
    (cityTitle || "").toLowerCase()
  ]);

  citiesToStrip.forEach(c => {
    if (c && c.length > 2) {
      const stem = c.length > 5 ? c.slice(0, -1) : c;
      const escaped = stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      clean = clean.replace(new RegExp(`(^|[\\s|,\\-–—.()«»"'])(г\\.?\\s*|в\\s+)?${escaped}[а-яё\\-]*`, "gi"), " ");
    }
  });

  clean = clean
    .replace(/[|•·—–\-/\\()«»"':;.,!?]/g, " ")
    .replace(/\b(г|город|студия|печати|печать|на|холсте|холстах|фото|подарки|подарков|сувениры|мастерская|типография|полиграфия)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return clean || name.toLowerCase().trim();
}

function buildPrintPartPhrase(printTech) {
  const hasCanvas = printTech.some(t => t.includes("холст"));
  const hasSouvenirs = printTech.some(t => t.includes("кружк") || t.includes("футболк"));
  const hasPosters = printTech.some(t => t.includes("постер"));

  if (hasCanvas && hasSouvenirs) {
    return "на холстах, кружках, футболках и сувенирах";
  }
  if (hasCanvas) {
    return "на холстах и сувенирах";
  }
  if (hasSouvenirs) {
    return "на кружках, футболках и сувенирах";
  }
  if (hasPosters) {
    return "на постерах, холстах и сувенирах";
  }
  return "на холстах и сувенирах";
}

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

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function copyTextToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => {});
  } else {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }
}

function renderRow(item, index) {
  if (validResults.length === 1) {
    resultsBody.innerHTML = "";
  }
  const tr = document.createElement("tr");
  const techBadges = item.printTech.map(n => `<span class="badge">${escapeHtml(n)}</span>`).join(" ");
  const styleBadges = item.holidayStyles.map(s => `<span class="badge style-badge">${escapeHtml(s)}</span>`).join(" ");
  const siteHtml = item.site && item.site !== "Нет"
    ? `<br><a class="link" href="${escapeHtml(item.site.startsWith("http") ? item.site : "https://" + item.site)}" target="_blank" rel="noopener">${escapeHtml(item.site)}</a>`
    : "";

  const adminBtnHtml = item.adminUserId
    ? `<a class="btn-sm btn-vk-admin send-btn" data-idx="${index}" href="https://vk.ru/im?sel=${item.adminUserId}" target="_blank" rel="noopener">Написать админу (vk.ru)</a>`
    : "";

  const groupMsgBtnHtml = `<a class="btn-sm btn-vk-group send-btn" data-idx="${index}" href="https://vk.ru/im?sel=-${item.groupId}" target="_blank" rel="noopener">В сообщения группы (vk.ru)</a>`;

  tr.innerHTML = `
    <td>
      <strong>${escapeHtml(item.name)}</strong><br>
      <a class="link" href="${escapeHtml(item.vkUrl)}" target="_blank" rel="noopener">${escapeHtml(item.vkUrl)}</a><br>
      <small>г. ${escapeHtml(item.city)} • ${item.membersCount.toLocaleString("ru-RU")} подп.</small>
    </td>
    <td>${techBadges}<br>${styleBadges}</td>
    <td>${escapeHtml(item.lastDate)}</td>
    <td>${escapeHtml(item.contacts)}${siteHtml}</td>
    <td>
      <textarea class="offer-preview" rows="5" data-idx="${index}">${escapeHtml(item.customOffer)}</textarea>
      <div>
        ${adminBtnHtml}
        ${groupMsgBtnHtml}
        <button type="button" class="btn-sm btn-copy copy-btn" data-idx="${index}">Скопировать текст</button>
      </div>
    </td>
  `;

  const textareaEl = tr.querySelector(".offer-preview");
  textareaEl.addEventListener("input", (e) => {
    validResults[index].customOffer = e.target.value;
  });

  tr.querySelectorAll(".send-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const currentText = validResults[index].customOffer;
      copyTextToClipboard(currentText);
      showToast("Оффер скопирован! Вставьте (Ctrl+V) в открывшийся диалог vk.ru");
    });
  });

  tr.querySelector(".copy-btn").addEventListener("click", () => {
    const currentText = validResults[index].customOffer;
    copyTextToClipboard(currentText);
    showToast("Текст оффера скопирован!");
  });

  resultsBody.appendChild(tr);
  foundCount.textContent = validResults.length;
}

async function resolveCityId(cityName, token) {
  const res = await callVkApi("database.getCities", {
    country_id: 1,
    q: cityName,
    count: 5,
    access_token: token
  });
  if (res.error) {
    throw new Error(res.error.error_msg);
  }
  const items = res.response?.items || [];
  if (items.length === 0) return null;
  const exact = items.find(c => c.title.toLowerCase() === cityName.toLowerCase());
  return exact || items[0];
}

startBtn.addEventListener("click", async () => {
  const token = tokenInput.value.trim();
  if (!token) {
    alert("Пожалуйста, вставьте ваш VK_TOKEN.");
    return;
  }

  const rawCities = citiesInput.value
    .split(/[,\n]+/)
    .map(c => c.trim())
    .filter(Boolean);
  const uniqueCityNames = [...new Set(rawCities)];

  const rawQueries = searchQueriesInput.value
    .split("\n")
    .map(q => q.trim())
    .filter(Boolean);
  const uniqueQueries = [...new Set(rawQueries)];

  if (uniqueCityNames.length === 0) {
    alert("Укажите хотя бы один город.");
    return;
  }
  if (uniqueQueries.length === 0) {
    alert("Укажите хотя бы одну поисковую фразу.");
    return;
  }

  const daysLimit = parseInt(daysInput.value, 10) || 14;
  const minMembers = parseInt(minMembersInput?.value, 10) || 0;
  const cutoffTs = Math.floor(Date.now() / 1000) - daysLimit * 86400;
  const stopWords = stopWordsInput.value
    .split(",")
    .map(w => w.trim().toLowerCase())
    .filter(Boolean);
  const baseTemplate = templateInput.value.trim();
  const strictHoliday = strictHolidayInput.checked;

  isRunning = true;
  validResults = [];
  const seenBrands = new Set();
  const seenAdmins = new Set();
  const seenSites = new Set();

  resultsBody.innerHTML = `<tr><td colspan="5" class="empty-state">Идёт поиск городов и сообществ...</td></tr>`;
  foundCount.textContent = "0";
  logBox.textContent = "Этап 1: Определение ID выбранных городов в ВК...";
  progressWrapper.style.display = "block";
  progressFill.style.width = "0%";

  startBtn.disabled = true;
  stopBtn.disabled = false;
  downloadTxtBtn.disabled = true;
  downloadCsvBtn.disabled = true;

  const resolvedCities = [];
  for (const cName of uniqueCityNames) {
    if (!isRunning) break;
    try {
      const cityObj = await resolveCityId(cName, token);
      if (cityObj) {
        resolvedCities.push(cityObj);
        log(`[Город найден] ${cityObj.title} (ID: ${cityObj.id}${cityObj.region ? ", " + cityObj.region : ""})`);
      } else {
        log(`[Город не найден] ${cName}`);
      }
    } catch (err) {
      log(`[Ошибка поиска города ${cName}] ${err.message}`);
    }
    await sleep(350);
  }

  if (!isRunning || resolvedCities.length === 0) {
    isRunning = false;
    startBtn.disabled = false;
    stopBtn.disabled = true;
    log("Не удалось определить ни одного города или процесс остановлен.");
    return;
  }

  log(`Этап 2: Поиск сообществ строго по городам: ${resolvedCities.map(c => c.title).join(", ")}...`);
  const candidatesMap = new Map();
  const totalSearchSteps = resolvedCities.length * uniqueQueries.length;
  let searchStep = 0;

  for (const city of resolvedCities) {
    for (const query of uniqueQueries) {
      if (!isRunning) break;
      searchStep++;
      const pct = Math.round((searchStep / totalSearchSteps) * 40);
      progressFill.style.width = `${pct}%`;
      progressStats.textContent = `Поиск групп (${searchStep}/${totalSearchSteps}): ${city.title} - ${query} | Кандидатов: ${candidatesMap.size}`;

      try {
        const searchRes = await callVkApi("groups.search", {
          q: query,
          city_id: city.id,
          count: 100,
          access_token: token
        });

        if (searchRes.error) {
          log(`[Ошибка groups.search] ${city.title} / ${query}: ${searchRes.error.error_msg} (код ${searchRes.error.error_code})`);
          if (searchRes.error.error_code === 5) {
            isRunning = false;
            break;
          }
          if (searchRes.error.error_code === 7 || /access denied/i.test(searchRes.error.error_msg || "")) {
            const nfRes = await callVkApi("newsfeed.search", {
              q: `${query} ${city.title}`,
              count: 100,
              access_token: token
            });
            if (!nfRes.error) {
              const posts = nfRes.response?.items || [];
              let addedFromNf = 0;
              for (const p of posts) {
                if (p.owner_id && p.owner_id < 0) {
                  const gid = Math.abs(p.owner_id);
                  if (!candidatesMap.has(gid)) {
                    candidatesMap.set(gid, { id: gid, targetCity: city });
                    addedFromNf++;
                  }
                }
              }
              log(`[Резерв newsfeed.search] ${city.title} / ${query}: найдено групп ${addedFromNf}`);
            }
          }
        } else {
          const items = searchRes.response?.items || [];
          for (const g of items) {
            if (!g.is_closed && !candidatesMap.has(g.id)) {
              candidatesMap.set(g.id, { id: g.id, targetCity: city });
            }
          }
        }
      } catch (err) {
        log(`[Сбой поиска] ${city.title} / ${query}: ${err.message}`);
      }
      await sleep(380);
    }
    if (!isRunning) break;
  }

  const candidateList = Array.from(candidatesMap.values());
  log(`Этап 3: Проверка ${candidateList.length} уникальных открытых групп по городу и фильтрам...`);

  for (let i = 0; i < candidateList.length; i++) {
    if (!isRunning) {
      log("Проверка остановлена пользователем.");
      break;
    }

    const cand = candidateList[i];
    const pct = 40 + Math.round(((i + 1) / Math.max(candidateList.length, 1)) * 60);
    progressFill.style.width = `${pct}%`;
    progressStats.textContent = `Проверка групп: ${i + 1} / ${candidateList.length} | Найдено подходящих: ${validResults.length}`;

    try {
      const infoRes = await callVkApi("groups.getById", {
        group_id: cand.id,
        fields: "description,status,site,contacts,city,members_count",
        access_token: token
      });

      if (infoRes.error) {
        await sleep(350);
        continue;
      }

      const group = infoRes.response?.groups?.[0] || infoRes.response?.[0];
      if (!group) {
        await sleep(350);
        continue;
      }

      const gid = group.id;
      const name = group.name || `club${gid}`;
      const membersCount = group.members_count || 0;

      // 1. Жёсткая проверка соответствия выбранным городам
      const matchedCity = matchTargetCity(group, cand.targetCity, resolvedCities);
      if (!matchedCity) {
        const realCity = group.city?.title || "город не указан";
        log(`[Отсев: чужой город (${realCity})] ${name}`);
        await sleep(350);
        continue;
      }

      // 2. Проверка минимального количества подписчиков
      if (minMembers > 0 && membersCount < minMembers) {
        log(`[Отсев: мало подписчиков (${membersCount} < ${minMembers})] ${name}`);
        await sleep(350);
        continue;
      }

      const brandKey = normalizeBrandName(name, matchedCity, uniqueCityNames);

      // 3. Проверка сетевого дубля по названию бренда без города
      if (brandKey.length >= 3 && seenBrands.has(brandKey)) {
        log(`[Отсев: сетевой дубль по названию "${brandKey}"] ${name} (${matchedCity})`);
        await sleep(350);
        continue;
      }

      // 4. Проверка сетевого дубля по контактам админа и сайту
      const contactsArr = [];
      let adminUserId = null;
      for (const c of (group.contacts || [])) {
        if (c.user_id) {
          if (!adminUserId) adminUserId = c.user_id;
          contactsArr.push(`https://vk.ru/id${c.user_id}${c.desc ? ` (${c.desc})` : ""}`);
        } else if (c.phone) {
          contactsArr.push(c.phone);
        } else if (c.email) {
          contactsArr.push(c.email);
        }
      }

      const cleanSite = (group.site || "").toLowerCase().replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
      if (adminUserId && seenAdmins.has(adminUserId)) {
        log(`[Отсев: сетевой дубль (общий админ id${adminUserId})] ${name} (${matchedCity})`);
        await sleep(350);
        continue;
      }
      if (cleanSite && !cleanSite.includes("vk.com") && !cleanSite.includes("vk.ru") && seenSites.has(cleanSite)) {
        log(`[Отсев: сетевой дубль (общий сайт ${cleanSite})] ${name} (${matchedCity})`);
        await sleep(350);
        continue;
      }

      const desc = `${group.description || ""} ${group.status || ""} ${name}`.toLowerCase();
      if (stopWords.some(sw => desc.includes(sw))) {
        log(`[Отсев стоп-слова] ${name}`);
        await sleep(350);
        continue;
      }

      await sleep(350);

      const wallRes = await callVkApi("wall.get", {
        owner_id: -gid,
        count: 20,
        access_token: token
      });

      if (wallRes.error) {
        await sleep(350);
        continue;
      }

      const items = wallRes.response?.items || [];
      if (items.length < 2) {
        log(`[Отсев: мало постов для проверки 2 недель активности] ${name}`);
        await sleep(350);
        continue;
      }

      const postDates = items.map(it => it.date).filter(Boolean);
      const latestPostDate = Math.max(...postDates);
      const earliestRecentDate = Math.min(...postDates);
      const activitySpanDays = Math.floor((latestPostDate - earliestRecentDate) / 86400);

      if (latestPostDate < cutoffTs) {
        await sleep(350);
        continue;
      }

      if (activitySpanDays < 14) {
        log(`[Отсев: активность менее 2 недель (${activitySpanDays} дн.)] ${name}`);
        await sleep(350);
        continue;
      }

      const recentTexts = items.map(it => (it.text || "").toLowerCase()).join(" ");
      const fullText = `${desc} ${recentTexts}`;

      const hasPrintMarker = PRINT_STUDIO_MARKERS.some(m => fullText.includes(m));
      const drawScore = DRAW_ONLY_MARKERS.filter(m => fullText.includes(m)).length;
      if (!hasPrintMarker && drawScore > 0) {
        log(`[Отсев: только рисуют] ${name}`);
        await sleep(350);
        continue;
      }
      if (!hasPrintMarker) {
        log(`[Отсев: нет признаков своей печати] ${name}`);
        await sleep(350);
        continue;
      }

      let printTech = Object.entries(PRINT_TECH_KEYWORDS)
        .filter(([, words]) => words.some(w => fullText.includes(w)))
        .map(([label]) => label);
      if (printTech.length === 0) {
        printTech = ["студия печати / сувениры"];
      }

      let detectedStyles = Object.entries(HOLIDAY_STYLE_KEYWORDS)
        .filter(([, words]) => words.some(w => fullText.includes(w)))
        .map(([label]) => label);

      if (strictHoliday && detectedStyles.length === 0) {
        log(`[Отсев: нет явных праздничных стилей] ${name}`);
        await sleep(350);
        continue;
      }

      if (brandKey.length >= 3) seenBrands.add(brandKey);
      if (adminUserId) seenAdmins.add(adminUserId);
      if (cleanSite && !cleanSite.includes("vk.com") && !cleanSite.includes("vk.ru")) {
        seenSites.add(cleanSite);
      }

      const holidayStyles = detectedStyles.length > 0
        ? detectedStyles
        : ["праздничная / подарочная печать"];

      const lastDate = new Date(latestPostDate * 1000).toISOString().slice(0, 10);
      const site = group.site || "Нет";
      const vkUrl = `https://vk.ru/${group.screen_name || "club" + gid}`;
      const contacts = contactsArr.length > 0 ? contactsArr.join(", ") : "через сообщения группы";

      const printPart = buildPrintPartPhrase(printTech);
      const cityPart = ` из г. ${matchedCity}`;

      const rawOffer = baseTemplate
        .replace(/\{PRINT_PART\}/g, printPart)
        .replace(/\{CITY_PART\}/g, cityPart)
        .replace(/\{STUDIO_NAME\}/g, name)
        .replace(/\{PRINT_TECH\}/g, printTech.join(", "))
        .replace(/\{STYLES\}/g, holidayStyles.join(", "))
        .replace(/\{CITY\}/g, matchedCity);

      const customOffer = sanitizeOfferText(rawOffer);

      const entry = {
        groupId: gid,
        adminUserId,
        name,
        city: matchedCity,
        membersCount,
        printTech,
        holidayStyles,
        lastDate,
        vkUrl,
        site,
        contacts,
        customOffer
      };

      const idx = validResults.length;
      validResults.push(entry);
      renderRow(entry, idx);
      log(`[ОК] ${name} (${matchedCity}, ${membersCount} подп.) - пост от ${lastDate}`);
    } catch (err) {
      log(`[Сбой проверки ID ${cand.id}] ${err.message}`);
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
    resultsBody.innerHTML = `<tr><td colspan="5" class="empty-state">Подходящих активных студий печати в выбранных городах не найдено.</td></tr>`;
  }

  log(`Готово! Всего найдено уникальных активных студий: ${validResults.length}`);
});

stopBtn.addEventListener("click", () => {
  isRunning = false;
  stopBtn.disabled = true;
});

downloadTxtBtn.addEventListener("click", () => {
  const content = validResults.map(r => (
    `Название: ${r.name}\n` +
    `Город: ${r.city}\n` +
    `Подписчиков: ${r.membersCount}\n` +
    `Что печатают: ${r.printTech.join(", ")}\n` +
    `Праздники и стили: ${r.holidayStyles.join(", ")}\n` +
    `Дата последнего поста: ${r.lastDate}\n` +
    `ВК: ${r.vkUrl}\n` +
    `Диалог в ВК: ${r.adminUserId ? "https://vk.ru/im?sel=" + r.adminUserId : "https://vk.ru/im?sel=-" + r.groupId}\n` +
    `Сайт / ТГ: ${r.site}\n` +
    `Контакты админа: ${r.contacts}\n` +
    `Готовый оффер:\n${r.customOffer}\n` +
    `${"-".repeat(55)}`
  )).join("\n");

  downloadFile(content, "baza_studii_pechati_vkru.txt", "text/plain;charset=utf-8");
});

downloadCsvBtn.addEventListener("click", () => {
  const header = ["Название", "Город", "Подписчиков", "Что печатают", "Праздники и стили", "Последний пост", "ВК", "Диалог vk.ru", "Сайт / ТГ", "Контакты админа", "Готовый оффер"];
  const rows = validResults.map(r => [
    r.name,
    r.city,
    r.membersCount,
    r.printTech.join("; "),
    r.holidayStyles.join("; "),
    r.lastDate,
    r.vkUrl,
    r.adminUserId ? `https://vk.ru/im?sel=${r.adminUserId}` : `https://vk.ru/im?sel=-${r.groupId}`,
    r.site,
    r.contacts,
    r.customOffer
  ].map(val => `"${String(val).replace(/"/g, '""')}"`).join(";"));

  const csvContent = "\uFEFF" + [header.join(";"), ...rows].join("\n");
  downloadFile(csvContent, "baza_studii_pechati_vkru.csv", "text/csv;charset=utf-8");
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
