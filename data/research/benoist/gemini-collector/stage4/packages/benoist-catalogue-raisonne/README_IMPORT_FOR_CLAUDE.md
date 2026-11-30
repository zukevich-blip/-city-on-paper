# BENOIST CATALOGUE RAISONNÉ (Этап 4 · Evidence & Consolidation Patch) — Руководство по импорту для Claude

Этот консолидированный пакет готов для прямого импорта в музейную базу Claude и личный кабинет коллекционера **без дублирования произведений, без неподтверждённых слотов в счётчике и со 100% первичными доказательствами**.

## Состав файлов пакета (`packages/benoist-catalogue-raisonne/` + `evidence/`)

1. **`01_paris_dans_sa_splendeur_100_stones_verified.json`**
   - Все **100 / 100** планш *Paris dans sa splendeur* (1861–1863) с дословными подписями на камнях Гейдельберга и прямыми IIIF-ссылками вырезок подписей (`iiifSignatureCropUrl`).
   - Разделены: **79** листов Филиппа и/или Феликса Бенуа (в т.ч. **5** совместных `philippe_and_felix_joint`: `Pl. 12, 13, 53, 94, 95`), **21** не-Бенуа лист (`isNonBenoistPlate: true`), **1** карта (`Pl. 71`, `cartographic_map_plate`), **13** исправлений Этапа 3, **7** перестановок Гейдельберга (`seq 40..46`) и первичное досье **2 камней / 3 состояний `Pl. 65`** (BnF De Vinck `15575` О. Матьё vs. Гейдельберг `audiganne1861bd2/0164` Башелье vs. Rijksmuseum `RP-P-2015-26-1660` Башелье без номера, раскрашенный *tirage à part*).
2. **`02_nice_et_savoie_authorship_and_maps_reconciled.json`**
   - Документально подтверждены **4** совместных листа Филиппа Бенуа (`g=8, 38, 40, 59`); **2** карты (`g=2`, `g=67`) выделены как `cartographic_map_plate` (`103` изобразительные литографии + `2` карты = `105` внетекстовых листов).
3. **`03_jersey_bretagne_normandie_rome_restoration.json`**
   - *Jersey*: **20** оцифрованных листов (все 6 материковых *réemploi* переведены в честный статус гипотезы до получения сканов с печатными полями); **5** ненайденных слотов (`Pl. 21–25`) исключены из `canonicalWorks[]`.
   - *La Bretagne contemporaine*: расширен до **59 / 162** открытых верифицированных литографий (+ 1 парный рисунок *La Roche aux Fées* + 7 отделённых бретонских рисунков).
   - *La Normandie illustrée*: полная колляция 5 департаментов (125 листов Бенуа) + **9** верифицированных музейно-библиотечных записей (добавлены 6 записей Base Joconde / POP: Boissey-le-Châtel, Tourlaville, Saint-Lô, Caudebec, Caen Belvédère + отделённый оригинальный рисунок Сен-Пьер в Кане `06570016291`).
   - *Rome dans sa grandeur*: отделена ранняя серия Лемерсье *L’Italie monumentale et artistique* (1845–1852, Rijksmuseum).
4. **`04_master_canonical_works_and_cross_album_graph.json`**
   - **`canonicalWorks[]`**: **397** верифицированных произведений (`384` `lithograph_plate`, `9` `original_drawing`, `3` `cartographic_map_plate`, `1` `reissue_or_edition_variant`; `23` не-Бенуа изолированы → **374** произведения Филиппа и/или Феликса Бенуа).
   - **`unverifiedMissingBookSlots[]`**: **5** ненайденных планш *Jersey* (`Pl. 21–25`), строго исключённых из счётчика произведений.
   - **`albums[]` + `bookAppearances[]`**: **294** книжных вхождения по **7** альбомам/сериям.
   - **`museumSpecimens[]`**: **119** музейных экземпляров (`111` из Этапа 1 с **полностью восстановленными реальными музеями, шифрами и прямыми URL — 0 заглушек, 0 null** + `8` добавлений Этапа 4).
   - **`crossAlbumLinks[]`**: **37** типизированных связей (`0` неподтверждённых `stone_reuse_reemploi`, `6` честных `reemploi_hypothesis_*`, `28` `museum_specimen_of`, `1` `replacement_stone_variant`, `1` `preparatory_drawing_for`, `1` `shared_monument_different_series`).
5. **`05_separate_research_packages_index.json`**
   - Индекс отдельно хранимых пакетов аукционов (Этап 3 `07`) и геометрии точек схода (Этап 3 `08`).
6. **`06_signature_crops_evidence_index.json`** + **`evidence/` (6 JPEG-файлов)**
   - **100** прямых живых IIIF-вырезок подписей *Paris dans sa splendeur* + **105** вырезок подписей *Nice et Savoie* в 5 компактных листах `evidence/nice_105_signatures_sheet_01..05.jpg` (с координатами кропов и ссылками Polona/Commons) + `evidence/pl65_three_states_proof.jpg`.
7. **`07_biographical_authority_and_kinship_audit.json`**
   - Проверенные даты и первичные акты гражданского состояния: **Филипп Бенуа (1813 Женева – 1 ноября 1896 Венсен, акт № 363)** и **Феликс Бенуа (15 апреля 1818 Сомюр – 20 сентября 1896 Нант, акт № 396)**, полные идентификаторы Wikidata / BnF / VIAF / ISNI / ULAN / RKD / GND / LoC и официальный статус родства `unproven_no_documentary_evidence_of_kinship`.

## Контракт рендеринга для Claude (Zero-Duplication & Evidence-First)

- **Общий фонд музея:** рендерить строго из `canonicalWorks[]` (**397**, или **374** при фильтре `isNonBenoistPlate !== true`). Никогда не суммировать `unverifiedMissingBookSlots[]` в число произведений.
- **Просмотр полной книги:** брать `bookAppearances[]` по `albumId`, сортировать по `(volume, sequenceInBook)` и подтягивать карточку из `canonicalWorks[canonicalWorkId]`; для отсутствующих слотов *Jersey* показывать плашку из `unverifiedMissingBookSlots[]`.
- **Музейные экземпляры:** отображать `museumSpecimens[]` внутри вкладки «Экземпляры и состояния» родительского `canonicalWorkId`, используя восстановленные `institution`, `inventoryNumber`, `digitalUrl` и `iiifManifestUrl`.
- **Биографические карточки:** использовать даты **Филипп Бенуа (1813–1896)** и **Феликс Бенуа (1818–1896)** без недоказанного ярлыка «братья».
