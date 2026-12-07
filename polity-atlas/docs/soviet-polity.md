# 苏维埃政权：控制区域数据与覆盖审计

## 当前状态

这是一个**有明确缺口的历史控制区域资料集，不是全部战争的逐日疆域复原**。
存在区间采用 1917-11-07 至 1991-12-26（结束排他），将苏维埃俄国与苏联合为
一个展示实例，保留既有 `union-of-soviet-socialist-republics` ID，因此原有二战事件关联不变。
这个编排不意味着苏联在 1917 年已经成立。

运行数据在 `public/data/union-of-soviet-socialist-republics.json`；逐条处理依据、来源年份、
精度说明和来源文件 SHA-256 在 `scripts/soviet-provenance.json`。
来源与解释不混入政权实体。地图仍使用项目统一的 TerritoryGeometry 格式，
共享底图海岸线、局部内陆边界、半开时间区间和原有分层缓存。

## 实控与 Control Type

- `direct`：苏联主体及纳入苏维埃行政体系后的区域。描述事实治理，不表达对兼并的法律承认。
- `military`：从原始苏联轮廓中分离的境外军事控制区，以及有独立证据的岛屿占领。
- `indirect`：东德、图瓦以及武力干预后经当地政权实施的匈牙利、捷克斯洛伐克从属治理。不是把所有社会主义国家自动纳入苏联。
- `unknown`：1918—1923 年四个源区间。来源确实意在重建历史控制范围，但边界与控制性质不足以逐区确认，不能视作已核实的精确实控地图。
- 不添加仅有主张的 `claimed` 区域；也不把未知区域随意标为 `contested`。

## 几何资料与许可

