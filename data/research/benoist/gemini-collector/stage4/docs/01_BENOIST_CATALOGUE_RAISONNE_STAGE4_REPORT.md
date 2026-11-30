# BENOIST CATALOGUE RAISONNÉ — Этап 4 (Консолидированный научный отчёт · Evidence & Consolidation Patch)

**Проект:** *Город на бумаге* — научный каталог-резоне **Филиппа Бенуа (1813–1896)** и **Феликса Бенуа (1818–1896)**  
**Предыдущие этапы:** Этап 1 (*Grand Collector Research*, 111 записей), Этап 2 (*Deep Atlas*), Этап 3 (*Complete Albums*, включая подтверждение расчётов точек схода со стороны GPT) — сохранены полностью без изменений.  
**Принцип консолидации:** 100% первичная проверяемость каждого утверждения (живые IIIF-вырезки подписей, сшитые листы верификации Polona, трёхстороннее визуальное доказательство `Pl. 65`, восстановление реальных музеев и шифров всех 111 экземпляров из Этапа 1, очистка счётчика от ненайденных слотов, понижение недоказанных связей *réemploi* до гипотез и архивная выверка биографий и родства).

---

## 1. Архивная верификация биографий и родственных отношений (`07_biographical_authority_and_kinship_audit.json`)

- **Филипп Бенуа (`1813–1896`):**
  - Рождение: **1813**, Женева (Швейцария); родители: Луи Жорж Бенуа (*sous-lieutenant au 23e régiment d’infanterie*, Base Léonore `LH/179/78`) и Жанна Шарлотта Мартен.
  - Смерть: **1 ноября 1896 года**, Венсен (Валь-де-Марн), в возрасте 83 лет — подтверждено первичным актом гражданского состояния (**Archives municipales de Vincennes, État civil, décès 1896, acte n° 363, vue 388/410**); захоронен на кладбище Монмартр в Париже. *Исправляет устаревшую оценку BnF «1813–1905?» и антикварную дату «1813–1881».*
  - Авторитетные записи: Wikidata `Q26309223`, BnF `ark:/12148/cb14962134k`, VIAF `56881644`, ISNI `0000 0001 0904 6484`, ULAN `500009717`, RKD `6585`, GND `13267985X`, LoC `n88662257`, British Museum `64033`.
- **Феликс Бенуа (`1818–1896`):**
  - Рождение: **15 апреля 1818 года**, Сомюр (Мен и Луара) — **Archives départementales de Maine-et-Loire, État civil de Saumur, acte de naissance du 16 avril 1818, vue 79/182**.
  - Смерть: **20 сентября 1896 года**, Нант, в возрасте 78 лет — **Archives municipales de Nantes, 2e canton, décès 1896, acte n° 396 du 21 septembre 1896, vue 68/93** *(в акте о смерти ошибочно указан Анже как место рождения, тогда как прижизненный акт о рождении 1818 года доказывает Сомюр)*.
  - Авторитетные записи: Wikidata `Q277187`, BnF `ark:/12148/cb118912350`, VIAF `100910075`, ISNI `0000 0001 1816 4490`, ULAN `500104203`, RKD `456733`, GND `1186999322`, LoC `n87817098`.
- **Родственные отношения (`kinshipStatus = "unproven_no_documentary_evidence_of_kinship"`):** ни один первичный акт гражданского состояния и ни одна международная библиотечная авторитетная запись (BnF, VIAF, Wikidata, ULAN, RKD, LoC) не доказывают, что Филипп Бенуа (уроженец Женевы) и Феликс Бенуа (уроженец Сомюра) были родными братьями. В пакете Этапа 4 полностью исключены неподтверждённые формулировки «братья Бенуа» / `both_brothers_joint`; совместные листы типизируются как `philippe_and_felix_joint`.

---

## 2. *Paris dans sa splendeur* (1861–1863): 100 / 100 подписей + 100 живых IIIF-вырезок + первичное доказательство `Pl. 65`

