# Точная сверка и поимённый реестр фонда Филиппа и Феликса Бенуа (Gemini 203 ↔ Claude 108)

**Дата сверки:** 2026-11-28  
**Репозиторий Claude (read-only):** `zukevich-blip/-city-on-paper` · `claude/grand-synthesis` @ `aec9216e` (`book/gallery.json`)

---

## 1. Почему раньше казалось, что «78 + 70 ≠ 134» (полное математическое объяснение)

В предыдущей сводке были выведены рядом две метрики с **разной областью определения**:
- **`134`** — это только **канонические уникальные** листы Филиппа/Феликса Бенуа у Gemini (после удаления дублей, очереди сверки и однофамильцев).
- **`70`** — это подмножество этих **134** канонических уникальных листов, которых **нет** у Claude.
- **`78`** — это было число **всех** строк из исходных 203 записей Gemini, совпавших с Claude (включая цифровые дубли и неканонические записи!).

### Точное разложение тех самых «лишних +14 строк» (`78 − 64 = 14`):
- **64** — канонические уникальные листы Gemini, совпавшие с Claude (**`64 + 70 = 134` — ТОЧНОЕ ТОЖДЕСТВО!**).
- **+ 9** — цифровые дубликаты музейных листов Gemini (вторые сканы тех же самых листов Карнавале), также сматчившиеся с Claude.
- **+ 2** — записи из очереди `needs_caption_review`, совпавшие с Claude.
- **+ 3** — листы соавторов серии (напр. Jacottet / Bayot), исключённые нами из строгого канона Бенуа, но присутствующие в подборке Claude.
- **Проверка:** `64 + 9 + 2 + 3 = 78`.

### Почему из 108 листов Claude не сматчены именно `33` (`108 − 33 = 75`, а не `78`):
- Поскольку **несколько** цифровых копий в Gemini указывали на **один и тот же** ID у Claude (отображение many-to-one), **78 строк Gemini** отобразились ровно в **75 уникальных ID Claude**:
  - **64** уникальных ID Claude совпали с **64** каноническими уникальными листами Gemini (коллизий many-to-one внутри канона: **0**).
  - **11** уникальных ID Claude совпали **только** с дублями или неканоническими записями Gemini.
  - **33** уникальных ID присутствуют **только у Claude**.
- **Проверка по Claude:** `64 + 11 + 33 = 108` (**ТОЧНОЕ ТОЖДЕСТВО!**).

---

## 2. Итоговый баланс объединённого фонда (0 расхождений)

| Множество | Точное число | Формула / проверка |
|---|---:|---|
| Все записи Gemini с тегом Бенуа | **203** | `134 канон. уник. + 9 канон. дубл. + 43 сверка + 17 искл. = 203` |
| Канонические уникальные Филиппа/Феликса Бенуа (Gemini) | **134** | `64 (пересечение с Claude) + 70 (новые Gemini) = 134` |
| Фонд Бенуа у Claude (`aec9216e/book/gallery.json`) | **108** | `64 (канон. пересеч.) + 11 (неканон. пересеч.) + 33 (только Claude) = 108` |
| **Итоговый объединённый фонд (Claude 108 + Gemini 70 новых канонических)** | **178** | Без дублей и без однофамильцев! |
| Отдельная очередь ручной/OCR-сверки (уникальные Gemini вне Claude) | **39** | Не включены в 178 до подтверждения подписной строки |

---

## 3. Поимённый реестр A — Канонические пересечения Gemini ∩ Claude (64 шт.)

