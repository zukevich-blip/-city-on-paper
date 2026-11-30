# README_IMPORT_FOR_CLAUDE.md — Пакет Этапа 3 (BENOIST COMPLETE ALBUMS)

Этот пакет предназначен для прямого автоматического импорта в основной музей **Claude** и **Кабинет коллекционера** без изменения структуры Этапов 1 и 2.

## Состав файлов в `packages/benoist-complete-albums/`

| Файл | Назначение | Объём записей |
| :--- | :--- | :--- |
| `01_nice_et_savoie_338_pages_index.json` | Полный постраничный индекс 338 страниц Commons + сверка с 495 сканами Polona + 105 подтверждённых планш (разрешение 90 vs. 103 vs. 105, авторство всех 105 планш по камню, 2 не-Бенуа планши отмечены) | 338 страниц · 105 планш |
| `02_jersey_complete_album_reconstruction.json` | Восстановление *Album de l'Île de Jersey* (1870): 20 оцифрованных планш + 5 честных слотов пробелов № 21–25 + отметки *réemploi* камней | 25 слотов планш |
| `03_paris_dans_sa_splendeur_reconstruction.json` | Полное восстановление *Paris dans sa splendeur* (1861–1863): все **100/100 планш** (№ 1–60, `60 bis`, 61–99) со ссылками на открытый IIIF Университетской библиотеки Гейдельберга (`audiganne1861bd1/2/3`, 913 канвасов) | 100 планш · 3 IIIF-манифеста |
| `04_rome_dans_sa_grandeur_reconstruction.json` | Библиографическая и рыночная реконструкция *Rome dans sa grandeur* (1870): структура 3 томов, формат `484 × 335 мм`, 2 открытых листа Commons, ссылки на библиотеки и 6 прямых лотов | 3 тома · 2 открытых листа |
| `05_bretagne_contemporaine_reconstruction.json` | Реконструкция *La Bretagne contemporaine* (1865): точная 5-департаментная коллация (163 литографии + 1 карта = 164 / 165), 45 проверенных файлов Commons (42 уник.), 2 отсеянных современных фото `Fab5669` | 45 проверенных · 2 отклонены |
| `06_dimension_corrections_montage_audit.json` | Патч исправления размеров листов Этапа 1: разделение `imageSizeMm`, `sheetOrWorkSizeMm`, `mountSizeMm` (49 критических ошибок `Montage` + 19 переименований `Oeuvre`) | 68 исправлений из 111 записей |
| `07_verified_auction_lots_direct_urls.json` | Реестр рынка только с прямыми HTTP-200 ссылками на конкретные лоты (10 продаж, 8 оценок, 1 предложение) + лог замены 12 ссылок Этапа 2 на главные страницы | 19 прямых лотов |
| `08_geometry_dossiers_reproducible_math.json` | 8 геометрических досье с исходными контрольными точками (`controlPointsNormalized`), линиями схода (`vanishingLinesNormalized`), аналитическими VP, методом расчёта и погрешностями (`epistemicStatus: "hypothesis"`) + 5 планов Парижа 1836–1868 | 8 досье · 5 карт |

## Правила безопасного слияния для Claude / Codex

1. **Не перезаписывайте архивы Этапов 1 и 2.** Применяйте `06_dimension_corrections_montage_audit.json` как слой нормализации по ключу `recordId`:
   - если `afterStage3Corrected.mountSizeMm` не `null`, отображайте его отдельно как «Монтировка / паспарту музея», а не «Размер листа»;
   - используйте `afterStage3Corrected.sheetOrWorkSizeMm` как «Размер оттиска / листа (`Oeuvre`)»;
   - не выдумывайте `imageSizeMm`, если он `null`.
2. **Фильтр не-Бенуа листов в *Nice et Savoie*:** при импорте `platesCatalog105` проверяйте `benoistRole`. Два листа (`P1 tabl. 22` — *Jules David*, `P2 tabl. 18` — *Hippolyte Lalaisse*) относятся к составу альбома *Nice et Savoie*, но не имеют личного авторства Феликса или Филиппа Бенуа.
3. **Фильтр в *La Bretagne contemporaine*:** не импортируйте массив `rejectedNonPlates` (2 современные фотографии *Vitré* участника `Fab5669`).
4. **Рыночные записи:** строго разделяйте UI-колонки по полю `priceType` (`realized_auction_sale` ≠ `auction_estimate_only` ≠ `retail_asking_price`) и используйте `directLotUrl`.
5. **Геометрические досье:** всегда отображайте плашку/подпись «Гипотеза (расчётная оценка)» для всего блока `reproduciblePerspectiveModel` и `unconfirmedHypotheses` (`isEstablishedFact === false`).
