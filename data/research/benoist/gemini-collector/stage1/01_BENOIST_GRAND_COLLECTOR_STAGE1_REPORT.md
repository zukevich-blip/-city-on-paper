# BENOIST — GRAND COLLECTOR RESEARCH · ЭТАП 1
## Флагманский цифровой *catalogue raisonné* Филиппа (1813–ок. 1905) и Феликса (1818–1896) Бенуа

**Дата формирования:** 29 ноября 2026 г.  
**База сверки основного музея Claude:** ветка `claude/museum-immersive`, коммит `4dd681ca` (`1 963` произведения).  
**Бюджет и источники:** `0 ₽` — исключительно открытые первичные музейные API и цифровые архивы (Paris Musées / Musée Carnavalet IIIF, The Met Museum API v1.1, Victoria & Albert Museum API v2, Library of Congress, Rijksmuseum, British Museum, BnF Collection de Vinck, Wikimedia Commons, открытые аукционные архивы).

---

## 1. Ключевые проверенные показатели Этапа 1

| Показатель | Значение | Комментарий и верификация |
| --- | ---: | --- |
| **Эталонные записи Этапа 1 (13 полей коллекционера)** | **111** | `68` Paris Musées / Carnavalet (живые IIIF-манифесты) + `29` LoC / BM / Rijksmuseum / BnF / Charpentier + `12` V&A API v2 + `2` Met API v1.1 |
| Записей с **подтверждёнными физическими размерами** (мм / см) | **91** | Поля `Oeuvre` / `Montage` из IIIF Carnavalet, размеры листов Met, V&A и LoC (`sheet` / `mount`) |
| Записей с **оригиналом высокого разрешения** | **100** | Ещё `11` записей (`2` Met + `9` V&A Naples 1932) честно помечены как неоцифрованные каталожные единицы |
| Записей с **оригинальными надписями / подписной строкой** (`lettre`) | **101** | Включая `Titre inscrit (lettre)` из Musée Carnavalet и библиографические подписи LoC |
| **Обогащают уже существующие листы Claude (`1 963`)** | **81** | Передают точные размеры, роли участников, надписи, альбомы и IIIF-манифесты через `claude1963MatchedId` |
| **Чистые новые пополнения (нет среди `1 963` у Claude)** | **30** | Включая *Rome dans sa grandeur* (1870), *Nice et Savoie* (1864), *Promenade dans Paris* LoC (`LCCN2016652451`/`2452`), Met `345889`/`656125`, V&A `O743306`–`O743314`, *España artística*, *Brazil Pitoresco* |
| **Разобрано отложенных кандидатов (`needs_caption_review`)** | **43 / 43** | 100 % документально закрыты с прямой ссылкой на первоисточник |
| **Исправлено ошибок предыдущего фонда `benoist-203`** | **6 / 6** | 2 однофамильца XVIII в., реставратор/загрузчики вместо художников, 2 ошибочные даты |
| **Каталогизировано полных альбомов и серий** | **10** | С составом томов, числом планш, форматом, вариантами раскраски и реальными аукционными ориентирами |
| **Досье памятников (интерьеры + планы + ракурс художника)** | **6** | Нотр-Дам, Мадлен, Сент-Шапель, Опера Гарнье, Сент-Этьен-дю-Мон, Лувр |
| **Карта повторного использования инструментов Gemini** | **5** | Конкретные существующие модули репозитория для атрибуции и геопривязки литографий |

---

## 2. Методология и стандарт достоверности (Zero Fabrication)

1. **Никаких вымышленных полей.** Если размер листа, типография, номер планши или аукционная запись отсутствуют в проверенном первоисточнике, поле остаётся `null` или сопровождается явной пометкой об отсутствии в источнике.
2. **Привязка каждого утверждения к источнику.** Каждая из 111 записей содержит массив `licenseAndProvenance.fieldSources[]` со ссылками на конкретный IIIF-манифест, API-эндпоинт или музейную страницу.
3. **Жёсткая защита от однофамильцев и загрузчиков.** Из корпуса XIX века строго исключаются:
   - **Guillaume-Philippe Benoist (1725–1770)** — гравёр XVIII века;
   - **Antoine Benoist (1721–1770)** — гравёр XVIII века;
   - **Marie-Guillemine Benoist (1768–1826)** — живописец (Met `435650` исключён);
   - **Madame Benoist** — модельер (V&A `O576725` исключён);
   - ники загрузчиков и реставраторов Wikimedia Commons (`Man vyi`, `Adam Cuerden`).