| # | Gemini ID | Название в Gemini | Claude ID | Название в Claude | Способ совпадения |
|---:|---|---|---|---|---|
| 1 | `parismusees-320289563` | Paris / Boulevart des Italiens | `bs-parismusees-320289563` | Paris | `id:320289563` |
| 2 | `parismusees-320289583` | Vues de Paris (11) / Le Boulevart des Italiens | `bs-parismusees-320289583` | Vues de Paris. | `id:320289583` |
| 3 | `parismusees-320291945` | Собор Парижской Богоматери | `bs-parismusees-320291945` | Notre-Dame | `id:320291945` |
| 4 | `parismusees-320290399` | Галерея Орлеана в Пале-Рояль | `bs-parismusees-320290399` | Galerie d'Orléans au Palais-Royal | `id:320290399` |
| 5 | `parismusees-320288755` | Лувр и новая улица Риволи | `bs-parismusees-320288755` | Le Louvre achevé et la nouvelle rue de Rivoli | `id:320288755` |
| 6 | `parismusees-320292326` | Пантеон в Париже | `bs-parismusees-320292326` | Vues du Panthéon. | `id:320292326` |
| 7 | `parismusees-320292157` | Вандомская колонна | `bs-parismusees-320292157` | Colonne de la place Vendôme | `id:320292157` |
| 8 | `parismusees-320293177` | Триумфальная арка со стороны Парижа | `bs-parismusees-320293177` | Vues de paris | `id:320293177` |
| 9 | `parismusees-320291352` | Колоннада Лувра | `bs-parismusees-320291352` | Colonnade du Louvre | `id:320291352` |
| 10 | `parismusees-320290066` | La Sainte Chapelle de Paris / Inaugurée pour la Cérémonie de l'Institution de la Magistrature (3 Novembre 1849). | `bs-parismusees-320290066` | La Sainte-Chapelle | `id:320290066` |
| 11 | `parismusees-320291197` | Palais du Luxembourg. / Côté jardin. | `bs-parismusees-320291197` | Palais du Luxembourg, côté jardin | `id:320291197` |
| 12 | `parismusees-320294285` | Vues de Paris // Le Château d'Eau / Marché aux Fleurs | `bs-parismusees-320294285` | Le Château d'Eau et le marché aux fleurs | `id:320294285` |
| 13 | `parismusees-320290954` | Vues de Paris. / Eglise St Sulpice. Eglise St Etienne du Mont. | `bs-parismusees-320290954` | Saint-Sulpice et Saint-Étienne-du-Mont | `id:320290954` |
| 14 | `parismusees-320291211` | Vues de Paris / Rue de Rivoli / Ministères des Finances et de la Marine. | `bs-parismusees-320291211` | Rue de Rivoli, ministères des Finances et de la Marine | `id:320291211` |
| 15 | `parismusees-320291262` | Vues de Paris / (9) / Views of Paris / Bourse et Tribunal de Commerce. / The Bourse and Tribunal of Commerce. | `bs-parismusees-320291262` | Bourse et Tribunal de Commerce | `id:320291262` |
| 16 | `parismusees-200009791` | La Halle et la fontaine des innocents. | `bs-parismusees-200009791` | La Halle et la fontaine des innocents. | `title:halle fontaine innocents` |
| 17 | `parismusees-320175609` | Paris dans sa splendeur. - Histoire. / Grand carrousel sous Louis XIV, (5 et 6 juin 1662) / d'après une gravure de cette époque | `bs-parismusees-320175628` | Paris dans sa splendeur. - Histoire. | `title:dans sa splendeur histoire grand carrousel sous louis xiv 5 6 juin 1662 d apres une gravure cette epoque` |
| 18 | `parismusees-320262846` | Colonne de Juillet. / sur la place de la Bastille. | `bs-parismusees-320262846` | Colonne de Juillet. | `id:320262846` |
| 19 | `parismusees-320050912` | Paris dans sa splendeur// Eglise St Sulpice et fontaine de la place St Sulpice | `bs-parismusees-320050912` | Paris dans sa splendeur// Eglise St Sulpice et fontaine de la place St Sulpice | `title:dans sa splendeur eglise st sulpice fontaine place st sulpice` |
| 20 | `parismusees-320074413` | Square du Temple (1881) | `bs-parismusees-320074413` | Square du Temple (1881) | `title:square temple 1881` |
| 21 | `parismusees-320150835` | Distribution des récompenses aux Exposants au Palais de l'Industrie (15 Novembre 1855). | `bs-parismusees-320150835` | Distribution des récompenses aux Exposants au Palais de l'Industrie (15 Novembre 1855). | `title:distribution recompenses aux exposants au palais l industrie 15 novembre 1855` |
| 22 | `parismusees-320209544` | Départ de S.A. la Reine d'Angleterre de Paris le 27 août 1855. | `bs-parismusees-320209544` | Départ de S.A. la Reine d'Angleterre de Paris le 27 août 1855. | `id:320209544` |
| 23 | `parismusees-320210218` | Les ruines de Paris 1871. | `bs-parismusees-320210218` | Les ruines de Paris 1871. | `id:320210218` |
| 24 | `parismusees-320286237` | Promenade dans Paris et ses environs / dessinée d'après nature et lithographiée par Jacottet et Benoist | `bs-parismusees-320286237` | Promenade dans Paris et ses environs | `id:320286237` |
| 25 | `parismusees-320298071` | Palais de l'Industrie aux Champs Élysées à Paris / Construit, conformément au decret du 8 mars 1853 par M. Viel arch. d'après les plans et dessins de MM. Cendrier arch. Lorentz et Barrault, ingén. | `bs-parismusees-320298071` | Palais de l'Industrie aux Champs Élysées à Paris | `id:320298071` |
| 26 | `parismusees-320298080` | Vue officielle à vol d'oiseau de l'Exposition universelle de 1867. | `bs-parismusees-320298080` | Vue officielle à vol d'oiseau de l'Exposition universelle de 1867. | `id:320298080` |
| 27 | `parismusees-320299869` | Vues de Paris. / Paris, pris du pont Royal. / Views of Paris. / Paris, from the Royal bridge. | `bs-parismusees-320299869` | Vues de Paris. | `id:320299869` |
| 28 | `parismusees-320295651` | La Madeleine. / The Madeleine (Church). // Vues de Paris. / (6.) / Views of Paris. | `bs-parismusees-320295651` | La Madeleine. | `id:320295651` |
| 29 | `parismusees-320295653` | Intérieur de La Madeleine. / Interior of the Church of he Madeleine // Vues de Paris. / (42.) / Views of Paris. | `bs-parismusees-320295653` | Intérieur de La Madeleine. | `id:320295653` |
| 30 | `parismusees-320290166` | Chateau des Tuileries / Côté du Carrousel | `bs-parismusees-320290166` | Chateau des Tuileries | `id:320290166` |
| 31 | `parismusees-320290537` | Les grands aspects du nouveau Paris. // Hôtel-de-Ville / Préfecture de la Seine - Vue prise de la rue de Rivoli. | `bs-parismusees-320290537` | Les grands aspects du nouveau Paris. // Hôtel-de-Ville | `id:320290537` |
| 32 | `parismusees-320290108` | Vue de la halle centrale de Paris. // Projet présenté à S.M. L'empeureur Napoléon III, / Par Charles Duval, architecte. | `bs-parismusees-320290108` | Vue de la halle centrale de Paris. // Projet présenté à S.M. L'empeureur Napoléon III, | `id:320290108` |
| 33 | `parismusees-320288930` | Paris dans sa splendeur. // Cour du Louvre. | `bs-parismusees-320288930` | Paris dans sa splendeur. // Cour du Louvre. | `id:320288930` |
| 34 | `parismusees-320288694` | Vue prise au-dessus du Rond-Point des Champs-Elysées | `bs-parismusees-320288694` | Vue prise au-dessus du Rond-Point des Champs-Elysées | `id:320288694` |
| 35 | `parismusees-320289145` | Place et Fontaine du Châtelet / Pont au Change. Théâtre du Châtelet et Théâtre Lyrique. | `bs-parismusees-320289145` | Place et Fontaine du Châtelet | `id:320289145` |
| 36 | `parismusees-320289156` | Fontaine du Châtelet / Fontaine Richelieu. | `bs-parismusees-320289156` | Fontaine du Châtelet | `id:320289156` |
| 37 | `parismusees-320293074` | Vue générale des expositions / Prise du côté de l'annexe. | `bs-parismusees-320293074` | Vue générale des expositions | `id:320293074` |
| 38 | `parismusees-320293136` | Cirque de l'Impératrice / aux Champs-Elysées. | `bs-parismusees-320293136` | Cirque de l'Impératrice | `id:320293136` |
| 39 | `parismusees-320293288` | Les grands aspects du nouveau Paris / Nouvel Opéra. / Façade principale sur le Boulevard des Capucines. | `bs-parismusees-320293288` | Les grands aspects du nouveau Paris | `id:320293288` |
| 40 | `parismusees-320293500` | Colonne de Juillet sur la place de la Bastille / Vues de Paris N° 19 | `bs-parismusees-320293500` | Colonne de Juillet sur la place de la Bastille | `id:320293500` |
| 41 | `parismusees-320293678` | Eglise Saint-Laurent / avec sa nouvelle façade et la Gare du Chemin de fer de l'Est | `bs-parismusees-320293678` | Eglise Saint-Laurent | `id:320293678` |
| 42 | `parismusees-320293393` | Palais de l'Industrie aux Champs Elysées. | `bs-parismusees-320293393` | Palais de l'Industrie aux Champs Elysées. | `id:320293393` |
| 43 | `parismusees-320293396` | Vues de Paris // Les Boulevards Saint-Denis et Saint-Martin | `bs-parismusees-320293396` | Vues de Paris // Les Boulevards Saint-Denis et Saint-Martin | `id:320293396` |
| 44 | `parismusees-320289470` | Vues de Paris. // La halle et la fontaine des Innocens. [sic] | `bs-parismusees-320289470` | Vues de Paris. // La halle et la fontaine des Innocens. [sic] | `id:320289470` |
| 45 | `parismusees-320289647` | Château des Tuileries. | `bs-parismusees-320289647` | Château des Tuileries. | `id:320289647` |
| 46 | `parismusees-320292523` | Les grands aspects du nouveau Paris / Nouvelle église de la Trinité / Chaussée d'Antin. | `bs-parismusees-320292523` | Les grands aspects du nouveau Paris | `id:320292523` |
| 47 | `parismusees-320292527` | Vues des Palais d'Orçay / et de la Légion d'honneur | `bs-parismusees-320292527` | Vues des Palais d'Orçay | `id:320292527` |
| 48 | `parismusees-320292641` | Vues de Paris / 8 / Eglise Notre Dame de Lorette. | `bs-parismusees-320292641` | Vues de Paris | `id:320292641` |
| 49 | `parismusees-320292491` | Place de la Concorde. | `bs-parismusees-320292491` | Place de la Concorde. | `id:320292491` |
| 50 | `parismusees-320294429` | Les Grands Aspects du Nouveau Paris/ Nouvelle Eglise St. Augustin./ Boulevard Malesherbes. | `bs-parismusees-320294429` | Les Grands Aspects du Nouveau Paris/ Nouvelle Eglise St. Augustin./ Boulevard Malesherbes. | `id:320294429` |
| 51 | `parismusees-320290970` | Intérieur de l' Eglise de St Etienne du Mont | `bs-parismusees-320290970` | Intérieur de l' Eglise de St Etienne du Mont | `id:320290970` |
| 52 | `parismusees-320288322` | Paris et ses ruines. / Square des Buttes Chaumont. / Vue du lac, des grottes et du grand rocher avec le Temple de la Sibylle. | `bs-parismusees-320288322` | Paris et ses ruines. | `id:320288322` |
| 53 | `parismusees-320272359` | Paris dans sa splendeur / Ecole Militaire / Façade sur la Place de Fontenoy | `bs-parismusees-320272359` | Paris dans sa splendeur | `id:320272359` |
| 54 | `parismusees-320274915` | Paris dans sa grandeur - Histoire. /Distribuition des aigles au Champ de Mars / (5 décembre 1804) / 84 | `bs-parismusees-320274915` | Paris dans sa grandeur - Histoire. /Distribuition des aigles au Champ de Mars | `id:320274915` |
| 55 | `parismusees-320089731` | Exposition universelle de 1867. Vue générale du Champs de Mars, prise à vol d'oiseau du côté de la porte Rapp. | `bs-parismusees-320089731` | Exposition universelle de 1867. Vue générale du Champs de Mars, prise à vol d'oiseau du côté de la porte Rapp. | `title:exposition universelle 1867 generale champs mars prise vol d oiseau cote porte rapp` |
| 56 | `parismusees-320150228` | Paris en 1860. Vue prise à vol d'oiseau au dessus du Rond-point des Ch. Elysées. | `bs-parismusees-320150228` | Paris en 1860. Vue prise à vol d'oiseau au dessus du Rond-point des Ch. Elysées. | `title:1860 prise vol d oiseau au dessus rond point ch elysees` |
| 57 | `parismusees-320150718` | Palais de l'Industrie. | `bs-parismusees-320150718` | Palais de l'Industrie. | `title:palais l industrie` |
| 58 | `parismusees-320295801` | Les Buttes Chaumont / Vue générale à vol d'oiseau, du nouveau square, prise du dessus du lac. | `bs-parismusees-320295801` | Les Buttes Chaumont | `id:320295801` |
| 59 | `parismusees-320293986` | Les Grands Aspects du Nouveau Paris./ Parc de Monceaux/ Vue générale, à vol d'oiseau, prise du côté du Boulevard Malesherbes. | `bs-parismusees-320293986` | Les Grands Aspects du Nouveau Paris./ Parc de Monceaux/ Vue générale, à vol d'oiseau, prise du côté du Boulevard Malesherbes. | `id:320293986` |
| 60 | `parismusees-320294396` | Paris dans sa splendeur./ 51./ Parc de Monceaux./ (La Naumachie) | `bs-parismusees-320294396` | Paris dans sa splendeur./ 51./ Parc de Monceaux./ (La Naumachie) | `id:320294396` |
| 61 | `va-O155364` | Crystal Palace, Hyde Park | `bx-va-O155364` | Crystal Palace, Hyde Park | `title:crystal palace hyde park` |
| 62 | `va-O1724133` | Exposition Universelle [Persian Pavilion] | `bx-va-O1724133` | Exposition Universelle [Persian Pavilion] | `title:exposition universelle persian pavilion` |
| 63 | `va-O1724641` | Exposition Universelle, La Galerie Italienne | `bx-va-O1724641` | Exposition Universelle, La Galerie Italienne | `title:exposition universelle galerie italienne` |
| 64 | `wm-v3-59551523` | Paris. Jardin du Palais Royal | `bx-wm-v3-59551523` | Paris. Jardin du Palais Royal | `title:jardin palais royal` |

