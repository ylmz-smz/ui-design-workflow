# C 端 AI Web 原型参考

当当前页面首先要让用户对话、核对资料、委派任务或看成果时读本页。聊天页不默认做成工作台，任务页不把进度埋在聊天流里。

| 任务 | 可参考的真实页面 | 借什么 | 不照搬什么 |
| --- | --- | --- | --- |
| 开始提问、读答案并追问 | [ChatGPT：Chat](https://learn.chatgpt.com/docs/use-chatgpt) | 新会话突出输入；有内容后突出答案和下一次输入 | 空白页就塞满工具、模型和运行详情 |
| 阅读答案时核对来源 | [Perplexity：Answer Engine](https://www.perplexity.ai/hub) | 在相关结论旁放引用入口，让来源可辨认 | 给无需检索的闲聊硬加来源模块 |
| 围绕一批文件反复提问 | [NotebookLM：来源面板](https://support.google.com/gemininotebook/answer/16215270?co=GENIE.Platform%3DDesktop&hl=en) | 明示可选材料和本轮对话引用范围 | 只有一次上传时也做常驻材料侧栏 |
| 委派、等待、确认或接管任务 | [ChatGPT Work](https://learn.chatgpt.com/docs/get-started-with-work) / [Manus：接管](https://help.manus.im/en/articles/11711218-how-can-i-take-over-manus-browser-or-vs-code) | 区分运行中、待用户确认、完成；待确认时突出下一步，完成时突出成果 | 用虚构百分比或满屏日志代替状态；把接管按钮用于无需人工介入的流程 |
| 预览或局部修改成果 | [Claude Artifacts](https://claude.com/features/artifacts) | 单独给成果足够空间，同时保留对话上下文 | 给只需短答案的页面固定加预览栏 |
