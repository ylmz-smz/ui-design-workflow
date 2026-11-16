# 安装与验证

本包只注册 ui-design-workflow 这一个技能。保留完整目录，不把 vendor 内资料另行安装为技能。

1. 解压发布包，得到 ui-design-workflow 目录。
2. 将整个目录放入所用工具的技能目录。Codex 通常为 $CODEX_HOME/skills 或 ~/.codex/skills；其他工具使用各自支持的技能位置。已有同名旧版时先备份，替换整个目录，避免新旧文件混杂。
3. 按客户端要求重新加载技能或开启新会话，使用 $ui-design-workflow 指定任务。

不需要安装其他 Skill、npm 包或 Python 包。规则与知识资料已打包；执行本地检索需要 Python 3.10+，执行包内截图与检查需要 Node.js 22+ 和 Chrome/Edge/Chromium。项目自身仍按其技术栈启动。

首次使用可让助手执行 scripts/doctor.py，检查包完整性与本机基础工具。完整命令见 references/toolbox.md。没有浏览器权限时不能宣称完成浏览器检查。

例：

- 使用 $ui-design-workflow，先为内部工单工作台比较可行方向，暂不写应用代码。
- 使用 $ui-design-workflow，修复已有表格在手机上的溢出，保留组件、接口和当前风格。
- 使用 $ui-design-workflow，只读检查这个页面，输出证据和未验证项，不修改源码。

维护时运行 tests 中的检索、完整性和浏览器测试。上游版本固定在 vendor/manifest.json，不会自动覆盖或联网更新。升级需要检查差异、回归并重新打包。
