import re
import time
import requests
from datetime import datetime, timedelta

VK_TOKEN = "ВАШ_ПОЛЬЗОВАТЕЛЬСКИЙ_ТОКЕН_ПРИЛОЖЕНИЯ_ВК"
API_VERSION = "5.199"
MIN_MEMBERS = 1000  # Минимальное количество подписчиков

CITIES = [
    # Малые города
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
    "Рубцовск", "Кызыл", "Абакан", "Магадан", "Южно-Сахалинск",
    # Средние города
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
]

SEARCH_QUERIES = [
    "дрим арт портрет",
    "поп арт портрет",
    "портрет в образе",
    "нейропортрет на холсте",
    "печать на шопперах",
    "печать на подушках",
    "печать на чехлах",
    "печать постеров",
    "подарок мужчине по фото",
    "подарок на новый год по фото",
    "именные подарки"
]

PRINT_STUDIO_MARKERS = [
    "студия печати", "печать на", "напечатаем", "собственное производство",
    "плоттер", "сублимац", "dtf", "термоперенос", "уф-печать", "уф печать",
    "подрамник", "фотосалон", "фотоцентр", "копицентр", "напечатать", "изготовление фото"
]

PRINT_TECH_KEYWORDS = {
    "холсты и портреты": ["холст", "подрамник", "модульн", "фотокартин"],
    "кружки, футболки и сувениры": ["кружк", "футболк", "сувенир", "чехл", "брелок", "подушк", "свитшот", "худи"],
    "постеры, фото и декор": ["постер", "фотопечать", "фото на документы", "наклейк", "стикерпак", "фотозона"]
}

HOLIDAY_STYLE_KEYWORDS = {
    "день рождения / юбилей": ["день рождения", "днём рождения", "юбилей", "именинник", "с днём рождения", "празднич"],
    "поп-арт / комикс / гранж / ретро": ["поп-арт", "поп арт", "комикс", "гранж", "ретро", "винтаж", "в стиле"],
    "коллаж / дрим-арт / готовые стили": ["коллаж", "дрим-арт", "дрим арт", "шаблон", "макет", "готовые стили", "подарок на праздник"]
}

STOP_WORDS = [
    "офсет", "упаковк", "этикетк", "тираж от 1000", "гофрокартон",
    "b2b", "полиграфия для бизнеса", "рисую на заказ", "иллюстратор", "скетч"
]

cutoff_timestamp = int((datetime.now() - timedelta(days=14)).timestamp())
seen_brands = set()
seen_admins = set()
seen_sites = set()

def match_target_city(group, resolved_cities_map):
    g_city = group.get("city") or {}
    g_cid = g_city.get("id")
    g_ctitle = g_city.get("title", "").strip()

    if g_cid or g_ctitle:
        if g_cid in resolved_cities_map:
            return resolved_cities_map[g_cid]
        for title in resolved_cities_map.values():
            if title.lower() == g_ctitle.lower():
                return title
        return None

    text_to_scan = f"{group.get('name', '')} {group.get('status', '')} {group.get('description', '')}".lower()
    for title in resolved_cities_map.values():
        c_low = title.lower()
        stem = c_low[:-1] if len(c_low) > 5 else c_low
        if re.search(rf"(^|[^а-яё]){re.escape(stem)}[а-яё]{{0,3}}([^а-яё]|$)", text_to_scan):
            return title

    return None

def normalize_brand_name(name, city_title):
    clean = name.lower()
    cities_to_strip = set([c.lower() for c in CITIES] + [city_title.lower()])
    for c in cities_to_strip:
        if len(c) > 2:
            stem = c[:-1] if len(c) > 5 else c
            clean = re.sub(rf"(^|[\s|,\-–—.()«»\"'])(г\.?\s*|в\s+)?{re.escape(stem)}[а-яё\-]*", " ", clean)
    clean = re.sub(r"[|•·—–\-/\\()«»\"':;.,!?]", " ", clean)
    clean = re.sub(r"\b(г|город|студия|печати|печать|на|холсте|холстах|фото|подарки|подарков|сувениры|мастерская|типография|полиграфия)\b", " ", clean)
    clean = re.sub(r"\s+", " ", clean).strip()
    return clean or name.lower().strip()