Все **100 / 100** планш (99 изобразительных литографий + 1 раскладная карта `Pl. 71`) проверены непосредственно по оригинальным сканам Университетской библиотеки Гейдельберга (`audiganne1861bd1 / bd2 / bd3`, IIIF 2.0).

### Проверяемые IIIF-вырезки подписей (`06_signature_crops_evidence_index.json`)
- К каждой из **100 планш** приложена прямая рабочая ссылка на IIIF Image API 2.0 с проверенной ориентацией листа:
  - **21 вертикальный скан** (`seq 1, 6, 15, 21, 29, 31, 32, 33, 34, 36, 37, 39, 40, 43, 46, 47, 58, 63, 67, 95, 96`) → `/pct:0,76,100,20/1400,/0/default.jpg`.
  - **79 повёрнутых горизонтальных сканов** (верх изображения слева, подпись на правом поле, включая раскладную карту `seq 72 / Pl. 71`) → `/pct:76,0,22,96/1400,/90/default.jpg` (поворот `90°` по часовой стрелке для прямого чтения подписи).

### Сводная статистика авторства (100 листов)
- **Участие Филиппа и/или Феликса Бенуа:** **79 листов**
  - Филипп Бенуа соло (`Ph. Benoist del. & lith.`): **11**
  - Филипп Бенуа в соавторстве: **44**
  - Феликс Бенуа соло (`Félix Benoist del. & lith.`, включая карту `Pl. 71`): **2**
  - Феликс Бенуа в соавторстве: **17**
  - Совместные листы Филиппа и Феликса Бенуа (`Félix Benoist del. Ph. Benoist lith.`): **5** (`Pl. 12`, `Pl. 13`, `Pl. 53`, `Pl. 94`, `Pl. 95`)
  - Итого: **60** листов с участием Филиппа Бенуа и **24** листа с участием Феликса Бенуа (`60 + 24 − 5 = 79`).
- **Листы альбома БЕЗ участия Бенуа:** **21 лист** (`isNonBenoistPlate: true`).
- **13 исправлений вторичных атрибуций Этапа 3**, **7 перестановок переплёта Гейдельберга (`seq 40..46`)** и **4 ранних оттиска `quai Conti, 3`** (`Pl. 36, 42, 43, 46`).

### Первичное визуальное доказательство 2 камней и 3 состояний планши № 65 (`evidence/pl65_three_states_proof.jpg`)
Сравнение нижних полей трёх первичных экземпляров (*Bibliothèque du Conservatoire des Arts et Métiers*), вложенное в пакет в файле `evidence/pl65_three_states_proof.jpg`:
1. **Камень A, состояние 1 (BnF De Vinck `15575`, `ark:/12148/btv1b53018698v`, Commons `161995721`):** заголовок `PARIS DANS SA SPLENDEUR.`, слева `Nantes, lith. Charpentier, Edit. - Paris, quai Conti, 3.`, центр `65.`, справа **`Félix Benoist del. A Mathieu lith. Fig. par Bayot.`**. Самостоятельная прорисовка плиток пола, паркета и накинутого на стул пальто доказывает отдельный литографский камень Огюста Матьё.
2. **Камень B, состояние 2a (Гейдельберг `audiganne1861bd2/0164`, `seq 67`):** заголовок `PARIS DANS SA SPLENDEUR.`, слева `Nantes, lith. Charpentier, Edit.-Paris, quai des Augustins, 55.`, центр `65.`, справа **`Félix Benoist del. Bachelier lith. Fig. par Bayot.`**. Полностью перелитографированный Шарлем-Клодом Башелье камень по тому же рисунку Феликса Бенуа.
3. **Камень B, состояние 2b (Rijksmuseum `RP-P-2015-26-1660`, Commons `84959614`, CC0):** БЕЗ серийного заголовка и БЕЗ номера `65.`, слева `Nantes, lith. Charpentier, Edit.-Paris, quai des Augustins, 55.`, справа **`Félix Benoist del. Bachelier lith. Fig. par Bayot.`**, раскрашенный от руки отдельный оттиск (*tirage à part*) с того же камня Башелье (поштриховое совпадение с Гейдельбергом).

