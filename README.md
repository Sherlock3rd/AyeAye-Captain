# Aye Aye Captain / 是的，船长

驾驶白帆船 **nemesis**，指挥 16 人在三层甲板上航行、调帆、迎战和抢修。对手是红帆的赤隼号。

**[直接试玩](https://sherlock3rd.github.io/AyeAye-Captain/)** · [海战手册与台词检索](https://sherlock3rd.github.io/AyeAye-Captain/manual.html) · [玩法和参数](docs/duel.md) · [船员志](docs/crew.md)

![两艘帆船列舷交火](docs/screenshots/duel-hit.png)

## 双船海战 · v0.7

先点右上角 **遭遇战**，再点左侧 **交战**。船长先喊话，舵手岑舟随后调整航向。炮组在射程内自动瞄准，炮弹可能落海或打中船体各段、桅杆和舵。两船各有 8 门炮，甲板和中层各 4 门。

- **追击** 时听令开火。**保持距离** 可调 40 至 90 米。**避战逃离** 要拉开到 91 米并维持 3 秒。
- **接舷夺船** 会停火靠拢、抛钩并放下跳板。每轮 5.5 秒，格挡克强攻，迂回克格挡，强攻克迂回。也可割索撤离。试玩按单场结算。
- **G** 走上艉楼接舵，**A / D** 打舵，再按 **G** 交舵。舵手会提前绕礁，亲自接舵后由船长避让。**H** 收起或打开命令栏，**空格** 暂停，**?** 查看全部操作。
- **V** 切换两页船员头像，**L** 查看人物和台词。船上 16 人同时行动。每人 1000 句基础台词，含按场景与性格组合的短句。喊话以文字气泡呈现。
- **B** 打开独立调试面板。可试接舷、生成前方礁石、破坏桅舵、调节海况和查看每发炮弹的记录。隐藏调试入口后，可从操作说明恢复。

## 离线运行与测试

下载 [decks.html](decks.html) 后用支持 WebGL 的 Chrome 或 Edge 直接打开。游戏资源随文件打包，运行时无需联网。离线手册位于 [docs/duel.html](docs/duel.html)。渲染使用随附的 [Three.js](vendor/THREE-LICENSE.txt)。

开发使用 Node.js 22.14+ 和 npm。在项目目录执行以下命令。

```sh
npm ci
npm run build:decks
npm run build:manual
npm test
```

浏览器验收可用 `npm run test:duel` 只测遭遇战，`npm run test:manual` 只测手册，或 `npm run test:decks` 覆盖整船、损管、风帆、操舵、战斗和手册。Windows 默认使用标准路径下的 Chrome，也可通过 `CHROME_PATH` 指定可执行文件。其他平台先运行 `npx playwright install chromium`。验收截图与日志输出至 `artifacts/`。

战斗测试使用固定随机种子便于复核，普通试玩每场随机。地址后加 `?seed=35` 可以重现相同的抽样序列，操作时机、射界和运动仍会影响结果。