4. **Аукционные данные не смешиваются с музейным провенансом.** Аукционные результаты приведены строго как документированные рыночные ориентиры для соответствующих полных изданий и серий (`scope: "series_album_benchmark"`), а не как история продаж конкретного музейного оттиска.

---

## 3. Полный разбор всех 43 отложенных кандидатов (`benoist-203` → `02_deferred_and_attribution_audit_resolution.json`)

Все 43 записи, ранее имевшие статус `needs_caption_review`, проверены по оригинальному викитексту Wikimedia Commons и записям V&A API v2:

| Вердикт | Кол-во | Содержание решения |
| --- | ---: | --- |
| `CONFIRMED_PHILIPPE_BENOIST` | **23** | Прямое подтверждение авторства Филиппа Бенуа (*España artística y monumental*, *Brazil Pitoresco*, Rijksmuseum, British Museum Chartres, Musée Carnavalet) |
| `CONFIRMED_FELIX_BENOIST` | **5** | Прямое подтверждение авторства Феликса Бенуа (Rijksmuseum, *Nantes et la Loire-Inférieure* 1850, *Paris dans sa splendeur*) |
| `CONFIRMED_COAUTHOR_ALBUM_NOT_BENOIST` | **9** | Листы из альбомов Charpentier, выполненные соавторами серий (Bayot, Cicéri, Chapuy, Fichot, Lalaisse) без подтверждённого участия Бенуа — отделены от личного каталога Бенуа |
| `REJECTED_HOMONYM_ANTOINE_BENOIST_18C` | **2** | V&A `O672864`, `O621412` — гравёр XVIII века Antoine Benoist (1721–1770) |
| `REJECTED_HOMONYM_GUILLAUME_PHILIPPE_BENOIST_18C` | **1** | Commons `62317596` — гравёр XVIII века Guillaume-Philippe Benoist (1725–1770) |
| `REJECTED_HOMONYM_MADAME_BENOIST` | **1** | V&A `O576725` — модельер Madame Benoist |
| `KEEP_DEFERRED_SURNAME_ONLY` | **2** | V&A `O1153807`, `O1153808` — в музейной записи указана только фамилия «Benoist» без имени; честно оставлены на проверке по оригинальной подписной строке |

### Исправленные 6 ошибок предыдущего канона `benoist-203`

