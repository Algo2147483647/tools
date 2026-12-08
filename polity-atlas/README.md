# Polity Atlas

React / TypeScript 历史政权与点事件地球。白色背景、白色大陆、黑色海岸线、浅灰海洋；按日期显示政权管控区域，以独立时间窗浏览事件。历史实体位于 `public/data/`，疆域引用文档位于 `public/geometries/`，应用源码不包含政权或二战实例专用分支。

事件格式见 [docs/events.md](docs/events.md)。主图从 public/events/index.json 读取事件，仅显示有 space 的记录。

## 运行

需要 Node.js 22.12+（推荐 24 LTS）及 npm。

```sh
npm ci
npm run dev
```

Windows: double-click `start.cmd`, or run `./start.ps1`. macOS: run `bash start.command`; to enable Finder double-click, first run `chmod +x start.command`. Both launchers require Node.js 22.12+ and npm, install missing dependencies with `npm ci`, and open `http://127.0.0.1:5173/`. Keep the terminal open; Ctrl+C stops the server. A busy port produces an error instead of silently changing ports. To use another port: Windows `./start.ps1 -Port 5190`; macOS `bash start.command 5190`. Windows may also use an existing compatible Codex Node runtime. Neither launcher installs Node.js or changes system settings.

```sh
npm test
npm run build
npm run preview
```

部署时将 `dist/` 整体放在静态 HTTP 服务下，支持子目录部署。不能通过双击 `file://…/index.html` 使用：JSON 和模块需要 HTTP。不需要后端、地图 API key、CDN 或在线地图服务；安装依赖后，运行时资源全部来自本站。

## 交互

- 拖动地球旋转，滚轮缩放；右下角定位图标让当前选中政权回到画面中心。
- 时间轴独立固定为 1500 年至本机今天，默认显示今天，不从政权或事件数据计算范围、初始日期。滑杆每格一年，切换年份保留月日，闰日自动调整为有效日期；输入 Year / Month / Day 后点击 Apply 可定位具体日期，左右箭头前进／后退一天。不能选择 1500 年之前或今天之后的日期。
- Polities 列表及计数只包含当前日期处于存在区间内、且有有效疆域记录的政权；起点包含、终点不包含，缺记录期间不展示。列表不受眼睛开关影响，隐藏后仍可重新开启。事件关联使用的无疆域条目仍保留在事件详情与筛选中。点击政权选择，眼睛图标控制显示；显示所有控制性质。
- 点击地球选择命中的已显示区域，经纬度显示在底部年份行最右侧；绘制顺序不代表政治优先级。
- 左右侧栏均可用无边框的加号／减号按钮展开和收起；左栏收起后保留当前标签页和筛选。右侧政权详情与左栏采用相同的时间命中规则，不命中时整个政权详情栏隐藏，回到有效日期后恢复。记录列表只展示区间并标记当前命中项，不修改时间，也不延用最后一个疆域。

## 增加政权：只编辑数据

1. 将符合格式的 JSON 放入 `public/data/`。一个文件可包含多个政权；同一政权的所有记录在同一文件中。
2. 在 `public/data/index.json` 的 `files` 加入文件名。文件名仅允许英文字母、数字、下划线和连字符，以 `.json` 结尾。
3. 将原始几何放入 `public/geometries/` 并使用相对路径引用；同一几何可以被多个区间复用。生产部署同时更新 `data/` 和 `geometries/`。刷新页面即可，无须修改 TS/React 文件。

可运行 `npm test` 校验清单中的数据。运行时也会做相同格式验证，包括跨文件重复 ID、日期、区间、坐标范围及闭合环。

示例结构（几何路径相对于本 JSON 文件）：

```json
{
  "schemaVersion": 1,
  "polities": [
    {
      "id": "example-polity",
      "name": "Example polity",
      "color": "#91724b",
      "existence": {
        "start": { "year": 1000 },
        "end": { "year": 1100 },
        "status": "ended"
      },
      "territories": [
        {
          "id": "extent-1",
          "period": {
            "start": { "year": 1000 },
            "end": { "year": 1020 }
          },
          "controlType": "direct",
          "geometry": "../geometries/example-a3k9m2.json"
        }
      ]
    }
  ]
}
```

`stages`、`events`、`sourceIds`、`sources`、`kind`、`organization` 不在政权属性中，territory 也没有 `name`。点事件使用单独的事件文件，与政权以 ID 关联。授权署名及实例说明单独放在文档、清单的展示说明和 `THIRD_PARTY_NOTICES.md`，不混入实体属性。

## 日期与存在状态

