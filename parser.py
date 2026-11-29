import requests
import time
from datetime import datetime, timedelta

VK_TOKEN = "ВАШ_СЕРВИСНЫЙ_ТОКЕН_VK"
API_VERSION = "5.199"

# Список коротких имен или ID групп (можно загрузить из файла groups.txt)
group_ids = [
    "example_holst_city1",
    "example_fotosalon_city2"
]

# Слова-маркеры для определения специализации и отсева B2B
NICHE_KEYWORDS = {
    "холсты/портреты": ["холст", "портрет", "картин", "подрамник", "арт"],
    "кружки/футболки/сувениры": ["кружк", "футболк", "сувенир", "чехл", "брелок", "подушк", "подар"],
    "фотопечать/копицентр": ["фото на документы", "фотопечать", "ксерокс", "распечатка", "постер"]
}
STOP_WORDS = ["офсет", "упаковк", "этикетк", "тираж от 1000", "гофрокартон", "b2b"]

cutoff_timestamp = int((datetime.now() - timedelta(days=14)).timestamp())
results = []

def check_group(screen_name):
    r_info = requests.get("https://api.vk.com/method/groups.getById", params={
        "group_id": screen_name,
        "fields": "description,status,site,contacts,city",
        "access_token": VK_TOKEN,
        "v": API_VERSION
    }).json()

    if "response" not in r_info:
        return None

    group = r_info["response"]["groups"][0]
    gid = group["id"]
    name = group.get("name", "")
    desc = (group.get("description", "") + " " + group.get("status", "") + " " + name).lower()

    if any(sw in desc for sw in STOP_WORDS):
        return None

    r_wall = requests.get("https://api.vk.com/method/wall.get", params={
        "owner_id": -gid,
        "count": 3,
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
    detected_niches = [k for k, words in NICHE_KEYWORDS.items() if any(w in full_text for w in words)]
    if not detected_niches:
        detected_niches = ["локальная фотопечать / сувениры"]

    contacts_list = []
    for c in group.get("contacts", []):
        if "user_id" in c:
            contacts_list.append(f"https://vk.com/id{c['user_id']} ({c.get('desc', 'админ')})")
        elif "phone" in c:
            contacts_list.append(c["phone"])

    last_date_str = datetime.fromtimestamp(latest_post_date).strftime("%Y-%m-%d")
    city_title = group.get("city", {}).get("title", "Не указан")
    site = group.get("site", "Нет")
    vk_url = f"https://vk.com/{group.get('screen_name', f'club{gid}')}"

    return (
        f"Название: {name}\n"
        f"Город: {city_title}\n"
        f"Специализация: {', '.join(detected_niches)}\n"
        f"Дата последнего поста: {last_date_str}\n"
        f"ВК: {vk_url}\n"
        f"Сайт / ТГ: {site}\n"
        f"Контакты админа: {', '.join(contacts_list) if contacts_list else 'через сообщения группы'}\n"
        f"{'-'*50}\n"
    )

if __name__ == "__main__":
    for g in group_ids:
        entry = check_group(g)
        if entry:
            results.append(entry)
        time.sleep(0.35)

    with open("baza_pechat_malye_goroda.txt", "w", encoding="utf-8") as f:
        f.writelines(results)

    print(f"Готово! Сохранено активных компаний: {len(results)}")
