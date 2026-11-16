# 包内工具箱

先确定本技能目录，以下 SKILL_ROOT 指实际安装或解压后的 ui-design-workflow 目录，不是项目目录。命令中的路径加引号。所有数据与执行脚本均在包内，不安装其他 Skill，不访问远端资料。

## 运行条件与完整性

- 规则阅读：只需支持技能的 AI 工具。
- 本地资料检索、设计建议和 token 导出：Python 3.10+，仅用标准库，无 pip 依赖。
- 浏览器检查与截图：Node.js 22+ 和本机 Chrome/Edge/Chromium，无 npm 包依赖。非常规浏览器路径通过 CHROME_PATH 指定。
- 被检查的应用仍需要它自己的技术栈、依赖与启动方式。包不会把任意项目变成无需依赖的应用。

```sh
python3 "$SKILL_ROOT/scripts/doctor.py"
```

doctor 检查包内文件、来源哈希、内部引用与基础工具。浏览器路径存在不证明能够启动，实际 audit 才验证运行权限。包校验失败时保留具体错误，不静默下载覆盖。

## 本地检索与设计建议

内置 UI UX Pro Max 的固定版本数据及原版标准库检索/生成程序，版权和原始文件保持不变。资料多为英文，先把中文任务转换成准确关键词；无结果应换关键词或说明缺少匹配，不能假装查到了。

```sh
python3 "$SKILL_ROOT/vendor/ui-ux-pro-max/scripts/search.py" "form error recovery" --domain ux --json
python3 "$SKILL_ROOT/vendor/ui-ux-pro-max/scripts/search.py" "composition reactivity computed" --stack vue --json
python3 "$SKILL_ROOT/vendor/ui-ux-pro-max/scripts/search.py" "coffee shop landing page" --design-system -f markdown
python3 "$SKILL_ROOT/vendor/ui-ux-pro-max/scripts/search.py" "coffee shop landing page" --design-system --tokens dtcg
```

工作台、后台和多步任务流优先查询 web 与 ux；设计建议生成器可能给出营销站的默认 Pattern，不能把它当作后台布局。

常用域：style、color、typography、google-fonts、icons、chart、product、web、landing、ux、gsap、react。技术栈与可用参数以程序 --help 为准。数据库包含原生平台资料，但本技能不因此声称具备原生平台实现与验证工具。

生成结果属于候选建议，不是批准的设计规范。技术栈查询同时读 [资料修正与边界](catalog-notes.md)，以项目真实版本和官方定义为准，不机械执行资料里的绝对化建议。现有项目只补缺口，不能用生成器覆盖品牌或已选组件。默认只打印；用户要求写入时明确 --output-dir，沿用项目路径，避免 --force 覆盖已定稿内容。--preview 可生成预览，使用项目无需联网的字体回退；未内置字体文件或线上素材。

## 浏览器检查

```sh
node "$SKILL_ROOT/scripts/browser-audit.mjs" --url http://127.0.0.1:5173 --out ./work/ui-audit --widths 390,1440
node "$SKILL_ROOT/scripts/browser-audit.mjs" --url http://127.0.0.1:5173 --out ./work/ui-audit-mobile --widths 390 --mobile
```

默认是桌面布局视口检查，可发现窄视口溢出；手机交付另运行 --mobile 模拟，检查实际布局视口与 viewport 声明。--mobile 截取可见视口，默认模式截取整页。两者都不能替代真机测试。

目标可为 http、https 或 file URL。脚本使用独立临时浏览器资料，不读取个人登录；只访问给定页面、检查初始渲染、生成各宽度截图和 report.json，不点击、提交或修改业务数据。应用自己的页面脚本仍会正常执行。需要登录时不能把登录页当目标页面验收，应使用已授权的现有浏览器工具实际走查。

自动规则：页面语言与标题、重复 id、操作控件名称、输入标签、图片 alt 与加载、页面横向溢出、小触控目标；手机模式另检查布局视口，另报告运行时异常与主页面 HTTP 错误状态。采用启发式名称判断，不实现全部无障碍名称算法；小目标仅是待确认警告。默认 390/1440 可按交付要求指定。

退出码：0 表示执行完成且未发现 error；1 表示发现 error；2 表示参数、页面加载或浏览器执行失败。warning 和 notVerified 始终需要继续判断；退出码 0 不代表整体验收通过。默认整页截图高度上限 16000px，手机模式只截取可见视口；截断会写入报告。敏感页面的 URL、截图和错误可能出现在本地报告，交付前按项目要求处理。

缺少运行权限或工具时，报告缺口并使用已有获准能力完成可做的检查，不新增自动安装步骤。截图要实际查看，不能仅凭文件生成声称视觉通过。

## 复验与维护

```sh
python3 "$SKILL_ROOT/scripts/doctor.py" --verify-only
python3 -m unittest discover -s "$SKILL_ROOT/tests" -p 'test_*.py'
node --test "$SKILL_ROOT/tests/browser.test.mjs"
```

浏览器测试在没有浏览器时明确跳过，不能算通过。测试自建本地页面，不依赖外网服务。源版本和逐文件哈希在 vendor/manifest.json；更新方法见 sources.md。上游原始快照用于资料溯源，不执行其中依赖其他工具的工作流。