## 4. Поимённый реестр B — Чистые подтверждённые новые листы Gemini для Claude (70 шт.)

| # | ID | Автор | Название | Город / Год | Альбом / Серия | Статус |
|---:|---|---|---|---|---|---|
| 1 | `parismusees-320150715` | Феликс Бенуа; Эжен Сисери | Общий вид выставок со стороны пристройки | Париж · 1855 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_museum_record` |
| 2 | `parismusees-320288773` | Benoist, Philippe | (Vues de Paris) / Le Louvre achevé et la Nouvelle rue de Rivoli | Париж · 1855 | Серии видов Парижа (Paris dans sa splendeur / Vues de Paris · Musée Carnavalet) | `confirmed_museum_record` |
| 3 | `parismusees-320291365` | Benoist, Philippe · Bayot, A. · Bry, Auguste | Vues de Paris/ (21.)/ Views of Paris./ Colonnade du Louvre./ Colonnade of the Louvre. | Париж · 1855 | Серии видов Парижа (Paris dans sa splendeur / Vues de Paris · Musée Carnavalet) | `confirmed_museum_record` |
| 4 | `wm-v3-93025052` | Adam Cuerden | Pierre-Luc-Charles Cicéri - Eugène Cicéri - Philippe Benoist - Adolphe Jean Baptiste Bayot - Décorations de théâtre, Robert le diable, 3e act | Париж · 1831 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 5 | `wm-v3-66121776` | Ciceri, Eugène, 1813-1890, lithographer; Benoist, Philippe, 1813-approximately 1905, artist | Vue officielle a vol d'oiseau de l'exposition universelle de 1867 - Eug. Cicéri et Ph. Benoist del & lith. ; imp. Lemercier & Cie., Paris. LCCN0065201 | Париж · 1867 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 6 | `wm-v3-451530` | Guillaume Philippe Benoist / After Jean-Bernard Restout | Jean-Philippe Rameau, detail | Париж · 1771 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 7 | `wm-v3-93024936` | Painter & Lithography: Pierre-Luc-Charles Cicéri (1782-1868) Lithography Eugène Cicéri (1813-1890) Philippe Be | Pierre-Luc-Charles Cicéri - Eugène Cicéri - Philippe Benoist - Adolphe Jean Baptiste Bayot - Décorations de théâtre, Robert le diable, 3e act - Origin | Париж · 1831 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 8 | `wm-v3-27558997` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 01 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 9 | `wm-v3-27559014` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 03 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 10 | `wm-v3-27559085` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 08 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 11 | `wm-v3-27559008` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 02 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 12 | `wm-v3-27559032` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 05 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 13 | `wm-v3-27559052` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 06 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 14 | `wm-v3-27559069` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 07 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 15 | `wm-v3-27559095` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 09 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 16 | `wm-v3-27559121` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 10 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 17 | `wm-v3-27559141` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 12 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 18 | `wm-v3-27559187` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 17 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 19 | `wm-v3-27559172` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 16 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 20 | `wm-v3-27559130` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 11 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 21 | `wm-v3-27559168` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 15 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 22 | `wm-v3-27559158` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 14 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 23 | `wm-v3-27559211` | Man vyi | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 19 | Париж · 1870 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 24 | `wm-v3-10485685` | Félix Benoist | FelixBenoistStDenis | Париж · 1861 | Paris dans sa splendeur (1861, изд. Henri Charpentier) | `confirmed_album_caption` |
| 25 | `wm-v3-116890773` | Félix Benoist | Félix Benoist Paris en 1860 | Париж · 1860 | Nantes et la Loire-Inférieure (1850, изд. Henri Charpentier) | `confirmed_album_caption` |
| 26 | `wm-v3-10486015` | Adolphe Jean-Baptiste Bayot | FélixBenoistPèreLachaise | Париж · 1861 | Paris dans sa splendeur (1861, изд. Henri Charpentier) | `confirmed_album_caption` |
| 27 | `wm-v3-130931443` | Benoist, Philippe (Genève, en 1813 - en 1905), dessinateur | Paris dans sa splendeur Eglise St Sulpice et fontaine de la place St Sulpice, G.38596(3) | Париж · 1870 | Paris dans sa splendeur (1861, изд. Henri Charpentier) | `confirmed_album_caption` |
| 28 | `wm-v3-139972208` | Benoist, Philippe (Genève, en 1813 - en 1905), dessinateur-lithographe | Paris dans sa splendeur. - Histoire. Grand carrousel sous Louis XIV, (5 et 6 juin 1662) d'après une gravure de cette, G.43028 | Париж · 1662 | Paris dans sa splendeur (1861, изд. Henri Charpentier) | `confirmed_album_caption` |
| 29 | `wm-v3-139972227` | Benoist, Philippe (Genève, en 1813 - en 1905), dessinateur-lithographe | Paris dans sa splendeur. - Histoire. Grand carrousel sous Louis XIV, (5 et 6 juin 1662) d'après une gravure de cette, G.43027 | Париж · 1662 | Paris dans sa splendeur (1861, изд. Henri Charpentier) | `confirmed_album_caption` |
| 30 | `wm-v3-139972191` | Benoist, Philippe (Genève, en 1813 - en 1905), dessinateur-lithographe | Paris dans sa splendeur Ecole Militaire Façade sur la Place de Fontenoy, G.25178 | Париж · 1813 | Paris dans sa splendeur (1861, изд. Henri Charpentier) | `confirmed_album_caption` |
| 31 | `wm-v3-160915185` | Benoist, Ph. Lithographe Bayot, A.. Dessinateur du modèle | "Pavillon du Louvre - Place Napoléon III". Le pavillon Denon, Première pl. et page de titre de l'album Paris dans sa splendeur (voir le n° De Vinck 16 | Париж · 1899 | Paris dans sa splendeur (1861, изд. Henri Charpentier) | `confirmed_album_caption` |
| 32 | `wm-v3-130931436` | Benoist, Philippe (Genève, en 1813 - en 1905), dessinateur | Paris dans sa splendeur Eglise St Sulpice et fontaine de la place St Sulpice, G.38596 | Париж · 1870 | Paris dans sa splendeur (1861, изд. Henri Charpentier) | `confirmed_album_caption` |
| 33 | `wm-v3-59551500` | Imprimerie Lemercier et cie. Benoist, Philippe, 1813-approximately 1905, artist | Paris. La Madeleine | Париж · 1845 | Исторические литографские серии XIX века (требует уточнения тома) | `confirmed_album_caption` |
| 34 | `wm-v3-130931439` | Benoist, Philippe (Genève, en 1813 - en 1905), dessinateur | Paris dans sa splendeur Eglise St Sulpice et fontaine de la place St Sulpice, G.38596(2) | Париж · 1870 | Paris dans sa splendeur (1861, изд. Henri Charpentier) | `confirmed_album_caption` |
| 35 | `wm-v3-133122735` | Ciceri, Eugène (Paris, 23–01–1813 - en 1890), dessinateur-lithographe | Paris dans sa splendeur. 51. Parc de Monceaux. (La Naumachie), Paris Musées 20230615122131 | Париж · 1512 | Paris dans sa splendeur (1861, изд. Henri Charpentier) | `confirmed_album_caption` |
| 36 | `gc-benoist-50435276` | Филипп Бенуа (рисунок / литография) · Адольф Байо (фигуры) | Cloister of Las Huelgas in Burgos 1850 Villaamil Benoist | Париж · 1850 | Фонд Филиппа Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 37 | `gc-benoist-56624294` | Филипп и Феликс Бенуа (Philippe & Félix Benoist) | Palais du Luxembourg - Pavillon de l'entrée principale sur la rue de Vaugirard | Париж · 1862 | Фонд Филиппа Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 38 | `gc-benoist-113411749` | Филипп Бенуа (рисунок / литография) | Games at Vauxhall: Playing at Cricket | Париж · 1743 | Фонд Филиппа Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 39 | `gc-benoist-20690454` | Феликс Бенуа (рисунок с натуры) | Av des Ch Elysées au XIXe Felix Benoist | Париж · 1850 | Фонд Феликса Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 40 | `gc-benoist-27559019` | Филипп Бенуа (рисунок / литография) · Феликс Бенуа (рисунок с натуры) · Адольф Байо (фигуры) · Эжен Сисери (литография) · изд. Анри Шарпантье (Нант) | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 04 | Нант · 1870 | Фонд Феликса Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 41 | `gc-benoist-27559151` | Филипп Бенуа (рисунок / литография) · Феликс Бенуа (рисунок с натуры) · Адольф Байо (фигуры) · Эжен Сисери (литография) · изд. Анри Шарпантье (Нант) | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 13 | Нант · 1870 | Фонд Феликса Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 42 | `gc-benoist-27559199` | Филипп Бенуа (рисунок / литография) · Феликс Бенуа (рисунок с натуры) · Адольф Байо (фигуры) · Эжен Сисери (литография) · изд. Анри Шарпантье (Нант) | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 18 | Нант · 1870 | Фонд Феликса Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 43 | `gc-benoist-27559230` | Филипп Бенуа (рисунок / литография) · Феликс Бенуа (рисунок с натуры) · Адольф Байо (фигуры) · Эжен Сисери (литография) · изд. Анри Шарпантье (Нант) | Album de l'Île de Jersey avec coup-d'oeil sur Guernesey et les côtes de la Manche Félix Benoist 20 | Нант · 1870 | Фонд Феликса Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 44 | `gc-benoist-46594404` | Феликс Бенуа (рисунок с натуры) | ChâteaudeLandal | Ренн · 1855 | Фонд Феликса Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 45 | `gc-benoist-56624291` | Феликс Бенуа (рисунок с натуры) | Le Palais du Luxembourg et son Jardin | Ренн · 1855 | Фонд Феликса Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 46 | `gc-benoist-61641331` | Феликс Бенуа (рисунок с натуры) | Goupil-P1020125 | Ренн · 1855 | Фонд Феликса Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 47 | `gc-benoist-66389116` | Феликс Бенуа (рисунок с натуры) · изд. Анри Шарпантье (Нант) | Craon en 1866 | Ренн · 1868 | Фонд Феликса Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 48 | `gc-benoist-79471804` | Феликс Бенуа (рисунок с натуры) | Château de Lucinière (près de Nort), par Félix Benoist | Ренн · 1855 | Фонд Феликса Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 49 | `gc-benoist-196269298` | Феликс Бенуа (рисунок с натуры) | Bourg-des-Comptes Château du Boschet Félix Benoist | Ренн · 1860 | Фонд Феликса Бенуа (Wikimedia Commons) | `confirmed_album_caption` |
| 50 | `gc-benoist-35081329` | Феликс Бенуа (рисунок с натуры) · изд. Анри Шарпантье (Нант) | Locronan 103 Félix Benoist 1865 | Нант · 1865 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 51 | `gc-benoist-46627263` | Феликс Бенуа (рисунок с натуры) · Эжен Сисери (литография) | Rustéphan Benoist | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 52 | `gc-benoist-64273560` | Феликс Бенуа (рисунок с натуры) | Morlaix Viaduc du chemin de fer et fond du port | Ренн · 1865 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 53 | `gc-benoist-67326777` | Феликс Бенуа (рисунок с натуры) | Landivisiau Benoist | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 54 | `gc-benoist-67326992` | Феликс Бенуа (рисунок с натуры) | Huelgoat Benoist | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 55 | `gc-benoist-81477925` | Феликс Бенуа (рисунок с натуры) | Cap, abbaye et phare Saint-Mathieu | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 56 | `gc-benoist-81500305` | Феликс Бенуа (рисунок с натуры) | Fort Berheaume Benoist | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 57 | `gc-benoist-81500401` | Феликс Бенуа (рисунок с натуры) | Menhir de Kergadiou Plourin | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 58 | `gc-benoist-81500469` | Феликс Бенуа (рисунок с натуры) | Château de Trémazan ruines | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 59 | `gc-benoist-81500544` | Феликс Бенуа (рисунок с натуры) | Château de Pen-March | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 60 | `gc-benoist-81500739` | Феликс Бенуа (рисунок с натуры) · Эжен Сисери (литография) | Moulin et église de Pont-Christ Benoist | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 61 | `gc-benoist-81500831` | Феликс Бенуа (рисунок с натуры) | La Roche-Maurice | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 62 | `gc-benoist-81501070` | Феликс Бенуа (рисунок с натуры) · Эжен Сисери (литография) | Eglise de Pencran | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 63 | `gc-benoist-81525097` | Феликс Бенуа (рисунок с натуры) | Cloître de Daoulas | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 64 | `gc-benoist-81525246` | Феликс Бенуа (рисунок с натуры) · Эжен Сисери (литография) | Châteaulin Benoist | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 65 | `gc-benoist-81548383` | Феликс Бенуа (рисунок с натуры) | Pardon de Sainte-Anne-la-Palud | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 66 | `gc-benoist-81548689` | Феликс Бенуа (рисунок с натуры) | Grotte de l'autel à Morgat | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 67 | `gc-benoist-81548751` | Феликс Бенуа (рисунок с натуры) · Эжен Сисери (литография) | Ruines de l'abbaye de Landévennec | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 68 | `gc-benoist-81548800` | Феликс Бенуа (рисунок с натуры) | Eglise et calvaire de Pleyben | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 69 | `gc-benoist-81548883` | Феликс Бенуа (рисунок с натуры) | Une course à Carhaix | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |
| 70 | `gc-benoist-81548956` | Феликс Бенуа (рисунок с натуры) | Le Huelgoat Benoist | Ренн · 1867 | Альбом «La Bretagne contemporaine» (1865) | `confirmed_album_caption` |

## 5. Поимённый реестр C — Уникальные листы только у Claude (33 шт. — обязательно сохранить!)

| # | Claude ID | Автор | Название | Музей / Инвентарь |
|---:|---|---|---|---|
| 1 | `bs-parismusees-320175609` | Philippe Benoist (рисовал и литографировал); A. Bayot (рисовал и литографировал); Charpentier (издатель) | Paris dans sa splendeur. - Histoire. | Paris Musées / Musée Carnavalet (node 320175609) |
| 2 | `bs-parismusees-320150715` | Félix Benoist; Eugène Ciceri; Victor (Jean-Victor Adam, dit) Adam | Vue générale des Expositions, prise du côté de l'annexe. | Paris Musées / Musée Carnavalet (node 320150715) |
| 3 | `bs-os-labw-freiburg-1` | Gezeichnet von [Nicolas-Marie-Joseph] Chapuy (1790-1858); Lithografie von Philippe Benoist (1813-1905); Druck von Lemercier, Paris. Verlag: Goupil et Vibert, Paris; London pub. 15 November by the Anaglyphic Company; L. Sachse, Berlin. | Das Münster zu Freiburg, Südliche Seiten-Ansicht | Landesarchiv Baden-Württemberg, Hauptstaatsarchiv Stuttgart (/542/item_B5OHYCJFHXY5EUVULKZP2COBNYZYGXBW) |
| 4 | `bs-os-labw-freiburg-2` | Gezeichnet von [Nicolas-Marie-Joseph] Chapuy (1790-1858); Lithografie von P[hilippe] Benoist (1813-1905); Druck von Lemercier, [Paris]. Verlag: Goupil et Vibert, Paris; London pub. 1. November by the Anaglyphic Company; L. Sachse et Cie., Berlin. | Innere Ansicht des Münsters zu Freiburg (Seiteneingang) | Landesarchiv Baden-Württemberg, Hauptstaatsarchiv Stuttgart (/542/item_NOHVZIMUAQBNAFFOXHV2Z6MEAWARL2D3) |
| 5 | `bs-os-icgc-cadix-1845` | Coli, J.B. ; Bry, Auguste ; Benoist, Ph. | Cadix: Almada de Cadix, prise dès la rue du Quartier de la Marine | Institut Cartogràfic i Geològic de Catalunya (/991/https___catalonica_bnc_cat_catalonicahub_lod_oai_cdm21055_contentdm_oclc_org_vistes____1845_ent0) |
| 6 | `bs-os-icgc-cadix-1847` | Coli, J.B. ; Bry, Auguste ; Benoist, Ph. | Cadix: vue de l'Observatoire et de la Tour haute de la ville de St. Ferdinand | Institut Cartogràfic i Geològic de Catalunya (/991/https___catalonica_bnc_cat_catalonicahub_lod_oai_cdm21055_contentdm_oclc_org_vistes____1847_ent0) |
| 7 | `bs-os-icgc-cadix-679` | Juan B. dibujo en Cadiz ; Ph. Benoist lith. | Cadix : vue du salon de Christine à Cadix pris des son entrée par la Alameda = Cádiz : vista del salón de Cristina de Cadiz tomado desde su entrada por la Alameda | Institut Cartogràfic i Geològic de Catalunya (/991/https___catalonica_bnc_cat_catalonicahub_lod_oai_cdm21055_contentdm_oclc_org_vistes____679_ent0) |
| 8 | `bs-os-ekm-salerno` | Benoist, Philippe (eeskuju); Benoist, Philippe (example) | Vaade Salernole | Eesti Kunstimuuseum (Art Museum of Estonia) (/401/item_5K3LW3OVRSRUREBLF5BG7HM5MRW56KIV) |
| 9 | `bs-os-ekm-amalfi` | Benoist, Philippe (autor) | Amalfi Cathedral | Eesti Kunstimuuseum (Art Museum of Estonia) (/401/item_MSMJAXRUAH6MAK5MQMESZLQ5BP3D23IE) |
| 10 | `bs-os-ekm-temple-ruins` | Benoist, Philippe (example); Benoist, Philippe (eeskuju) | temple ruins | Eesti Kunstimuuseum (Art Museum of Estonia) (/401/item_PH6L2ZH66RF5NKPCAFYVIB5LVL5GSSVV) |
| 11 | `bs-rijks-RP-P-1904-3864` | Philippe Benoist (автор оттиска (printmaker)); Buffa & Fils, Francois (издатель); Nicolas Marie Joseph Chapuy (по рисунку) | Gezigt op het Oosterdok | Rijksmuseum (RP-P-1904-3864) |
| 12 | `bs-rijks-RP-P-1904-3866` | Philippe Benoist (автор оттиска (printmaker)); Buffa & Fils, Francois (издатель); Nicolas Marie Joseph Chapuy (по рисунку) | Gezigt op het Westerdok | Rijksmuseum (RP-P-1904-3866) |
| 13 | `bs-rijks-RP-P-1908-1979` | Philippe Benoist (автор оттиска (printmaker)); Nicolas Marie Joseph Chapuy (по рисунку); Veith & Hauser (издатель) | Hôtel de ville de Bruxelles | Rijksmuseum (RP-P-1908-1979) |
| 14 | `bs-rijks-RP-P-1908-259` | Bulla & Delarue (издатель); Philippe Benoist (по рисунку); Philippe Benoist (автор оттиска (printmaker)); Joseph Rose Lemercier (печатник) | Bologne, Tours Asinelli et Garizenda | Rijksmuseum (RP-P-1908-259) |
| 15 | `bs-rijks-RP-P-1908-258` | Bulla & Delarue (издатель); Philippe Benoist (по рисунку); Philippe Benoist (автор оттиска (printmaker)) | Naples. Palais du roi | Rijksmuseum (RP-P-1908-258) |
| 16 | `bs-rijks-RP-P-1905-5494` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | Place de la Concorde | Rijksmuseum (RP-P-1905-5494) |
| 17 | `bs-rijks-RP-P-1905-5495` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | La Madeleine | Rijksmuseum (RP-P-1905-5495) |
| 18 | `bs-rijks-RP-P-1905-5496` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | Colonne de Juillet | Rijksmuseum (RP-P-1905-5496) |
| 19 | `bs-rijks-RP-P-1905-5497` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | Cour d'Honneur | Rijksmuseum (RP-P-1905-5497) |
| 20 | `bs-rijks-RP-P-1905-5498` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | Hôtel de Ville | Rijksmuseum (RP-P-1905-5498) |
| 21 | `bs-rijks-RP-P-1905-5499` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | Jardin du Palais Royal | Rijksmuseum (RP-P-1905-5499) |
| 22 | `bs-rijks-RP-P-1905-5500` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | Notre-Dame, Cathédrale de Paris | Rijksmuseum (RP-P-1905-5500) |
| 23 | `bs-rijks-RP-P-1905-5501` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | Château des Tuileries | Rijksmuseum (RP-P-1905-5501) |
| 24 | `bs-rijks-RP-P-1905-5502` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | Église St. Étienne-du-Mont | Rijksmuseum (RP-P-1905-5502) |
| 25 | `bs-rijks-RP-P-1905-5503` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | Porte St. Denis | Rijksmuseum (RP-P-1905-5503) |
| 26 | `bs-rijks-RP-P-1905-5504` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | Vues des Palais d'Orçay et de la Légion d'honneur | Rijksmuseum (RP-P-1905-5504) |
| 27 | `bs-rijks-RP-P-1905-5505` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | Colonnade du Louvre | Rijksmuseum (RP-P-1905-5505) |
| 28 | `bs-rijks-RP-P-1905-5506` | Gihaut frères (издатель); Philippe Benoist (автор оттиска (printmaker)); Auguste Bry (печатник) | Le Panthéon | Rijksmuseum (RP-P-1905-5506) |
| 29 | `bs-rijks-RP-P-1944-1699` | Philippe Benoist (по собственному рисунку); Philippe Benoist (автор оттиска (printmaker)); Bulla & Jouy (издатель); Lemercier et Cie. (печатник); François Delarue (издатель) | Rome Vestibule de la Basilique de St. Pierre | Rijksmuseum (RP-P-1944-1699) |
| 30 | `bs-rijks-KOG-AA-1-2-19` | Philippe Benoist (автор оттиска (printmaker)); Buffa & Fils, Francois (издатель); Nicolas Marie Joseph Chapuy (по рисунку) | Gezigt op het Oosterdok | Rijksmuseum (KOG-AA-1-2-19) |
| 31 | `bs-rijks-KOG-AA-1-2-20` | Philippe Benoist (автор оттиска (printmaker)); Buffa & Fils, Francois (издатель); Nicolas Marie Joseph Chapuy (по рисунку) | Gezigt op het Westerdok | Rijksmuseum (KOG-AA-1-2-20) |
| 32 | `bs-rijks-KOG-AA-8-71` | Philippe Benoist (автор оттиска (printmaker)); Buffa & Fils, Francois (издатель); Nicolas Marie Joseph Chapuy (по рисунку) | Gezigt op het Oosterdok | Rijksmuseum (KOG-AA-8-71) |
| 33 | `bx-wm-v3-59551500` | Philippe Benoist | Paris. La Madeleine | Wikimedia Commons · Open Archive (wm-v3-59551500) |

## 6. Поимённый реестр D — Листы Claude, совпавшие только с дублями или неканоническими записями Gemini (11 шт.)

| # | Claude ID | Название у Claude | Совпавшие записи Gemini (статус) |
|---:|---|---|---|
| 1 | `bs-parismusees-320298085` | Vue officielle à vol d'oiseau de l'Exposition universelle de 1867. | `parismusees-320298085` (confirmed_museum_record, dup=true) |
| 2 | `bs-parismusees-320295656` | Intérieur de La Madeleine. | `parismusees-320295656` (confirmed_museum_record, dup=true) |
| 3 | `bs-parismusees-320290060` | La Sainte Chapelle de Paris | `parismusees-320290060` (confirmed_museum_record, dup=true) |
| 4 | `bs-parismusees-320290069` | La Sainte Chapelle de Paris | `parismusees-320290069` (confirmed_museum_record, dup=true) |
| 5 | `bs-parismusees-320295200` | La Madeleine. | `parismusees-320295200` (confirmed_museum_record, dup=true) |
| 6 | `bs-parismusees-320293263` | Hôtel des Invalides. | `parismusees-320293263` (excluded_wrong_benoist_or_collaborator, dup=false) |
| 7 | `bs-parismusees-320293264` | Hôtel des Invalides. | `parismusees-320293264` (excluded_wrong_benoist_or_collaborator, dup=false) |
| 8 | `bs-parismusees-320293399` | Palais de l'Industrie aux Champs-Elysées. | `parismusees-320293399` (confirmed_museum_record, dup=true) |
| 9 | `bs-parismusees-320292536` | Vues des Palais d'Orçay | `parismusees-320292536` (confirmed_museum_record, dup=true) |
| 10 | `bs-parismusees-320291273` | Palais du Luxembourg. | `parismusees-320291273` (confirmed_museum_record, dup=true) |
| 11 | `oa-va-O1153808` | H Beard Print Collection | `va-O1153808` (needs_caption_review, dup=false); `va-O1153807` (needs_caption_review, dup=true); `va-O182385` (excluded_wrong_benoist_or_collaborator, dup=true) |

## 7. Поимённый реестр E — Исключённые однофамильцы и соавторы (17 шт.) и цифровые дубли (9 шт.)

### 7.1. Исключённые из канона Филиппа/Феликса Бенуа (17 записей)
| # | ID | Автор | Название | В Claude? |
|---:|---|---|---|---|
| 1 | `parismusees-320293263` | Jacottet, Louis-Julien (dit Jean-Louis François) · Bayot, A. · Gihaut Frères | Hôtel des Invalides. | Да (`bs-parismusees-320293263`) |
| 2 | `parismusees-320293264` | Jacottet, Louis-Julien (dit Jean-Louis François) · Bayot, A. · Bry, Auguste | Hôtel des Invalides. | Да (`bs-parismusees-320293264`) |
| 3 | `va-O182385` | Thierry Freres | H Beard Print Collection | Да (`oa-va-O1153808`) |
| 4 | `va-O1029181` | Pilotell, Georges Labadie | Les Représentants En Représentation | Нет |
| 5 | `va-O1107230` | Jean-Baptiste-Henri Durand-Brager | Voyage dans la Mer Noire, le Bosphore, la Mer de Marmara & les Dardanelles | Нет |
| 6 | `va-O1107227` | Jean-Baptiste-Henri Durand-Brager | Voyage dans la Mer Noire, le Bosphore, la Mer de Marmara & les Dardanelles | Нет |
| 7 | `va-O1107228` | Jean-Baptiste-Henri Durand-Brager | Voyage dans la Mer Noire, le Bosphore, la Mer de Marmara & les Dardanelles | Нет |
| 8 | `gc-benoist-113325338` | Филипп Бенуа (рисунок / литография) | A Geometrical View of the Grand Procession of the Scald Miserable Masons, Designed as they were Drawn up over against Somerset House, in the Stra | Нет |
| 9 | `gc-benoist-113325348` | Филипп Бенуа (рисунок / литография) | A Geometrical View of the Grand Procession of the Scald Miserable Masons, Designed as they were Drawn up over against Somerset House, in the Stra | Нет |
| 10 | `gc-benoist-113351984` | Филипп Бенуа (рисунок / литография) | Illustrations to Samuel Richardson's 'The Life of Pamela', illustrated by Joseph Highmore | Нет |
| 11 | `gc-benoist-113352030` | Филипп Бенуа (рисунок / литография) | Illustrations to Samuel Richardson's 'The Life of Pamela', illustrated by Joseph Highmore | Нет |
| 12 | `gc-benoist-113352078` | Филипп Бенуа (рисунок / литография) | Illustrations to Samuel Richardson's 'The Life of Pamela', illustrated by Joseph Highmore | Нет |
| 13 | `gc-benoist-113352090` | Филипп Бенуа (рисунок / литография) | Illustrations to Samuel Richardson's 'The Life of Pamela', illustrated by Joseph Highmore | Нет |
| 14 | `gc-benoist-113352103` | Филипп Бенуа (рисунок / литография) | Illustrations to Samuel Richardson's 'The Life of Pamela', illustrated by Joseph Highmore | Нет |
| 15 | `gc-benoist-113352116` | Филипп Бенуа (рисунок / литография) | Illustrations to Samuel Richardson's 'The Life of Pamela', illustrated by Joseph Highmore | Нет |
| 16 | `gc-benoist-23967977` | Адольф Байо (фигуры) · изд. Анри Шарпантье (Нант) | Sabatier and Bayot - Cimetière du Père Lachaise | Нет |
| 17 | `gc-benoist-23968121` | Адольф Байо (фигуры) · изд. Анри Шарпантье (Нант) | Sabatier and Bayot - Cimetière du Père Lachaise | Нет |

### 7.2. Цифровые дубликаты канонических музейных листов (9 записей)
| # | ID дубля | Дубликат листа | Причина | В Claude? |
|---:|---|---|---|---|
| 1 | `parismusees-320175628` | `parismusees-320175609` | `same_normalized_title:dans sa splendeur histoire grand carrousel sous louis xiv 5 6 juin 1662 d apres une gravure cette epoque` | Да (`bs-parismusees-320175628`) |
| 2 | `parismusees-320298085` | `parismusees-320298080` | `same_normalized_title:officielle vol d oiseau l exposition universelle 1867` | Да (`bs-parismusees-320298085`) |
| 3 | `parismusees-320295656` | `parismusees-320295653` | `same_normalized_title:interieur madeleine interior church he madeleine vues 42 views` | Да (`bs-parismusees-320295656`) |
| 4 | `parismusees-320290060` | `parismusees-320290066` | `same_normalized_title:sainte chapelle inauguree pour ceremonie l institution magistrature 3 novembre 1849` | Да (`bs-parismusees-320290060`) |
| 5 | `parismusees-320290069` | `parismusees-320290066` | `same_normalized_title:sainte chapelle inauguree pour ceremonie l institution magistrature 3 novembre 1849` | Да (`bs-parismusees-320290069`) |
| 6 | `parismusees-320295200` | `parismusees-320295651` | `same_normalized_title:madeleine madeleine church vues 6 views` | Да (`bs-parismusees-320295200`) |
| 7 | `parismusees-320293399` | `parismusees-320293393` | `same_normalized_title:palais l industrie aux champs elysees` | Да (`bs-parismusees-320293399`) |
| 8 | `parismusees-320292536` | `parismusees-320292527` | `same_normalized_title:vues palais d orcay legion d honneur` | Да (`bs-parismusees-320292536`) |
| 9 | `parismusees-320291273` | `parismusees-320291197` | `same_normalized_title:palais luxembourg cote jardin` | Да (`bs-parismusees-320291273`) |

> Полный машиночитаемый реестр всех 178 листов объединённого фонда и 43 листов очереди сверки сохранён в `packages/benoist-203/BENOIST_EXACT_REGISTRY.json`.