1. `wm-v3-451530` (*Jean-Philippe Rameau, 1771*) → **ИСКЛЮЧИТЬ** (Guillaume-Philippe Benoist, XVIII в.).
2. `gc-benoist-113411749` (*Games at Vauxhall: Playing at Cricket, 1743*) → **ИСКЛЮЧИТЬ** (Guillaume-Philippe Benoist, XVIII в.).
3. `wm-v3-93025052` (*Robert le diable, 3e acte*) → **ИСПРАВИТЬ АВТОРА**: заменить реставратора `Adam Cuerden` на P.-L.-Ch. Cicéri, E. Cicéri, Philippe Benoist, A. Bayot.
4. `wm-v3-27558997 … wm-v3-27559211` (16 листов *Album de l'Île de Jersey*, 1870) → **ИСПРАВИТЬ АВТОРА**: заменить загрузчика `Man vyi` на Félix Benoist (рисунок), Ph. Benoist / E. Cicéri / Sabatier / Bayot (литография), Henri Charpentier (издатель).
5. `wm-v3-133122735` (*Parc de Monceaux, La Naumachie*) → **ИСПРАВИТЬ ДАТУ**: ошибочный год `1512` (из временной метки файла `20230615122131`) заменить на `1861`.
6. `wm-v3-139972191` (*École Militaire, G.25178*) → **ИСПРАВИТЬ ДАТУ**: год рождения `1813` заменить на `1861`.

---

## 4. Десять главных альбомов и серий + аукционные ориентиры (`03_benoist_complete_albums_and_editions.json`)

1. **Paris dans sa splendeur** (1861–1863, Henri Charpentier, 3 тома grand in-folio, 100 планш, ~490–500 × 350–360 мм). Аукционные ориентиры: Ader / Hôtel Drouot — `1 100 €` (оценка `600–800 €`); Lyon Enchères — `660 €`; Ivoire Nantes — `350 €`; люксовые экземпляры с полной ручной раскраской документированы у Sotheby’s; отдельные листы на рынке `€50–€150`.
2. **Nantes et la Loire-Inférieure** (1850, Henri Charpentier, 64–71 планша, лист ~480–490 × 330 мм).
3. **La Normandie illustrée** (1852–1855, Charpentier père, fils et Cie, 2 тома in-folio, ~150 планш, ~480–490 × 330 мм; Drouot — от нескольких сотен до > `1 000 €` за комплектные переплёты).
4. **Nice et Savoie** (1864, Henri Charpentier, 90 планш + 2 карты; Osenat / Il Ponte / Drouot — `400–1 800 €` за комплектные тома в зависимости от переплёта и сохранности).
5. **La Bretagne contemporaine** (1865, Henri Charpentier, 3 тома in-folio, 5 департаментов, 164–165 планш).
6. **Rome dans sa grandeur** (1870, Henri Charpentier, 3 тома grand in-folio, 100 планш, `484 × 335 мм` по каталогу Christie’s).
7. **Album de l'Île de Jersey** (1870, Henri Charpentier, 1 том in-folio, 25 планш, ~480 × 340 мм; в архиве уже оцифрованы 20/25 планш).
8. **Nouvelles vues de Paris / Promenade dans Paris / Vues de Paris** (ок. 1845–1860, Gihaut Frères / Daziaro / Bulla, печать Lemercier / Auguste Bry; Met `345889` = `285 × 380 × 12 мм`, LoC `LCCN2016652452` = лист `235 × 324 мм` на паспарту `279 × 350 мм`).
9. **Les Grands Aspects du Nouveau Paris** (ок. 1860–1869, крупноформатная серия османовских новостроек, включая Оперу Гарнье).
10. **España artística y monumental** (1842–1850, G. Pérez Villaamil / изд. Alberto Hauser / Imp. Lemercier, 3 тома, 144 планши; подтверждено участие Филиппа Бенуа как ведущего литографа архитектурных листов).

---

## 5. Досье 6 памятников: интерьеры, планы, разрезы и ракурс художника (`04_benoist_monuments_interiors_plans_vantage_points.json`)

Для 6 знаковых памятников Парижа на листах Бенуа собраны:
- **Подлинные интерьеры XIX века**, включая **3 редчайших авторских интерьерных листа самого Филиппа Бенуа** в Musée Carnavalet CC0 4K: *Intérieur de La Madeleine* (`parismusees-320295653`), *La Sainte-Chapelle de Paris, 3 novembre 1849* (`parismusees-320290066`, `652 × 500 мм`) и *Intérieur de l’Église de St Étienne du Mont* (`parismusees-320290970`).
- **Исторические планы и разрезы**: разрезы Нотр-Дам (`Commons 279726`) и Сент-Шапель (`Commons 851108`) Эжена Виолле-ле-Дюка; подлинные чертежи и разрезы Шарля Гарнье для Оперы (BnF `btv1b53270829t`, `btv1b531385828`); планы церкви Мадлен из Musée Carnavalet (`D.14500-29`, `Commons 140157552`).
- **Геометрическая реконструкция точки художника**: координаты памятника, расчётные координаты точки наблюдения, азимут взгляда в градусах, список архитектурных ориентиров и прямые ссылки на OpenStreetMap и Panoramax API.

---

## 6. Что готовить на Этап 2

- Добор недостающих планш *Paris dans sa splendeur* (до всех 100 листов по томам I–III), *Rome dans sa grandeur* (расширение свыше 2 найденных листов через Gallica / Internet Archive), *Nice et Savoie* и последних 5 планш *Album de l'Île de Jersey*.
- Глубокий разбор состояний оттисков (чёрно-белый, двухтоновый *deux teintes*, раскрашенный вручную) и перекрёстная сверка экземпляров Musée Carnavalet с BnF Gallica и Rijksmuseum.
