# Рендерная база: линейный HDR и контактное затемнение

## Цепочка

`Engine.render` обновляет сцену и вызывает `WorldRenderPipeline.render(dt)`:

1. `RenderPass` — линейная beauty мира в half-float target, с MSAA.
2. `ContactAOPass` — normals/depth, GTAO, пространственный Poisson denoise и
   умеренное смешивание с beauty. Радиус 0.48 м, thickness 0.18 м, intensity 0.55.
3. `OutputPass` — один ACES Filmic + sRGB, exposure 1.15 (прежняя экспозиция).
4. Оружие — прежний отдельный проход с чистой глубиной, камерой FOV 54°/слоем 2.
   Он не попадает в AO. HUD остаётся в DOM.

У неба удалено ручное запекание приближённого ACES/sRGB: шейдер выдаёт линейный
цвет и использует стандартные `tonemapping_fragment`/`colorspace_fragment`.
При выводе в HDR target преобразования выполняет OutputPass; при прямом выводе
low/title — стандартные chunks. Это также меняет вид неба по сравнению со старой
самодельной кривой; попытки компенсировать это двойной гаммой недопустимы.

## Профили и стоимость

| Профиль | Размер AO относительно beauty | GTAO samples | MSAA beauty |
| --- | --- | --- | --- |
| low | отключён, без composer/дополнительных targets | — | прежний default framebuffer |
| medium | 0.5 по каждой оси | 8 | до 2 |
| high | 0.75 | 12 | до 4 |
| ultra | 1 | 16 | до 4 |

Размер beauty учитывает существующий DPR профиля. MSAA ограничен `maxSamples`
устройства. При отсутствии `EXT_color_buffer_float` используется прямой вывод
(`status='unsupported'`), не чёрный экран. `status` и размеры доступны через
`window.__archon.engine.worldPipeline` для QA; это не новое пользовательское меню.

GTAO добавляет **ещё один проход геометрии** и несколько fullscreen-проходов.
Его разрешение не уменьшает число draw calls normals. В этом проходе не обновляется
повторно shadow atlas. Из normals исключены небо, облака, прозрачные/не пишущие
глубину материалы, стёкла, накладки износа, частицы, линии, спрайты. Для меша можно
задать `userData.contactAO=false`. Видимость не меняется в основном кадре.

Смена качества освобождает composer targets, AO targets/noise и материалы,
включая два материала, которые не освобождает upstream GTAOPass r187.
Повторная установка того же профиля не пересоздаёт ресурсы. `dispose()` допускает
повторный вызов. Размеры AO не опускаются ниже 1×1 при свёрнутом окне.

## Тени

Раньше центр карты перемещался по мировой сетке 2×2 м. `shadowAnchor` проецирует
точку под камерой в базис света и привязывает XY к шагу `140 / mapSize` метра.
Смещение проекции относительно идеального центра не больше половины текселя.
Направление солнца при ходьбе сохраняется. Прежние 140×140 м охвата и разрешения
карт не увеличены. Это стабилизация одного shadow map, не каскадные тени и не
устранение aliasing/отрыва теней на всех расстояниях.

## Проверки

```sh
npm run test:render
npm run shot:hub -- preview/render-foundation-final plaza,clinic-inside,clinic-court,generator-detail,workbench-detail,night-market
SHOT_COMPARE_AO=1 SHOT_LIFECYCLE=1 npm run shot:hub -- preview/render-foundation-ab clinic-inside,workbench-detail
SHOT_QUALITY=low npm run shot:hub -- preview/render-foundation-low generator-detail,night-market
SHOT_QUALITY=high npm run shot:hub -- preview/render-foundation-high generator-detail
SHOT_QUALITY=ultra npm run shot:hub -- preview/render-foundation-ultra generator-detail
```

`SHOT_AO=0` отключает только AO-pass, оставляя HDR/OutputPass и качество света.
`SHOT_COMPARE_AO=1` снимает дополнительный `*-noao.png` в той же сцене, без нового
шага AI/камеры/анимации/освещения. В отчёт входят диагностика разницы прямоугольных
областей (не сегментация предметов), статус pipeline, разрешение/samples AO,
суммарные calls/triangles всех проходов кадра и счётчики geometries/textures.
`SHOT_LIFECYCLE=1` после кадров выполняет два цикла medium → low → high/resize
→ medium и проверяет возврат счётчиков textures/geometries к исходным.
Эти счётчики не измеряют байты VRAM, время GPU или FPS.

`test:render` проверяет профили/цепочку, resize/DPR, ограничение samples, отсутствие
буферов low/fallback, освобождение, фильтр normals и восстановление видимости,
изоляцию view-model, привязку теней и сохранение направления света при ходьбе.

## Чего здесь нет

GTAO не знает скрытых за экраном поверхностей, может терять контакт у границ и
давать halo. Denoise пространственный, не temporal accumulation/TAA. Смешивание
затемняет beauty целиком, не только непрямой diffuse: это не физически точная
окклюзия освещения. Прозрачные материалы не создают AO, но могут показывать его
за собой. Нет baked AO, GI, локальных reflection probes, теней от каждой лампы,
автоэкспозиции, bloom, DOF или cinematic LUT. Не добавлять эффекты вместо
исправления ассетов и световой композиции.