1. [Cliopatria / Seshat](https://github.com/Seshat-Global-History-Databank/cliopatria)，
   CC BY 4.0。选择 1918、1919 年的 `Russian Republic`、1920—1921 年的
   `Republics of the Soviet Union` 和 1922—1991 年的 `Union of Soviet Socialist Republics`。
   1918、1919 标签与其莫斯科—彼得格勒核心轮廓并不一致，故保留出处并采用 unknown。
   1917 年的 Russian Republic 是旧俄广大疆域，**没有移用为布尔什维克实控范围**。
   原始起止年都是包含端点，导入后 ToYear + 1 为排他结束年。
2. [CShapes 2.0 / ETH Zurich](https://icr.ethz.ch/data/cshapes/)，CC BY-NC-SA 4.0。
   使用对应历史年份的国家轮廓作为区域分割掩膜，不把国家边界当作战线。
   这些派生几何受非商业、相同方式共享要求约束，不能把整个资料集只标成 CC BY。
3. [Natural Earth admin-1](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_1_states_provinces.geojson)，
   公共领域。现代图瓦仅作为源轮廓的近似分割掩膜；维也纳掩膜用于去除无法区分四国占领分区的城市。
   这不是图瓦历史边界或维也纳历史分区的独立复原。

年度轮廓是概略资料，不是当年 1 月 1 日观测，也不代表整年每一天都保持该前线。
给记录加上有史料依据的起止日，只能限制其可用范围，不能提高原始几何精度。
海岸线归一化可能进一步改变小岛形状。Cliopatria 这批苏联轮廓截断于东经 180°，
因此另外使用 CShapes 1924 年俄罗斯轮廓的西经部分补入楚科奇东部，1924 年起 direct。
该补片限于北纬 60—70°，不混入弗兰格尔岛，也不倒填内战中的控制归属。
阿纳德尔等海湾小地形会受底图概化影响，不能以单个沿岸坐标的命中结果判断当地历史归属。

## 已处理的阶段

| 阶段 | 本次处理 | 仍然存在的限制 |
| --- | --- | --- |
| 1917 建立 | 设置存在开始日期，拒绝移用旧俄帝国疆域 | 1917-11-07—1918-01-01 无已核实几何 |
| 1918—1923 内战 | 导入四个源区间，保留控制性质未知 | 不完整覆盖红军推进、地方苏维埃、远东共和国、白军和外国干涉；1920—1921 源轮廓尤其过于概括 |
| 1924—1939 | 保存源边界变化，图瓦源轮廓与现代掩膜交集单列 indirect | 图瓦早期 1921—1923 年未复原；掩膜不等同历史边界 |
| 1939 波兰战役 | 战役结束后的东部占领与后续行政纳入分开 | 9 月进军、撤退及分界调整尚无逐阶段几何；11 月 15 日是两加盟共和国完成纳入后的合并显示点，不是苏联兼并决定日期 |
| 1940 冬战后 | 割让区域不早于 3 月 14 日出现 | 冬战战线和按日接收割地没有数字化 |
| 1940 波罗的海 | 立陶宛、拉脱维亚、爱沙尼亚军事占领与行政纳入分别记录 | 基地租借、进军的日内进展和维尔纽斯转交没有完整复原 |
| 1940 罗马尼亚 | 源图中的新增区域不早于 7 月 4 日出现 | 6 月最后几天的逐段接收留空 |
| 1941—1944 苏德战争 | 保留年度控制轮廓的收缩、恢复；拆出伊朗 | 不等同于巴巴罗萨、莫斯科、斯大林格勒、库尔斯克、巴格拉季昂等战役逐月战线 |
| 1944 图瓦 | 10 月 11 日起单独 direct 记录 | 现代行政掩膜与历史边界不完全相同 |
| 1944—1946 欧洲推进 | 将源图中的波兰、罗马尼亚、保加利亚、匈牙利、捷克斯洛伐克、德国、奥地利区域拆为 military | 部分只是战后轮廓；开始日为保守收录点，不能解释为占领整个区域只用一天 |
| 1945 对日战争后 | 满洲和北朝鲜采用战后源轮廓，最早 9 月 3 日；南萨哈林和千岛新增部分不提前出现 | 8 月进军、逐岛接收和旅顺基地没有完整边界 |
| 战后行政纳入 | 柯尼斯堡、南萨哈林和千岛、外喀尔巴阡在成立苏联州之前单列 military | 1945 年初不倒填为 direct；边界接收过程和部分地方政权过渡未逐日复原 |
| 1945—1946 博恩霍尔姆 | 独立岛屿 military，1945-05-09—1946-04-05 | 丹麦民政继续存在，不是 Soviet direct |
| 德国与奥地利 | 苏占德国至东德建立，随后 indirect；奥地利苏占区至国家条约生效 | 柏林分区和维也纳分区未单独复原；奥地利条约生效后撤军阶段留空 |
| 1956 匈牙利 | 11 月中旬镇压后国家范围单列 military，1957 年驻军协定后转为 indirect，至 1989 年改制 | 不将全国轮廓倒填为 10—11 月街垒战逐日控制区；国家级间接控制不表示苏军治理每个村落 |
| 1968 捷克斯洛伐克 | 采用 1969 年源图中的该国部分，莫斯科议定书后为 military，驻军协定后为 indirect，1989 年天鹅绒革命起停止沿用 | 不沿用源图将整个国家持续标为苏联直控至 1991 年；入侵首周和驻军基地撤离未复原 |
| 1979—1988 阿富汗 | 源图中的局部苏军范围分离为 military | 不填充阿富汗全境；1979 年入侵初期和 1988—1989 撤军阶段未复原 |
| 1991 解体 | 9 月 6 日后去除波罗的海三国；12 月 21 日后不继续把俄罗斯当作苏联领土 | 各共和国实际权力移交与残留基地没有完整逐日面积资料；12 月 21—26 日保留几何空档 |

此外，苏波战争 1920 年华沙方向推进、波罗的海独立战争、芬兰继续战争的细分战线、
1929 中东路、1938 张鼓峰、1939 诺门罕、蒙古驻军、1956 匈牙利和 1968 捷克斯洛伐克的交战阶段、
1969 中苏边界冲突，以及汉科、波卡拉、旅顺等基地，**尚未完整数字化**。
军事存在、援助、同盟、政治影响不自动等于整国实际控制。

## 起止点与核验来源

- 内战参考：[美国国会图书馆《Triumph and Liquidation》地图导览](https://www.loc.gov/item/2017588308/)。
  已找到地图参考，不声称已经完成其地图配准或提取。
- [美国大屠杀纪念馆：苏联与东线](https://encyclopedia.ushmm.org/content/en/article/the-union-of-soviet-socialist-republics-and-the-eastern-front?series=7)
  与[波兰国家记忆研究院：1939 年苏联入侵](https://eng.ipn.gov.pl/en/news/10837%2CThe-84th-anniversary-of-the-Soviet-aggression-on-Poland-on-17-September-1939.html)：核对占领背景及 11 月 1—2 日苏联层面的兼并决定。
- [芬兰政府：冬战](https://valtioneuvosto.fi/en/-/winter-war-began-80-years-ago-today)：3 月 13 日停战；采用次日作为战后割地轮廓的保守开始，不推断每块地已在同一天交接。
- [FRUS：波罗的海国家 1940 年事件注释](https://history.state.gov//historicaldocuments/frus1933-39/d802)：核对夏季军事占领与随后纳入。
- [图瓦纳入苏联的法令，1944-10-11](https://www.marxists.org/history/ussr/government/1982/ussr-sixty-years-of-union-1922-1982.pdf)：苏联文件汇编。
  同一汇编收录 1946-02-02 南萨哈林州设立法令。
- [柯尼斯堡州 1946-04-07 设立](https://en.russia.ru/news/nacionalnyi-centr-rossiia-pozdravliaet-kaliningrad-s-80-letiem)
  与[外喀尔巴阡 1946-01-22 设州](https://real.mtak.hu/25461/1/The_Hungarians_in_Transcarpathia_u.pdf)：这里用设州日区分军事管理和州级行政，并不把设州日等同于初次占领日。
- [FRUS：伊朗撤军始于 1946-03-24](https://history.state.gov/historicaldocuments/frus1946v07/d285)
  与[杜鲁门图书馆：1946-05-09 撤军](https://www.trumanlibrary.gov/movingimage-records/mp81-8)。
  当前在撤军开始时停止沿用完整北部占领轮廓；3 月 24 日不是全部苏军离开的日期。
- [FRUS：满洲撤军完成于 1946-05-03](https://history.state.gov/historicaldocuments/frus1947v07/d521)。
  当前完整源轮廓仅覆盖至 1946-03-01；此后为撤军几何缺口，并非声称已全部撤出。
- [FRUS：1948 年 12 月完成北朝鲜撤军](https://history.state.gov/historicaldocuments/frus1949v07p2/d209)。
  当前全区占领记录在 9 月 9 日当地国家成立时停止；残留驻军范围未复原。
- [博恩霍尔姆博物馆](https://bornholmsmuseum.dk/da/bes%C3%B8g/bornholms-museum/tidligere-udstillinger/russerne-kommer/)：登陆与撤离日期。
- [美国国务院历史办公室：德国](https://history.state.gov/countries/germany)：1949-10-07 东德建立。
  1989-11-09 是停止沿用从属关系几何的保守截点，不是苏军撤离日期，也不是精确断言控制在当天消失。
- [FRUS 转述联合国匈牙利特别委员会结论](https://history.state.gov//historicaldocuments/frus1955-57v25/d255)
  说明卡达尔政府依赖苏联占领军；[加拿大国防部历史资料](https://www.canada.ca/en/department-national-defence/services/military-history/history-heritage/past-operations/europe/hungary-1956.html)
  核对 11 月中旬局势。[1957-05-27 驻军协定原文](https://treaties.un.org/doc/Publication/UNTS/Volume%20407/v407.pdf)
  为 military／indirect 的编排分界，不是声称所有军事控制在当天撤销。
- [国务院历史办公室：1968 年入侵](https://history.state.gov/milestones/1961-1968/soviet-invasion-czechoslavkia)
  与[牛津大学捷克历史资料](https://czech.mml.ox.ac.uk/brief-history-czech-lands-1992)：核对入侵与 10 月驻军协定；11 月 1 日为协定之后的月级编排点。
- [印第安纳大学研究资料：图瓦与苏联关系](https://dlc.dlib.indiana.edu/dlcrest/api/core/bitstreams/5d784fe2-e0ad-490b-9869-9c98d04f0dd1/content)：说明名义独立与从属关系的区别；空间外形仍只使用已标明精度的源图交集。
- [奥地利国家条约](https://2001-2009.state.gov/r/pa/ho/time/lw/107185.htm)：核对条约及结束占领的背景。
- [阿富汗入侵](https://history.state.gov/milestones/1977-1980/soviet-invasion-afghanistan)：核对 1979 年 12 月苏军控制喀布尔和部分地区；源几何不代表此后一切反政府活动都被消灭。
  [联合国 UNGOMAP 撤军记录](https://peacekeeping.un.org/sites/default/files/past/ungomap/background.html)
  用于确定 1988-05-15 起不再延续完整战前撤军轮廓。
- [联合国文件 S/23287](https://digitallibrary.un.org/record/136634/files/S_23287-EN.pdf)：波罗的海独立获承认后仍有驻军，因此不能把整国继续涂成苏联，也不能据此声称无残留控制点。

## 重建与检查

外部缓存需要三个 SHA-256 完全匹配的源文件，见 `scripts/soviet-provenance.json`。
Python 需要 Shapely 2、NumPy；几何转换复用既有脚本：

```sh
python scripts/import-soviet-polity.py --cache <external-cache> --audit <external-audit>
npm test
npm run build
```

`--prepare-only` 只生成外部原始多边形审计与项目内出处清单，不发布几何。
转换器按内容复用文件；源文件不变时再次导入不产生一套随机重复几何。
外部审计目录还保存转换缓存：同时校验输入几何、输出文件内容、底图索引和转换程序指纹，任何一个改变都不复用旧转换。
导入器还检查最终 v2 引用解码后的拓扑。8 个初次生成的文档在分数海岸锚点处出现自相交，
已通过重新编码修复；修复必须满足与原形状的面差小于 `1e-7` 平方度，否则导入失败。
这项面积阈值仅用于排除修复时的显著形状变化，不是历史边界误差估计。
新增数据测试验证唯一政权、存在边界、占领起止、境外区域不混入 direct、
典型地点命中、撤军期间不无限延续和所有引用几何可读取。

## 本次验证结果

- 118 条时间／区域记录，引用 69 份去重几何：68 direct、42 military、4 indirect、4 unknown。
- 107 项应用及数据测试、6 项 Python 几何测试通过；全部最终引用多边形拓扑有效。
- 浏览器检查 1918、1940、1943、1946、1968、1980、1991 年的加载与切换，未出现资源加载或脚本错误；终止日期不再显示该政权。
- TypeScript 检查及生产构建通过，`dist/` 已更新。数据通过技术验证不等于历史覆盖已经完整，缺口仍以上表为准。
