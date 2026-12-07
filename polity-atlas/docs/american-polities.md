# 美国疆域数据（2026-12-08 替换）

用户在知悉历史覆盖缺口后，明确要求完成替换；现将通过技术检查的临时版本发布到项目。**本版本仍不是全部战争的连续实控地图。**

共 176 条时段记录、93 份去重几何；美国保留原事件关联 ID。独立的南部邦联数据、注册及绘制设置保持不变。原始文件及替换备份保存在项目外临时工作区。最终拓扑、交叠、日期回归、运行时原始/10km 装配和 12 个日期的页面检查通过。

存在时间从 1776-07-04 开始，美国仍存续，结束为空。美国重建文件仅包含 `united-states`；邦联来源轮廓用于核对美国实控区的排除范围，不修改项目中独立的邦联数据。

## 已构建内容

- 本土年度轮廓，内战期间扣除源数据中的南方控制区，1865 年另设战后恢复快照。
- 北加利福尼亚由独立地方政府转入美国军事控制、德克萨斯加入的日期修正。
- 阿拉斯加、夏威夷、波多黎各、关岛、美属维尔京群岛、美属萨摩亚、威克岛、中途岛单独记录。
- 菲律宾战争、自治邦、日军侵占所造成的缺口、战后恢复与独立，使用不同 Control Type。
- 古巴两次占领、海地、多米尼加、关塔那摩、韦拉克鲁斯、莱茵兰与战后德国美占区、奥地利美占区、日本、琉球、奄美、小笠原、韩国军政府。
- 塞班、天宁岛战后控制，太平洋群岛军政与托管，托管结束及北马里亚纳转为联邦。
- 删除“整个南越属于美国”“防务协定等于控制整个格陵兰或冰岛”“2004 年后整个伊拉克仍属美国”等推断。
- 独立数字化西点军校朝鲜战争地图中的 1950-11-06、1950-11-24 两个战线快照；仅计三八线以北、美国主导联合国军实施占领的已绘范围，不把韩国本身重新算作美国疆域。

所有运行时几何使用项目 `TerritoryGeometry v2`，依赖原有独立海岸线；不修改底图。来源、日期和不确定性放在 `audit/provenance.json`，不污染正式数据结构。

1906—1909 年关塔那摩并入同一政权、同一 `military` 类型的古巴全岛记录；全岛占领结束后继续单独显示租借区。这是消除重复绘制，不表示基地在此期间失去美国控制。奄美与冲绳按岛群分开，避开本次 Natural Earth 行政区文件对奄美的错误归组。

## 仍未解决的历史覆盖缺口

1. 独立战争和内战仍以年度概略图为主。年度起点不是城市攻占日；内战 1865 年 4—6 月逐步恢复尚未重建。不能以此宣称全部战线已完成。
2. 美墨战争缺圣菲、南加利福尼亚、墨西哥腹地、下加利福尼亚的连续占领与撤离几何；原始来源错误地把 California Republic 延续到 1847 年，已只修正能证实的北部轮廓。
3. 1812 年战争、印第安战争、菲律宾征服及 1941—1945 年菲律宾的进退过程，尚缺足够可靠的分阶段实控面。
4. 两次世界大战的陆上战役、俄国内战干涉、朝鲜战争中的跨境推进、越南及后来的局部占领，不能用“某国参与战争”或“驻军存在”直接代替区域控制。
5. 伊拉克 CPA 的行政权限不等于全境实际控制；已撤下全国面候选。阿富汗、叙利亚等同样需要据点/战区实控边界，不能使用国家面替代。
6. 巴拿马运河区原始几何存在明显位置误差，暂标为 `unknown`；1979—1999 年分批移交的设施范围未恢复。早期阿拉斯加和菲律宾的控制也存在未核实区域。
7. 小岛可能不在现有底图内；按项目约定保留时间记录和空几何，不能用外来海岸线补画。

`audit/validation.json` 的技术检查通过，仅表示格式、拓扑和已建立的日期回归通过，**不表示上述历史缺口消失**。临时审计中的 `publishable: false` 表示历史完整性未达标；本次发布由用户明确接受已说明缺口后授权，不将其改为历史完整。

朝鲜战争两个快照的城市控制点配准均方根残差约 1.71 公里，留一检验最大约 3.76 公里；这只是配准检查，不是战线实际精度保证。每个快照只在来源日期显示一天，不能用其填满两日期之间的推进与撤退。11 月 24 日东北端受原图边框裁切，也不据此外推未展示的前线。独立追踪覆图、控制点、投影、原始地图摘要均保存在 `audit/korea-*` 与 `audit/korean-front-georeference.json`。

## 资料与许可

空间来源为 [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria)（CC BY 4.0）与 [Natural Earth](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/)（公有领域）。原始文件 SHA-256 固定在构建脚本与逐条溯源文件中。现代行政边界只作分区或明确的岛屿陆地轮廓，不用于证明历史战线。

交接与占领日期核对：

