# 点事件与事件组

## 独立历史事件时间轴（新协议）

政权详情的“历史事件”按钮在新标签页打开 `events.html?polity=<ID>`。该页面使用独立入口 `src/event-page/main.tsx`、独立样式和布局 Worker，不导入主页面、地球、疆域组件或共享应用状态。主图与独立时间轴共用事件数据协议，但分别加载、筛选和绘制，不共享页面状态。

新页面读取 `public/events/index.json` 的 `eventFiles`、`edgeFiles`，分别合并 `{schemaVersion:1,events:{ID:事件}}` 与 `{schemaVersion:1,edges:{ID:关系}}`。`ccp.migration.json` 不是输入数据，不登记到清单中。事件按 `polity_ids` 精确匹配，关系只保留两个端点都被召回的边；孤立事件保留，不按政权存续日期裁剪。政权名称、颜色从 `data/index.json` 登记的政权文件读取，不下载几何资产。

支持 Point/Period 时间、开放终点、年/月/日与秒级精度、显式时区。无时区日期使用中性的 UTC 数值坐标绘制，显示保留原文，不宣称其历史发生时区为 UTC。关系类型读取顶层 `kind`，`part-of` 使用子事件指向整体的新方向，时间锚点仍读取 `metadata.timeline`。原有 track 能力不迁入。

`axis.ts`、`channels.ts`、`routing.ts` 从 graph-studio 的时间轴算法迁入；`layout.ts` 适配新协议并移植标签避让逻辑。布局在 Worker 中完成；React/SVG 绘制与选中、缩放、平移不依赖地图页面。`tests/event-page.test.ts` 验证召回、协议校验、时间解析、锚点回退及完整数据集的标签避让。

页面使用透明背景、右上角政权标题与 Settings 入口，没有缩放工具栏。鼠标滚轮围绕指针缩放，拖动空白平移，Shift+滚轮或水平滚动平移；触摸使用单指平移与双指缩放。单击事件选择，双击或 Enter 打开详情，Space 选择，空白点击或 Escape 取消选择；拖动事件或 Alt+方向键调整横向位置。时期持续至今用开放端点表示，内部关系锚点单独显示。文字测量使用浏览器实际字体，文字层置于标记层上方；浮动刻度尺独立于缩放比例绘制。

**引导线与关系连线均不避让文字。** 引导线始终直连；关系线的 Avoid obstacles 只针对事件图形，不把标签作为障碍。标签彼此之间仍进行排版避让，标签背景透明。不要重新引入文字障碍路由。

Settings 包含 Layout、Points、Periods、Text、Connections 与 Time range，设置和固定位置保存在按政权 ID 区分的 `polity-timeline:<ID>` 本地存储中，不修改事件 JSON。颜色、线宽等只重绘；字体、方向、间距等触发 Worker 重新布局。`gestures.ts` 维护锚定缩放与多指手势，`Ruler.tsx` 根据当前视口动态选择日历刻度。

## 主图事件

主图从 `public/events/index.json` 的 `eventFiles` 加载最新事件，仅召回具有有效 `space` 的事件。没有空间信息的事件仍可在独立时间轴查看。主图不加载 edges，不依赖时间轴页面组件。

`space` 使用 Point，经纬度顺序为 `[longitude, latitude]`。Point 与 Period 时间均参与窗口筛选；时期按区间相交召回，开放终点持续至今，日期显示保留原始精度。事件不按关联政权存续期裁剪。

主图提供 Current year、All recorded events、Custom range，以及政权和文字筛选。点击事件只选择并定位，不修改疆域时间。事件与疆域图层独立开关。

协议定义在 `src/eventProtocol.ts`，主图适配与筛选在 `src/events.ts`，独立时间轴组件保持在 `src/event-page/`。