---

## 3. *Nice et Savoie* (1864): 4 листа Филиппа Бенуа, 2 карты и 105 / 105 вырезок подписей

- **Устранение расхождения 3 vs 4:** подтверждены ровно **4** совместных листа с участием Филиппа Бенуа (`g=8` `Ph. Benoist & Eug. Cicéri lith.`; `g=38, 40, 59` `Eug. Cicéri & Ph. Benoist lith.`).
- **Отдельная классификация карт (`cartographic_map_plate`):** `g=2` (*Carte de la Savoie*) и `g=67` (*Carte du département des Alpes-Maritimes*).
- **Итоговая формула:** `338` стр. Polona = **`103` изобразительные литографии** (`101` Бенуа + `2` не-Бенуа [`g=22` Ж. Давид, `g=46` И. Лалесс]) + **`2` карты** = **`105` внетекстовых листов**.
- **Проверяемые вырезки всех 105 подписей:** поскольку Polona (`uid=132154876`) не предоставляет публичный IIIF Image API (`/api/iiif/132154876/manifest.json` → HTTP 404), из прямых высокоразрешающих сканов `zas.bn.org.pl/thumbnail/{polonaCid}?uid=132154876&type=huge` вырезаны и приведены к прямой читаемой ориентации (24 боковых портретных листа повёрнуты на `90°` CW) **все 105/105 подписей**, скомпонованные в **5 компактных доказательных листов** `evidence/nice_105_signatures_sheet_01.jpg` … `05.jpg` (по 21 планше на лист) и проиндексированные в `06_signature_crops_evidence_index.json` с нормализованными координатами вырезок и прямыми ссылками Polona и Commons.

---

## 4. Строгая переквалификация *Jersey*, исключение 5 ненайденных слотов и расширение редких листов

1. **Исключение 5 ненайденных планш *Jersey* (`Pl. 21–25`) из счётчика произведений:** слоты `BEN-JER-PL-021..025` полностью удалены из `canonicalWorks[]` и перенесены в отдельный массив `unverifiedMissingBookSlots[]` (`5` записей). В `canonicalWorks[]` остались только **20** реально оцифрованных и проверенных листов *Jersey*.
2. **Аудит связей *réemploi* (понижение до гипотез):** визуальная проверка всех 6 материковых сканов *Jersey* (`Pl. 15–20`, Commons `27559168..27559230`) показала, что все 6 оцифровок обрезаны строго по рамке изображения — печатные поля, заголовки серий и подписи литографов на сканах отсутствуют. В соответствии с принципом доказательности **ни один лист не маркируется как подтверждённое повторное использование камня** (`confirmedStoneReuseEdges = 0`, `workType = stone_reuse_reemploi = 0`): все 6 переведены в обычные `lithograph_plate`, а 6 межальбомных связей получили статус гипотез (`5 × reemploi_hypothesis_unconfirmed` и `1 × reemploi_hypothesis_strong_title_evidence_awaiting_stone_overlay` для *Mont-Saint-Michel*).
3. **Новые редкие листы *La Normandie illustrée* (расширение с 3 до 9 музейных записей):** добавлены **6 верифицированных записей Musées de France / Base Joconde (POP)**:
   - `06770000955` (*Château de Boissey-le-Châtel*, Eure — F. Benoist del., Cicéri, Ph. Benoist, Gaildrau lith.)
   - `06770000874` (*Château de Tourlaville*, Manche — Musée Thomas-Henry, Cherbourg)
   - `06850111874` (*Église Notre-Dame à Saint-Lô*, Manche — Musée d’art et d’histoire de Saint-Lô)
   - `M0710000166` (*L’église de Caudebec*, Seine-Inférieure — Maison des Templiers, Caudebec-en-Caux)
   - `06570016289` (*Vue générale de Caen prise de la rue du Belvédère*, Calvados — Musée des Beaux-Arts de Caen)
   - `06570016291` (*Vue du chevet de l’église Saint-Pierre de Caen* — **оригинальный графитный рисунок**, Musée des Beaux-Arts de Caen, отделён как `original_drawing`).
