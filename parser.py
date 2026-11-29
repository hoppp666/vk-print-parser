import requests
import time
from datetime import datetime, timedelta

VK_TOKEN = "ВАШ_ПОЛЬЗОВАТЕЛЬСКИЙ_ТОКЕН_ПРИЛОЖЕНИЯ_ВК"
API_VERSION = "5.199"

# Укажите один или несколько городов
CITIES = ["Сызрань", "Березники", "Нефтекамск", "Альметьевск", "Ковров", "Муром"]

# Ключевые фразы для автоматического поиска сообществ
SEARCH_QUERIES = [
    "печать на холсте",
    "студия печати",
    "печать на кружках",
    "портрет на холсте день рождения",
    "печать на футболках",
    "подарки с фото"
]

PRINT_STUDIO_MARKERS = [
    "студия печати", "печать на", "напечатаем", "собственное производство",
    "плоттер", "сублимац", "dtf", "термоперенос", "уф-печать", "уф печать",
    "подрамник", "фотосалон", "фотоцентр", "копицентр", "напечатать", "изготовление фото"
]

DRAW_ONLY_MARKERS = [
    "рисую на заказ", "нарисую портрет", "от руки", "акварель", "маслом",
    "карандаш", "скетч", "иллюстратор", "цифровой художник", "прорисовка",
    "шарж", "арт-портрет от руки", "рисунок по фото"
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

def get_city_id(city_name):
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
            return c["id"]
    return items[0]["id"]

def search_groups(city_id, query):
    res = requests.get("https://api.vk.com/method/groups.search", params={
        "q": query,
        "city_id": city_id,
        "type": "group,page",
        "count": 100,
        "access_token": VK_TOKEN,
        "v": API_VERSION
    }).json()
    return [g["id"] for g in res.get("response", {}).get("items", []) if not g.get("is_closed")]

def check_group(gid, fallback_city):
    r_info = requests.get("https://api.vk.com/method/groups.getById", params={
        "group_id": gid,
        "fields": "description,status,site,contacts,city",
        "access_token": VK_TOKEN,
        "v": API_VERSION
    }).json()

    if "response" not in r_info:
        return None

    group = r_info["response"]["groups"][0]
    name = group.get("name", "")
    desc = (group.get("description", "") + " " + group.get("status", "") + " " + name).lower()

    if any(sw in desc for sw in STOP_WORDS):
        return None

    r_wall = requests.get("https://api.vk.com/method/wall.get", params={
        "owner_id": -gid,
        "count": 5,
        "access_token": VK_TOKEN,
        "v": API_VERSION
    }).json()

    items = r_wall.get("response", {}).get("items", [])
    if not items:
        return None

    latest_post_date = max(item["date"] for item in items)
    if latest_post_date < cutoff_timestamp:
        return None

    recent_texts = " ".join(item.get("text", "").lower() for item in items)
    full_text = desc + " " + recent_texts

    has_print_marker = any(m in full_text for m in PRINT_STUDIO_MARKERS)
    if not has_print_marker:
        return None

    print_tech = [k for k, words in PRINT_TECH_KEYWORDS.items() if any(w in full_text for w in words)] or ["студия печати / сувениры"]
    holiday_styles = [k for k, words in HOLIDAY_STYLE_KEYWORDS.items() if any(w in full_text for w in words)] or ["праздничная / подарочная печать"]

    contacts_list = []
    for c in group.get("contacts", []):
        if "user_id" in c:
            contacts_list.append(f"https://vk.com/id{c['user_id']} ({c.get('desc', 'админ')})")
        elif "phone" in c:
            contacts_list.append(c["phone"])

    last_date_str = datetime.fromtimestamp(latest_post_date).strftime("%Y-%m-%d")
    city_title = group.get("city", {}).get("title", fallback_city)
    site = group.get("site", "Нет")
    vk_url = f"https://vk.com/{group.get('screen_name', f'club{gid}')}"

    return (
        f"Название: {name}\n"
        f"Город: {city_title}\n"
        f"Что печатают: {', '.join(print_tech)}\n"
        f"Праздники и стили: {', '.join(holiday_styles)}\n"
        f"Дата последнего поста: {last_date_str}\n"
        f"ВК: {vk_url}\n"
        f"Сайт / ТГ: {site}\n"
        f"Контакты админа: {', '.join(contacts_list) if contacts_list else 'через сообщения группы'}\n"
        f"{'-'*50}\n"
    )

if __name__ == "__main__":
    candidates = {}
    for city in CITIES:
        cid = get_city_id(city)
        if not cid:
            continue
        for q in SEARCH_QUERIES:
            for gid in search_groups(cid, q):
                candidates[gid] = city
            time.sleep(0.35)

    results = []
    for gid, fallback_city in candidates.items():
        entry = check_group(gid, fallback_city)
        if entry:
            results.append(entry)
        time.sleep(0.35)

    with open("baza_studii_pechati_goroda.txt", "w", encoding="utf-8") as f:
        f.writelines(results)

    print(f"Готово! Сохранено активных студий: {len(results)}")
