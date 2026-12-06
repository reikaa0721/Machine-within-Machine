# MACHINE WITHIN MACHINE · 机器中的机器

MWM-16 是一台在浏览器内运行的原创 16 位计算机。从门级加法器、触发器和控制译码，到 ROM 操作系统、Loom 编译器及原生应用，所有程序都在同一虚拟 CPU 上执行。

[打开工作台](https://machine-within-machine.vercel.app/)

## 运行

需要 Node.js 22.12 或更新版本。开发采用 Node.js 24 和 npm。

```sh
npm ci
npm test
npm run dev
```

打开 `http://localhost:3000`。在「终端」输入 `help`、`run hello` 或 `run snake`。在「Loom 编辑器」打开示例并选择 **编译并运行**。在「执行追踪」中查看源代码、AST、汇编、机器字、CPU 时钟阶段和门级信号。也可直接在「逻辑实验室」 推进单个门、多位进位链或触发器。

生产构建使用 `npm run build`，产物在 `dist/`。启动 `npm run preview` 后，用 `npm run test:browser` 运行桌面和移动浏览器脚本。测试优先使用系统 Chromium，也可以执行 `npx playwright install chromium`。`BASE_URL` 可指向在线部署，`SCREENSHOTS` 可指定截图目录。

## 文档

首页会自动演示 13 + 7。可以输入两个新数字，慢速重播逐位进位，或把刚运行的程序带到调试器。想手动跟做完整流程，可以打开「从 13 + 7 看懂一条指令」。各实验面板的「读懂面板」可展开查看术语和操作示例。首页处理器封装支持指针视差、键盘与触屏特写，以及系统级减少动态效果设置。

- [项目计划和验收清单](docs/PLAN.md)
- [体系结构](docs/ARCHITECTURE.md)
- [指令集手册](docs/ISA.md)
- [汇编与 Loom 使用手册](docs/LANGUAGES.md)
- [Monitor OS 与原生应用](docs/OS.md)
- [验证记录与已知限制](docs/VERIFICATION.md)

## 仓库结构

- `src/logic.js` 到 `src/machine.js` 实现逻辑电路、ISA、硬件和 CPU。
- `src/assembler.js` 和 `src/compiler.js` 将源代码转成目标机器字。
- `src/os.js` 组装 ROM，`src/apps.js` 包含应用汇编源码。
- `src/controller.js` 管理浏览器时钟、断点和本地磁盘，`src/main.js` 把设备和观测状态接到界面。
- `test/` 覆盖逻辑电路、机器指令、系统程序和 Chromium 交互。

## 许可

项目源码采用 MIT。Vite 采用 MIT，Playwright 采用 Apache-2.0。界面自托管 Archivo、Inter 和 IBM Plex Mono，字体采用 SIL Open Font License 1.1。详见 [第三方许可](THIRD_PARTY.md) 和各依赖附带的许可文件。应用构建为静态站点。运行阶段无账户、外部 API 或后端服务依赖。
