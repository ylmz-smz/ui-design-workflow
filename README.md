# UI Design Workflow

一个自包含的 Web UI 设计与验证 Skill，覆盖新产品探索、已有产品改版和交付检查。只需安装这一个技能；规则、本地资料、检索与生成程序、浏览器检查脚本均包含在仓库中。

当前工作版 **0.3.0-local.design**，保留 0.2.0 发布包。工作版包含[项目设计规范与六套官方依据](DESIGN.md)、[CSS 变量](assets/tokens.css)和[可直接打开的检查报告示例](tests/fixtures/report.html)。

## 安装

- 当前工作版使用完整仓库或同版本安装包。[旧版安装包](dist/ui-design-workflow-v0.2.0.zip) 不含本次设计规范与截图复验流程。
- 按 [安装说明](INSTALL.md) 将整个目录放入工具支持的技能目录。Codex 用户目录为 `~/.agents/skills`，项目目录为 `.agents/skills`。已有同名安装时先备份，避免覆盖本地修改。

安装后重新加载技能或开启新会话，通过 `$ui-design-workflow` 加任务描述使用。无需安装其他设计 Skill，也无需安装 npm/pip 包。

运行本地检索需要 Python 3.10+；浏览器检查需要 Node.js 22+ 和 Chrome、Edge 或 Chromium。被检查的项目仍需按自身技术栈运行。

## 日常怎么说

不需要先掌握设计术语，可以直接描述任务或感受：

- `使用 $ui-design-workflow，为内部工单工作台出 2–3 张 UI 原型图，等我选定，不写代码。` 当前仓库草稿支持 [原型图路线](references/prototype.md)，未纳入既有 0.2.0 安装包。
- `使用 $ui-design-workflow，为内部工单工作台比较几个结构方向，先给方案，不写应用代码。`
- `使用 $ui-design-workflow，这个页面的顶部筛选区让我觉得不好看，但我说不清原因。先查看页面并解释可能的问题，再给两到三个局部视觉方案供我比较；保留功能和其他区域，等我选定后再修改。`
- `使用 $ui-design-workflow，修复已有表格在手机上的溢出，保留组件、接口和当前风格。`
- `使用 $ui-design-workflow，按项目已有主题和组件整理根目录 DESIGN.md，统一按钮尺寸，实际查看桌面和移动截图并修复问题。`
- `使用 $ui-design-workflow，只读检查这个页面，列出具体问题、检查证据和未验证项，不改源码。`

只有模糊感受时，提供可访问的页面或截图，指出大概区域即可。Skill 负责把感受转换成可讨论的设计判断。当前使用自然语言选路线，没有单独注册 `/audit`、`/polish` 等命令。

## 包内能力

| 能力 | 内容 |
| --- | --- |
| 工作流 | 原型图、新建、改版、交付检查，按任务加载 |
| 设计规则 | 视觉、排版、密度、文案、组件工艺、动效、交互与交接 |
| 本地资料 | 固定版本的风格、配色、字体、UX、图表及技术栈资料 |
| 检索和生成 | 离线检索、设计建议、token 导出、预览生成 |
| 检查 | 包完整性、基础环境、浏览器截图、手机布局模拟和启发式 DOM 检查 |
| 维护 | 来源与许可、逐文件哈希、回归测试和行为评估场景 |

完整运行命令见 [工具箱](references/toolbox.md)，运行入口与范围见 [SKILL.md](SKILL.md)。

## 本地检查

在仓库根目录运行：

```sh
python3 -B scripts/doctor.py
python3 -B -m unittest discover -s tests -p 'test_*.py'
node --test tests/browser.test.mjs
```

浏览器检查示例：

```sh
node scripts/browser-audit.mjs --url http://127.0.0.1:5173 --out ./work/ui-audit --widths 390,1440
node scripts/browser-audit.mjs --url http://127.0.0.1:5173 --out ./work/ui-audit-mobile --widths 390 --mobile
```

默认模式检查窄桌面布局视口，手机交付应另跑 `--mobile`。脚本使用独立浏览器资料，不继承个人登录，不点击或提交业务操作。没有浏览器时测试会明确跳过，不能把跳过视为通过。

## 更新与来源

- 维护方法：[来源与迭代](references/sources.md)。
- 第三方许可：[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
- 固定来源版本及文件哈希：[vendor/manifest.json](vendor/manifest.json)。
- 已执行验证：[VERIFICATION.md](VERIFICATION.md)。
- 已知资料取舍：[catalog-notes.md](references/catalog-notes.md)。

上游资料不会在普通 UI 任务中自动下载覆盖；升级时先检查差异、运行回归，再更新版本及安装包。

## 验证边界

自动扫描采用启发式规则，不能替代业务验收、完整无障碍测试、真实中文输入法、真实读屏或真机验证。本版主要覆盖 Web UI，不承诺包含原版设计工具的全部平台服务或素材流水线。
