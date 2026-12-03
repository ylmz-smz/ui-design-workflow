# 管理后台原型参考

当当前页面首先要查找、管理或批量处理记录时读本页。按首要任务选一行，不把后台风格套到整个产品。这里的产品是可借鉴的案例，不是排名、组件依赖或品牌模板。

| 任务 | 可参考的真实页面 | 借什么 | 不照搬什么 |
| --- | --- | --- | --- |
| 查订单、筛选、批量处理 | [Shopify Admin：Index table](https://shopify.dev/docs/api/app-home/latest/patterns/compositions/index-table) | 搜索与筛选组织、选中行后显示选中数量和批量操作 | 品牌配色；在没有批量任务时强加多选 |
| 连续处理工单、审批或待办 | [Linear：任务列表与导航](https://linear.app/now/how-we-redesigned-the-linear-ui) | 弱化导航，让任务标题、状态与下一步易扫读 | 暗色主题；在低频任务里盲目提高密度 |
| 查用户、权限或多字段记录 | [Ant Design Pro：ProTable](https://next-procomponents.ant.design/en-US/components/table/) | 区分查询条件、表格工具栏和单行操作 | 没有业务理由的大查询区和功能入口 |
| 核对账单、支付或对账 | [Stripe：Dashboard 导航与交易](https://docs.stripe.com/dashboard/basics) | 金额、状态、时间与交易详情的层级 | 用一排 KPI 卡代替交易列表与详情 |
| 管理项目、环境或设置 | [Vercel Geist](https://vercel.com/geist/introduction) / [shadcn Dashboard](https://ui.shadcn.com/blocks) | 清楚的设置分区；需要时借侧栏和数据表骨架 | 仅因为是控制台就放指标卡或复制品牌 |
| 切换记录视图或看核心趋势 | [Attio：表视图](https://attio.com/help/reference/managing-your-data/views/create-and-manage-table-views) / [Plausible 演示](https://plausible.io/plausible.io) | 记录管理借字段、筛选和视图；轻量分析借主趋势与关键指标 | 把 CRM 流程和分析看板混在同一屏 |