- 日期为 `{year, month?, day?}`，保留年／月／日精度。年份采用天文学编号：`0` 表示公元前 1 年，`-1` 表示公元前 2 年。数据支持 BCE；当前时间轴仅开放 1500 年至今天。
- 使用前推格里高利历及整数日序，不依赖 JavaScript Date、本机时区或夏令时。
- 所有区间均为 `[start, end)`：开始包含、结束不包含。只有年份的边界按该年 1 月 1 日计算，只有年月的边界按当月 1 日计算；这是显示区间约定，不宣称史实精确到该日。
- `existence.status` 为 `ongoing`、`ended`、`unknown`。ongoing 要求 `end: null`；ended 要求明确结束日期；unknown 表示终止状态不确定。
- 时间轴独立于政权和事件，固定为 1500 年至本机今天，初始选择今天。滑杆按年调整，日期输入和箭头可精确到天；开放结束的记录不改变时间轴范围。
- `period.end: null` 表示数据作者明确给出开放区间，显示器会持续采用该记录。不要用它表示“不知道最后边界还能延续多久”：应填写已知覆盖的结束边界，让其后留空。
- 疆域缺记录只代表缺数据，不代表该政权没有领土。当前模型不单独表达“经确认的零领土时期”，空坐标不允许冒充这一情况。
- 同一时间允许多条 territory 记录，表示多个区域或不同管控性质；不会强行合并、插值或平滑边界。重叠采用半透明叠加，点击时优先保持当前命中的选中政权。

## Control types

| 值 | 展示含义 |
| --- | --- |
| `direct` | 实际直接控制 |
| `indirect` | 经由附属或地方政权间接控制 |
| `military` | 军事占领，单独区分于常态治理 |
| `contested` | 实际控制相争或重叠 |
| `claimed` | 主张范围，不等于实际控制；虚线描边 |
| `unknown` | 原始资料未说明性质；界面不显示该标签 |

这些值是编辑数据时选择的语义，不会由地图面积或政权名称推断。特别是争议领土，不应把 claimed 当成 direct。界面不显示任何控制类型标签或控制类型勾选项；这些字段仅保留在数据中。

## 中华民国实例的范围

`public/data/republic-of-china.json` 使用 Cliopatria 的 27 条年度区间连续覆盖 1912—1949 年，替代原来的三个单日切片。源库的中华民国、1916 年中华帝国及 1917—1929 年 Kuomintang 标签仅用于提取几何，应用中统一属于中华民国实例。年度概略轮廓不等同于逐日中央政府实控边界，控制性质不明部分保持 unknown。

原有八条岛屿记录保留。全部资料来源、日期语义、数字化过程、地域边界局限和可复现方法见 [docs/republic-of-china.md](docs/republic-of-china.md)。原始地图和临时检查图不进入应用资源，生成器只离线更新 JSON，不增加政权专用前端逻辑。

## 中国共产党实例的范围

`public/data/communist-party-of-china.json` 将中国共产党领导的区域政权及中华人民共和国记录作为一个连续展示实例。这个分组是本项目的数据编排，不等同于把党组织、所有历史政府及国家法律身份视为同一个概念。