def sanitize_offer(text):
    text = re.sub(r"[—–]", "-", text)
    text = re.sub(r'[«»"“”„*]', "", text)
    return text.strip()

def build_print_part(print_tech):
    has_canvas = any("холст" in t for t in print_tech)
    has_souvenirs = any("кружк" in t or "футболк" in t for t in print_tech)
    if has_canvas and has_souvenirs:
        return "на холстах, кружках, футболках и сувенирах"
    if has_canvas:
        return "на холстах и сувенирах"
    if has_souvenirs:
        return "на кружках, футболках и сувенирах"
    return "на холстах и сувенирах"

def make_offer(print_tech):
    print_part = build_print_part(print_tech)
    raw = (
        f"Добрый день!\n"
        f"Меня зовут Дмитрий, посмотрел работы вашей группы.\n"
        f"Собрал понятный интерактивный каталог на 100 промптов, который за минуту превращает фото клиента в портрет в стиле GTA 6 для печати {print_part}.\n"
        f"GTA 6 недавно вышла (19 ноября 2026 года), хайп сейчас на абсолютном пике, думаю это золотая жила, которую нужно использовать прямо сейчас.\n"
        f"Прикрепил видео и примеры.\n"
        f"Примеры:\n"
        f"https://drive.google.com/drive/folders/1c7PZRvRPS34jNvCfQbKWx97u-AV-SQXD?usp=drive_link\n"
        f"Видео:\n"
        f"https://drive.google.com/file/d/1iun_3jVCK1uFJ9nHIx7TKk7AYhP6nek7/view?usp=sharing\n"
        f"Если интересно добавить такую услугу себе, напишите мне, расскажу детали."
    )
    return sanitize_offer(raw)

def get_city_info(city_name):
    res = requests.get("https://api.vk.com/method/database.getCities", params={
        "country_id": 1,
        "q": city_name,
        "count": 5,
        "access_token": VK_TOKEN,
        "v": API_VERSION
    }).json()
    items = res.get("response", {}).get("items", [])
    if not items:
        return None
    for c in items:
        if c["title"].lower() == city_name.lower():
            return c
    return items[0]

def search_groups(city_id, query):
    res = requests.get("https://api.vk.com/method/groups.search", params={
        "q": query,
        "city_id": city_id,
        "count": 100,
        "access_token": VK_TOKEN,
        "v": API_VERSION
    }).json()
    return [g["id"] for g in res.get("response", {}).get("items", []) if not g.get("is_closed")]

