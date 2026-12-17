# Space · 庭隙

在浏览器里逛一栋带泳池的两层别墅。从前庭穿过落地玻璃之间的入口，左转走进厨房，或沿右侧楼梯上二楼。房子、家具和花园都由代码生成，整座别墅可以下载为一个 GLB 文件。

**[进入别墅](https://space.lufei.me/)** · [从泳池出发](https://space.lufei.me/?view=pool) · [试试冰箱](https://space.lufei.me/?view=fridge) · [下载 3D 模型](https://space.lufei.me/models/garden-villa.glb?v=fridge-1)

[![从前庭看向泳池、木格栅立面和一楼客餐厅](docs/garden.jpg)](https://space.lufei.me/)

## 如何漫游

- **电脑**　拖动画面环视，用 `W A S D` 或方向键行走，按住 `Shift` 加速。
- **触屏**　按住右下角的方向键移动，用另一根手指拖动画面。
- **切换视点**　底部导航可以直达前庭、泳池、客餐厅、厨房、冰箱和二楼主卧。

切到「冰箱」后，点上门开冷藏室，点下门开冷冻室。再点一次门板或左下角的按钮就能关门。如果站在门前挡住了它，往后退一步，门会继续转动。

[![厨房中的双门冰箱，冷藏室和冷冻室同时打开](docs/fridge.jpg)](https://space.lufei.me/?view=fridge)

## 本地运行

安装 [Bun](https://bun.sh/)，使用支持 WebGL 的浏览器。

```sh
git clone git@github.com:JetLua/space.git
cd space
bun install --frozen-lockfile
bun run dev
```

开发服务器启动后，打开终端显示的地址并加上 `/villa.html`。本地开发与线上别墅站使用不同的首页。

| 入口 | 内容 |
| --- | --- |
| [`/villa.html`](http://localhost:5173/villa.html) | 庭隙 · 别墅漫游。加上 `?view=fridge` 可以直接调试冰箱。 |
| [`/`](http://localhost:5173/) | 黄昏 · 弹珠音板。弹珠随旋律落下，碰到音板时奏出对应的音符。 |
| [`/drive.html`](http://localhost:5173/drive.html) | 一路向北 · 公路节奏。在 60 秒的公路影像中按节拍击中音符。 |

另两个入口的操作、乐谱格式和性能测试见[音乐项目说明](docs/music.md)。

## 模型和交互

[建模脚本](scripts/villa/)用 Three.js 生成建筑、家具、植被和材质，按材质合并网格。浏览器端用 TypeScript 和 PixiJS 3D 加载模型。[行走逻辑](src/villa/walk.ts)处理楼梯、墙体和家具碰撞，[冰箱交互](src/villa/fridge.ts)负责判断点中了哪扇门以及门前是否有人。

仓库已包含[生成好的 GLB](public/models/garden-villa.glb)。修改建模脚本或[冰箱尺寸与铰链参数](src/villa/fridge.json)后，运行以下命令重新生成模型和室内碰撞数据。

```sh
bun scripts/villa/build.mjs
```

导出的模型包含两段独立动画 `Open FridgeUpper` 和 `Open FridgeLower`，可在支持 glTF 动画的查看器中播放。

## 构建与部署

| 命令 | 结果 |
| --- | --- |
| `bun run typecheck` | 检查 TypeScript 类型 |
| `bun run build:space` | 只构建别墅站，输出到 `deploy/space/dist/`，首页直接进入前庭 |
| `bun run build` | 构建全部三个入口，输出到 `dist/` |
| `bun run preview` | 在本地预览完整构建 |

别墅站使用 Cloudflare Workers 静态资源托管。发布前需要安装并登录 Cloudflare CLI（`cf`），账号需有目标域名的管理权限。部署到自己的域名时，先修改[别墅站配置](deploy/space/cloudflare.config.ts)中的 Worker 名称和域名。

```sh
bun run deploy:space
```

`deploy:space` 会重新构建并发布到 `space-villa`（`space.lufei.me`）。原有的 `bun run deploy` 使用[根目录配置](cloudflare.config.ts)，发布完整站点到 `x.lufei.me`。
