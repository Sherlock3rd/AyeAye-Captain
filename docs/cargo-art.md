# 船舱、制作与集市

[本地试玩](../decks.html?sandbox=1) · [规则与配方](cargo-trade-design.md)

## 先看这趟够不够用

点仓库标题旁的续航数字，可以比较目的地。图中满员 16 人，14 人随船用餐。去绿脊岛用熟食 10 份、淡水 12 份，去铁湾港用 12 份、14 份。航行途中打开这里会显示本程还要发多少。抵达后若粮水不够再跑一趟，会提醒补给。

![晨潮港出发前的航程配给](screenshots/cargo-routes.png)

## 在仓里整理货物

下面的多岛配货示例通过测试装入了 46 种不同货物。主仓占 522 格，余 278 格。食物箱可放 10 堆，船长开局有 10 份专用鱼饵。用「找货」定位散货或打开对应箱子。「放大」后可平移主仓。选数量，再点目标格即可拆分或移动，也可以直接拖动。

![主仓和食物箱](screenshots/cargo-warehouse.png)

## 把食材交给厨师长

点厨师帽图案的箱子，或在食物箱内点「烹饪材料箱」。图中已留出 4 尾鲜鱼和 2 份甘蓝。米娅回船后会在饭点先用左侧的鱼。想改成先吃甘蓝，可在箱内交换两堆的位置。卖货、酿酒和制饵都不会动用这里的食材。

![厨师长留料与候选原料](screenshots/cargo-galley.png)

## 让三个工位同时工作

点仓库顶部的「制作」，再点配方旁的「制作」。图中菜圃、酿酒桶和秘制作坊各有一批正在加工。共有 10 种配方，含船长制饵。切到「全部配方」可查缺料。厨师长备餐独立进行。

![甘蓝、啤酒和船旗同时生产](screenshots/cargo-work.png)

## 下单前看差价和仓位

每处商人最多卖 10 种商品，货架上的小格与下方主仓按同一比例绘制。点选商品，再点主仓空格试放。图中 3 面禁色船旗可叠成一堆，旋转后占 3×4 格，买入后总占用会从 522 变成 534 格。绿色表示可放，确认后才付钱。若想出货，点船上的一堆或打开「卖船货」。

![晨潮港柜台的整堆试放](screenshots/cargo-market.png)

## 选择补给方式

点集市的续航数字查看清单。图中只补熟食和淡水共 166 金币，一键补齐本摊物资共 268 金币。先补粮水，再补其他东西，第二笔只需付 102 金币。补完后会显示余额，如果不够发薪会提示差额。

![补给清单的分项费用](screenshots/cargo-bill.png)

## 查看海关回执

测试中让返港时触发一次抽检。海关查收两面放在明仓的禁色船旗，暗格里的三面保留。点「查货单」可看具体收支。

![晨潮港海关查验和航行 HUD](screenshots/cargo-customs.png)

## 手机操作

| 在主仓找货和拆堆 | 选货后试放与购买 |
| --- | --- |
| ![手机仓库](screenshots/cargo-touch.png) | ![手机柜台](screenshots/cargo-market-touch.png) |

## 美术来源

[船舱内景](../assets/illustrations/cargo-hold.png)由内置 image_gen 工具生成。构图保留中间舷窗与两侧木箱、酒桶，配合不同宽度下的仓库抬头。集市沿用项目现有的港口背景与商贩立绘。货物图标使用 `src/deck-cargo-art.js` 的 32 像素网格。

## 内景生成提示词

Use case: illustration-story. Asset type: panoramic in-game environment plate for an original historical pirate ship inventory. A single richly atmospheric, meticulously hand-pixelled panoramic illustration of the warmly lit cargo hold inside an 18th century wooden tall ship, seen straight on at shelf height. Full-bleed landscape, extremely wide 3:1 horizontal composition. An intimate ship's workshop seen close up, every inch tells a story. At far left, neatly stacked sea chests with heavy iron straps, brass padlock and cream canvas sacks. Hanging rope and tobacco-brown ship timbers. In the middle distance a bright round brass porthole at the horizontal center looks out at an intense turquoise sea, white sails, blue sky and a distant little green crag. A wooden planter full of vibrant green cabbage, ripening tomatoes and herbs sits on the ledge below it. At the right, big oak brewing barrels, a sunny amber brass lantern on a hook and rows of charming jewel-colored bottles on a shelf. Warm amber light from the right, bright cool turquoise shafts from the porthole, deep blue-black shadows, reddish dark oiled wood. Keep the main visual band in the middle third of the image height, horizontally composed to be usable as a banner crop. Traditional premium 2D pixel-art adventure-game background, readable chunky individual pixels, spectacular intricate hand-placed clusters and rim highlights, restrained dithering, painterly composition. Empty of people. No UI, no text, no symbols or numbers, no lettering, no graphic borders or overlays. No photographic or 3D aesthetic.