4. **Новые редкие листы *La Bretagne contemporaine* (расширение с 52 до 59 / 162 открытых литографий):** добавлены 7 подтверждённых музейно-архивных листов (Musée de Bretagne, Archives départementales de Loire-Atlantique, Musée du Château de Vitré): *Brest* (`131663085`), *Kernascléden* (`133959762`), *Pluméliau — Chapelle Saint-Nicodème* (`141040346`), *Rohan — Canal de Nantes à Brest* (`31800127`), *Château des Rochers à Vitré* (`175489643`), *Château de la Prévalaye* (`175489645`), *Nantes à vol d’oiseau* (`104224092`).
5. ***Rome dans sa grandeur* (1870):** сохранено строгое отделение ранней двуязычной серии Лемерсье *L’Italie monumentale et artistique* (1845–1852, Rijksmuseum `RP-P-1944-1699 / 1700`) от альбома Шарпантье 1870 года.

---

## 5. Восстановление 111 экземпляров Этапа 1 и итоговый граф для Claude (`04_master_canonical_works_and_cross_album_graph.json`)

- **111 / 111 экземпляров Этапа 1 полностью восстановлены напрямую из Этапа 1 без повторного сбора:** `0` заглушек `"Stage 1 Institution"`, `0` пустых `inventoryNumber`, `0` пустых `digitalUrl`. Каждый экземпляр содержит реальное учреждение (68 Musée Carnavalet, 12 V&A, 2 Met, 4 LoC, 4 Rijksmuseum, 2 British Museum, 1 BnF, 4 Carnavalet via Commons, 14 открытый архив альбомов XIX в.), точный инвентарный/каталожный шифр (`allStage1Identifiers`), прямую музейную ссылку, `highResImageUrl`, `iiifManifestUrl`, лицензию и `fieldSources[]`.
- **Итоговые счётчики единого графа:**
  - **`397` верифицированных канонических произведений (`canonicalWorks[]`)**:
    - `lithograph_plate`: **384**
    - `original_drawing`: **9** (8 бретонских + 1 нормандский рисунок собора Сен-Пьер в Кане)
    - `cartographic_map_plate`: **3** (`Paris Pl. 71`, `Nice g=2`, `Nice g=67`)
    - `reissue_or_edition_variant`: **1** (`Paris Pl. 65` камень О. Матьё `quai Conti, 3`)
    - `23` не-Бенуа листа альбомов изолированы (`isNonBenoistPlate = true`) → **`374` канонических произведения Филиппа и/или Феликса Бенуа**.
  - **`5` ненайденных слотов *Jersey*** вынесены строго в `unverifiedMissingBookSlots[]`.
  - **`294` книжных вхождения (`bookAppearances[]`)** по **7** альбомам/сериям.
  - **`119` музейных экземпляров (`museumSpecimens[]`)** (`111` из Этапа 1 + `8` добавлений Этапа 4), `20` из них дедуплицированы и привязаны к каноническим листам альбомов.
  - **`37` типизированных связей (`crossAlbumLinks[]`)**: `28` `museum_specimen_of`, `5` `reemploi_hypothesis_unconfirmed`, `1` `reemploi_hypothesis_strong_title_evidence_awaiting_stone_overlay`, `1` `replacement_stone_variant`, `1` `preparatory_drawing_for`, `1` `shared_monument_different_series`.
_[строка с ценами/оценками аукционов перенесена в приватный контур, см. PRIVATE_MANIFEST.json]_