def check_group(gid, resolved_cities_map):
    r_info = requests.get("https://api.vk.com/method/groups.getById", params={
        "group_id": gid,
        "fields": "description,status,site,contacts,city,members_count",
        "access_token": VK_TOKEN,
        "v": API_VERSION
    }).json()

    if "response" not in r_info:
        return None

    group = r_info["response"]["groups"][0]
    name = group.get("name", "")
    members_count = group.get("members_count", 0)

    matched_city = match_target_city(group, resolved_cities_map)
    if not matched_city:
        return None

    if MIN_MEMBERS > 0 and members_count < MIN_MEMBERS:
        return None

    brand_key = normalize_brand_name(name, matched_city)
    if len(brand_key) >= 3 and brand_key in seen_brands:
        return None

    contacts_list = []
    admin_uid = None
    for c in group.get("contacts", []):
        if "user_id" in c:
            if not admin_uid:
                admin_uid = c["user_id"]
            contacts_list.append(f"https://vk.ru/id{c['user_id']} ({c.get('desc', 'админ')})")
        elif "phone" in c:
            contacts_list.append(c["phone"])

    site = group.get("site", "Нет")
    clean_site = re.sub(r"^https?://(www\.)?", "", site.lower()).rstrip("/")
    if admin_uid and admin_uid in seen_admins:
        return None
    if clean_site and clean_site != "нет" and "vk.com" not in clean_site and "vk.ru" not in clean_site and clean_site in seen_sites:
        return None

    desc = (group.get("description", "") + " " + group.get("status", "") + " " + name).lower()
    if any(sw in desc for sw in STOP_WORDS):
        return None

    r_wall = requests.get("https://api.vk.com/method/wall.get", params={
        "owner_id": -gid,
        "count": 20,
        "access_token": VK_TOKEN,
        "v": API_VERSION
    }).json()

    items = r_wall.get("response", {}).get("items", [])
    if len(items) < 2:
        return None

    post_dates = [item["date"] for item in items if item.get("date")]
    latest_post_date = max(post_dates)
    earliest_recent_date = min(post_dates)
    activity_span_days = (latest_post_date - earliest_recent_date) // 86400

    if latest_post_date < cutoff_timestamp or activity_span_days < 14:
        return None

    recent_texts = " ".join(item.get("text", "").lower() for item in items)
    full_text = desc + " " + recent_texts

    if not any(m in full_text for m in PRINT_STUDIO_MARKERS):
        return None

    if len(brand_key) >= 3:
        seen_brands.add(brand_key)
    if admin_uid:
        seen_admins.add(admin_uid)
    if clean_site and clean_site != "нет" and "vk.com" not in clean_site and "vk.ru" not in clean_site:
        seen_sites.add(clean_site)

    print_tech = [k for k, words in PRINT_TECH_KEYWORDS.items() if any(w in full_text for w in words)] or ["студия печати / сувениры"]
    holiday_styles = [k for k, words in HOLIDAY_STYLE_KEYWORDS.items() if any(w in full_text for w in words)] or ["праздничная / подарочная печать"]

    last_date_str = datetime.fromtimestamp(latest_post_date).strftime("%Y-%m-%d")
    vk_url = f"https://vk.ru/{group.get('screen_name', f'club{gid}')}"
    dialog_url = f"https://vk.ru/im?sel={admin_uid}" if admin_uid else f"https://vk.ru/im?sel=-{gid}"
    offer = make_offer(print_tech)

    return (
        f"Название: {name}\n"
        f"Город: {matched_city}\n"
        f"Подписчиков: {members_count}\n"
        f"Что печатают: {', '.join(print_tech)}\n"
        f"Праздники и стили: {', '.join(holiday_styles)}\n"
        f"Дата последнего поста: {last_date_str}\n"
        f"ВК: {vk_url}\n"
        f"Диалог vk.ru: {dialog_url}\n"
        f"Сайт / ТГ: {site}\n"
        f"Контакты админа: {', '.join(contacts_list) if contacts_list else 'через сообщения группы'}\n"
        f"Готовый оффер:\n{offer}\n"
        f"{'-'*50}\n"
    )

if __name__ == "__main__":
    resolved_cities_map = {}
    for city in CITIES:
        c_info = get_city_info(city)
        if c_info:
            resolved_cities_map[c_info["id"]] = c_info["title"]
        time.sleep(0.35)

    candidates = set()
    for cid in resolved_cities_map:
        for q in SEARCH_QUERIES:
            for gid in search_groups(cid, q):
                candidates.add(gid)
            time.sleep(0.35)

    results = []
    for gid in candidates:
        entry = check_group(gid, resolved_cities_map)
        if entry:
            results.append(entry)
        time.sleep(0.35)

    with open("baza_studii_pechati_vkru.txt", "w", encoding="utf-8") as f:
        f.writelines(results)

    print(f"Готово! Сохранено уникальных активных студий: {len(results)}")
