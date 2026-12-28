# География PixelWorld

Шаблон «Планета Земля» использует прямоугольную карту мира с равными шагами по широте и долготе. В ней 1440 × 720 ячеек по 15 угловых минут. Север расположен сверху. На другой сетке игра выбирает класс рельефа ближайшей исходной ячейки. На крупных картах фактическое разрешение исходных данных не увеличивается. Рекомендуемые размеры 1440 × 720 и 2880 × 1440.

## Источники и изменения

- GEBCO Compilation Group (2025), GEBCO 2025 Grid, [DOI 10.5285/37c52e96-24ea-67ce-e063-7086abc05f29](https://doi.org/10.5285/37c52e96-24ea-67ce-e063-7086abc05f29). Взята [версия GMT с шагом 15 угловых минут](https://www.generic-mapping-tools.org/remote-datasets/earth-gebco.html) из [GEBCO 2025](https://www.gebco.net/data-products-gridded-bathymetry-data/gebco2025-grid). В PixelWorld измерения сведены к 7 диапазонам глубин и 8 диапазонам высот. Они не являются точными отметками. [Условия использования GEBCO](https://www.gebco.net/data-products/gridded-bathymetry/terms-of-use).
- Made with Natural Earth. Контуры суши и озёр взяты в [масштабе 1:50 000 000](https://www.naturalearthdata.com/downloads/50m-physical-vectors/), главные русла рек в [масштабе 1:110 000 000](https://www.naturalearthdata.com/downloads/110m-physical-vectors/). Границы оцифрованы по центрам ячеек. Озёра и реки объединены в один класс пресной воды. [Условия использования Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/).

Карта и изменения созданы для игры. Они не предназначены для навигации, научных измерений и определения границ. Источники не проверяли и не одобряли игру. Мелкие острова и протоки могут исчезать, полярные области растянуты. Снег, почвы, леса, погода, животные, люди, страны и их развитие моделируются самой игрой. Ширина реки в одну ячейку условна. Даты эпох отражают игровой прогресс.

## Повторная подготовка

Для запуска или сборки игры достаточно файла `src/sim/world/earth-data.ts` из репозитория. Он содержит только числовые классы рельефа, упакованные сериями по 1–16 одинаковых ячеек, и не требует соединения с интернетом.

Для повторной генерации нужны Python 3.11, numpy, h5py и pyshp. Скачайте в один каталог следующие исходники и выполните `python scripts/earth.py ПУТЬ_К_КАТАЛОГУ`.

| Файл | SHA-256 входных данных |
| --- | --- |
| [earth_gebco_15m_p.grd](https://oceania.generic-mapping-tools.org/server/earth/earth_gebco/earth_gebco_15m_p.grd) | `074073385917A3B378A1A39660A07969BC702C2D1047221F03C07F80FDEF5740` |
| [ne_50m_land.zip](https://naturalearth.s3.amazonaws.com/50m_physical/ne_50m_land.zip) | `0B8E670CF80DCE9CBEBE2A193BC44BA5602758C22E1FA603980553646D7FF162` |
| [ne_50m_lakes.zip](https://naturalearth.s3.amazonaws.com/50m_physical/ne_50m_lakes.zip) | `F28D42C286D96B57A17AAC2CBEB432F8C65532C20063495711FBC64E24666DF3` |
| [ne_110m_rivers_lake_centerlines.zip](https://naturalearth.s3.amazonaws.com/110m_physical/ne_110m_rivers_lake_centerlines.zip) | `1A010128C0801DE738307EDA7FD0AD3533A5985BC7E223C6640BDD749495F655` |

Поставщики могут обновить файлы по этим адресам. При обновлении проверьте заголовок, происхождение, сетку и контрольные суммы, обновите ссылки выше и прогоните тесты географии.