- [美国国务院：德克萨斯](https://history.state.gov/countries/texas)、[加州州立公园 1846—1854 年记录](https://parks.ca.gov/?page_id=1096)、[《瓜达卢佩·伊达尔戈条约》及批准交换日期](https://www.archives.gov/milestone-documents/treaty-of-guadalupe-hidalgo)。
- [国家档案馆：古巴军政府](https://www.archives.gov/research/guide-fed-records/groups/140.html)、[古巴临时政府 1906—1909](https://www.archives.gov/research/guide-fed-records/groups/199.html)。
- [海军历史部门：海地占领](https://www.history.navy.mil/research/library/online-reading-room/title-list-alphabetically/u/us-occupation-of-haiti-1915-1934.html)、[多米尼加撤军宣言](https://www.presidency.ucsb.edu/documents/proclamation-samuel-s-robison-rear-admiral-united-states-navy-military-governor-the)、[1924 年多米尼加交接资料](https://history.state.gov/historicaldocuments/frus1924v01/papers)。
- [韦拉克鲁斯军政府档案](https://www.archives.gov/research/guide-fed-records/groups/141.html)、[墨西哥国防部撤离记录](https://www.gob.mx/defensa/documentos/23-de-noviembre-de-1914-desocupacion-del-puerto-de-veracruz)。
- [海军关塔那摩基地历史](https://cnrse.cnic.navy.mil/Installations/NS-Guantanamo-Bay/About/History/)、[国会记录中的 1903-12-10 接管](https://www.govinfo.gov/content/pkg/GPO-CRECB-1905-pt3-v39/pdf/GPO-CRECB-1905-pt3-v39-8-2.pdf)。
- [巴拿马运河接管档案](https://www.archives.gov/files/research/cartographic/pi-91-panama-canal.pdf)、[运河区废除与移交](https://history.state.gov/milestones/1977-1980/panama-canal)。
- [菲律宾独立](https://history.state.gov/countries/philippines)、[美菲战争](https://history.state.gov/milestones/1899-1913/war)、[日本占领结束](https://history.state.gov/countries/japan)、[奥地利占领安排](https://history.state.gov/countries/austria)、[奥地利国家条约生效](https://history.state.gov/historicaldocuments/frus1955-57v26/d19)。
- [莱茵河进军](https://www.army.mil/article/150790/logistics_in_motion_supporting_the_march_to_the_rhine)、[莱茵兰占领与 1923 年撤离](https://history.army.mil/Portals/143/Images/Publications/ArmyHistoryMag/pdf/20102019/AH77%28W%29.pdf)。
- [岛屿接管资料](https://www.doi.gov/oia/islands/acquisitionprocess)、[萨摩亚行政历史](https://www.doi.gov/sites/default/files/elips/documents/575-dm-1.pdf)、[1947 年托管协定](https://www.govinfo.gov/content/pkg/STATUTE-61/pdf/STATUTE-61-Pg3301.pdf)、[1986 年托管结束公告](https://www.archives.gov/federal-register/codification/proclamations/05564.html)。
- [塞班、天宁和关岛战役](https://oceanexplorer.noaa.gov/expedition-feature/22saipan-surveys-features-history/)、[威克岛 1945-09-04 投降记录](https://www.history.navy.mil/our-collections/photography/numerical-list-of-images/nhhc-series/nh-series/NH-96000/NH-96813.html)。
- [奄美移交协定](https://www.mofa.go.jp/mofaj/gaiko/treaty/pdfs/A-S38%283%29-250.pdf)、[小笠原返还当天的总统致辞](https://www.presidency.ucsb.edu/documents/message-the-bonin-islanders-the-return-the-islands-japanese-administration)、[冲绳返还](https://www.cas.go.jp/jp/ryodo_eg/taiou/index.html)。
- [伊拉克 CPA 交还权力](https://history.state.gov/countries/iraq)。
- [西点军校朝鲜战争图 14](https://dhc.westpoint.edu/wp-content/uploads/sites/6/2025/04/Korea14-01.jpg)、[1950-10-28 美国政府关于北朝鲜占领的指令](https://history.state.gov/historicaldocuments/frus1950v07/d715)。这些记录表示美国作为联合国执行代理参与的联合占领，不表示美国独占或吞并。

后续战线数字化入口：[西点军校战史图集](https://dhc.westpoint.edu/atlases/)、[美国国会图书馆美墨战争专题](https://guides.loc.gov/mexican-war)、[1847 年墨西哥谷地作战地图](https://www.loc.gov/item/2018593099/)、[美国陆军朝鲜战争图集](https://history.army.mil/Portals/143/Images/Publications/Publication%20By%20Title%20Images/K%20Pdf/CMH_Pub_21-2.pdf)。这些资料尚未完成地理配准和控制区数字化，不能作为已完成几何的证据。

## 文件

- `public/data/united-states.json`：转换后的候选数据。
- `public/geometries/`：候选专用 v2 几何。
- `audit/input.geojson.json`：转换前原始候选，可复查每次裁剪。
- `audit/provenance.json`：逐条来源、日期依据及精度。
- `audit/validation.json`：实际运行生成的检查结果。
- `backup/`：开始工作时旧美国、南部邦联、清单和相关几何的备份。
- `work/rebuild-united-states.py` 与 `work/audit-united-states.py`：仅写临时目录的重建与核查工具。

新增发布工具仅替换美国数据，只清理旧美国曾引用且其他数据均未引用的几何。旧年度导入器保持原样，其重导入命令会覆盖新版美国数据，不适用于本次重建。

## 项目文件与重建

- `public/data/united-states.json`：已发布数据；`public/data/index.json`：注册清单不作修改。
- `scripts/american-provenance.json`：逐条溯源和精度。
- `scripts/american-independent-fronts.json`：独立数字化的朝鲜战线及控制点审计。
- `scripts/rebuild-american-polity.py --project PROJECT --cache CACHE --stage STAGE`：只在外部临时目录重建。重建前将 `scripts/american-independent-fronts.json` 复制到 `STAGE/audit/independent-fronts.json`。
- `scripts/digitize-american-korean-fronts.py --stage STAGE --cache CACHE`：从校验过的原图重新数字化；原图与预览放在外部 `STAGE/audit/`。
- `scripts/publish-american-polity.py --stage STAGE --accept-documented-gaps`：校验临时审计、备份当前文件后发布；接受缺口参数不等于通过历史完整性审查。

临时工作区：`C:/Users/29753/.codex/tmp/polity-atlas/us-rebuild-20261207`。