- 存在开始采用 1927 年，表示井冈山等早期根据地政权形成的年份，不把 1921 年建党视为已有疆域。依据见[中国共产党新闻网：创建井冈山革命根据地](https://cpc.people.com.cn/GB/33837/2534140.html)。这是年度精度，不伪造日级边界。
- 疆域来源为 [Cliopatria / Seshat Global History Databank](https://github.com/Seshat-Global-History-Databank/cliopatria)，选取 Wikidata `Q17427` 及 `Q148` 对应的 16 条记录，另有香港、澳门两条独立疆域记录。
- 覆盖 1928—2024 年：1928—1949 年为中共相关记录，1950—2024 年为中华人民共和国记录。原始年区间是闭区间，因此将原来的 ToYear 转为下一年起始的排他结束边界。1938—1939 年记录已移除源数据中的新疆独立多边形，其余几何坐标保留，不扩张或重画。
- 1949 年原始数据仍归在中共记录，1950 年才切换到中华人民共和国记录；这里不据此推断中华人民共和国成立日期，也没有自行插入 1949 年 10 月 1 日的疆域。
- 1927 年无疆域记录，不向前回填。大陆完整几何从 1999-12-20 起使用 `public/geometries/china-mainland-oj2vsr.json`；此前保留历史边界，港澳仍为独立疆域区块。原始存档已移至项目外暂存目录，见 [mainland-data.md](docs/mainland-data.md)。
- 原始数据没有逐条说明实际控制／主张／争夺，因此这些记录为 `unknown`，不能作为精确实控范围使用。1938—1939 年记录原有两个独立多边形，现删除新疆部分（188 个坐标点），保留陕北附近部分（40 个坐标点）；这项删除不代表其他时期的疆域遗漏已补齐。
- 资料是低分辨率研究重建，不能作为完整、逐日、测绘级或无争议的历史疆界。需要更精细资料时直接替换 JSON 里的相应区间和几何即可。

## 渲染与代码结构

| 文件 | 职责 |
| --- | --- |
| `src/domain.ts` | 数据格式校验、历史日期运算、时间筛选与多文件合并 |
| `src/geo.ts` | 球面坐标转换、环方向转换、包含关系 |
| `src/VectorMap.tsx` | 按当前相机视角和屏幕像素直接绘制矢量海陆及疆域，避免放大固定贴图 |
| `src/Globe.tsx` | Three.js 球体、相机、鼠标交互与资源释放 |
| `src/App.tsx` | 清单加载、政权列表、时间轴、筛选、JSON 导入 |
| `public/data/` | 独立政权数据及加载清单 |
| `public/basemap/` | 同源的中等层、精细层与原始层陆地／海岸线，不显示现代国家分界 |
| `src/map-lod.json` | 三档分层的简化容差与屏幕切换阈值 |
| `scripts/build-basemap.mjs` | 离线生成精细层，再按 1/4 顶点预算生成中等层 |
| `public/basemap/lod-stats.json` | 生成后的实际点数、保留比例和误差统计 |

GeoJSON 采用 WGS84 `[经度, 纬度]`，支持 Polygon、MultiPolygon、洞、岛屿、跨日期变更线和极区。D3 使用与 Three.js 相同的相机位置、视场角和透视关系，将矢量直接投影到当前画面的 2D Canvas。画布按每个 CSS 像素 2—3 个物理像素采样，不再把整个地球压成固定分辨率贴图。点选用球面包含判定。小面积外环会转换为 D3 所需方向，不改写保存数据。单个外环表示小于半个地球的区域；更大区域应拆分为 MultiPolygon。

The coastline uses six levels: `10km`, `5km`, `2km`, `1km`, `0.5km`, and `original`. Each simplified level is generated directly from the original Natural Earth 1:10m land and coastline, using spherical Douglas-Peucker simplification with shared topology. Natural Earth's 10m denotes a 1:10,000,000 map scale, not ten-metre spatial accuracy. Source territory coordinates are preserved in separate GeoJSON files; runtime simplification does not rewrite them.

| Level | Land coordinates | Coastline coordinates | Total |
| --- | ---: | ---: | ---: |
| original | 446,175 | 410,957 | 857,132 |
| 0.5km | 220,603 | 206,833 | 427,436 |
| 1km | 146,327 | 137,714 | 284,041 |
| 2km | 88,315 | 84,486 | 172,801 |
| 5km | 39,906 | 39,045 | 78,951 |
| 10km | 19,618 | 18,873 | 38,491 |

Counts include closing and shared coordinates. Small island outlines can disappear during simplification. The nominal tolerance is a screen-error estimate, not a guaranteed Hausdorff bound after geometry removal. Coastline segments are aligned with retained land without outlining internal land seams.

Selection uses estimated CSS-pixel error at the nearest surface point. Error above 2 pixels promotes detail; error at or below 1.5 pixels permits the next coarser level. Between thresholds the current level is retained. Dragging does not reduce resolution. The 10km base loads first; other levels load on demand and remain cached. While loading, the closest available coarser level is displayed.

Inspect `canvas.vector-map` in Elements: `data-map-lod` reports the displayed level, `data-map-lod-target` the requested level, and `data-map-tolerance-meters` its nominal tolerance. `data-draw-ms` and `data-draw-profile` report CPU rendering time, not network loading or GPU presentation.

Run `npm run build:basemap` to regenerate all derived levels and statistics. Optional arguments `-- 10km`, `-- 5km`, `-- 2km`, `-- 1km`, or `-- 0.5km` regenerate an individual level and update its statistics. Mapshaper runs offline, not during browser interaction. Spatial tiling is not implemented.

## 验证

单元测试覆盖端点交接、空档、BCE/CE 与闰年、隐藏和控制筛选、多文件 ID 冲突、数据格式、洞、跨日期变更线、极区、坐标往返、重叠点选及实例覆盖边界。浏览器检查使用本地 Chrome，验证拖动、缩放、年份切换、JSON 导入和窄屏布局。

Deutsches Reich（1933–1945）的疆域按原始历史地图独立重绘，包含扩张、占领、战役与 1943–1945 年半月战线；不使用旧政权轮廓、Cliopatria 或 CShapes。来源、时间精度及尚未覆盖的战区见 [docs/deutsches-reich.md](docs/deutsches-reich.md)。

Hong Kong and Macao are separate territory records within the same polity, starting on 1997-07-01 and 1999-12-20 respectively. Their footprints are removed from the other records to prevent overlap. See [SAR data sources](docs/sar-data.md).

## American polities

Israel now uses an independent reconstruction: 31 regional time intervals and 28
new geometries, plus 133 English events and 166 relationships. Historical fronts
were traced from newly obtained maps; previous Israeli geometry is not an input.
This is a partial, source-bounded reconstruction, not continuous daily coverage.
See [Israel reconstruction, sources and gaps](docs/israel.md).

美国数据已从外部临时版本整体替换为 176 条时段记录、93 份去重几何，分别记录本土、属地、军事占领及间接控制；本次只替换美国，其他政权数据及入口保持不变。部分战争仍缺连续实控边界，本版本不宣称历史全覆盖。详见[美国数据与缺口说明](docs/american-polities.md)。

## 苏维埃政权资料

`public/data/union-of-soviet-socialist-republics.json` 保留 `union-of-soviet-socialist-republics` 事件关联 ID，将苏维埃俄国与苏联作为连续展示实例，存在区间为 1917-11-07—1991-12-26。主体、境外军事占领与部分从属政权的间接控制分别记录；来源不明的早期记录保留 `unknown`。本数据以年度概略轮廓为基础，**不是全部战争的逐日实控地图**：1917 年、部分内战与战役阶段、撤军阶段和解体最后五天有明确缺口。范围、逐条依据、许可及重建命令见[苏维埃政权数据说明](docs/soviet-polity.md)。

## Territory geometry and cache

British history since the Glorious Revolution now has 194 English events and
223 relationships. An independent reconstruction adds 33 regional time intervals
and 25 geometry assets across England, Great Britain and the United Kingdom,
including overseas military administration but excluding colonies. Some war
fronts and occupation phases remain gaps; this is not continuous daily coverage.
See [British history, sources and coverage](docs/britain.md).

Every territory references a `TerritoryGeometry` JSON document through a path relative to its dataset. Filenames combine a meaningful name with a six-character random suffix; identical documents can be shared across periods. Embedded geometry and runtime GeoJSON input are no longer supported. Internal rendering still uses assembled GeoJSON polygons.

The independent `public/basemap/coast-index.json` indexes existing source lines and the retained vertices at six display levels. It contains no polity metadata or polity-driven splits. Territory coast parts reference a line, traversal direction and start/end segment fractions; full islands may reference a whole closed line. Local boundary parts store coordinates or intermediate points between inherited coast anchors. Inland-only rings retain their coordinates. See [the geometry contract](docs/territory-geometry.md).

Territory inland and coastal paths use the same six levels as the displayed basemap. Detail increases above an estimated 2 CSS pixels and decreases below 1.5 pixels. These are nominal screen-error estimates, not guaranteed global bounds. Small islands absent from the basemap are not reconstructed from old territory outlines.

A module Worker fetches and hashes documents, shares baseline sources and coastal paths, assembles rings, simplifies inland paths with fixed endpoints using GEOS, and orients rings. Packed results are transferred to the main thread for drawing; geometry preparation never runs in a render getter. The previous coherent basemap/territory pair stays visible during zoom preparation. Date changes retain the previous regions until the whole new selection is ready; explicit hiding takes effect immediately. Preparation errors are reported while preserving the old view.

The main-thread ready geometry cache has a 64 MiB estimated budget. The Worker caches documents with a 64 MiB budget, shared coast paths with a 16 MiB budget, and packed results with a 32 MiB budget. Active render references and the baseline itself are additional memory. Cancelled queued jobs are skipped; an in-flight job may finish but cannot overwrite a newer view.

IndexedDB `polity-atlas-territories` stores validated derived packed coordinates, with a 200 MiB LRU budget and no fixed expiry. Keys include document content, baseline source version, baseline LOD fingerprint, both display levels and algorithm version. Original geometry is not persisted. Writes are deferred 600 ms; unavailable storage falls back to computation. Cache data is never authoritative.

Inspect `canvas.vector-map`: `data-territory-profile` exposes actual levels, computation/read times and cache source; `data-map-preparing` distinguishes pending preparation from drawing. `data-draw-ms` measures CPU drawing, not file loading or screen presentation.

Source importers call `scripts/territory_export.py` to publish the same format, deduplicate documents and prune only superseded unreferenced files. Python conversion requires Shapely 2 and NumPy. `npm run build:basemap` also rebuilds the coast index. Changing original baseline coordinates requires regenerating territory references; mismatched versions are rejected.
