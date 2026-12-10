# 点饼点酱工程约定

- 项目交付微信原生小程序交互原型及同源离线预览。范围和试用方法见 README，首版计划在 docs/superpowers/plans。
- 数据与偏好规则位于 miniprogram/core，以 TypeScript 实现。微信 API 由 miniprogram/pages/main/controller.js 调用，供首页、结果页、菜品详情、完整菜谱和外卖页面复用。浏览器适配层在 scripts/preview-shell.html。保持模型不依赖微信和浏览器 API。
- 新增菜品时给出对应的本地配图、风味简介、示例配料、类型、时段、菜系与口味。抽选、收藏再抽、菜库搜索和历史复选须经过同一忌口与黑名单判定。冲突菜保留历史和清单中的查看入口，并在备料标记对应食材。喜欢、想吃清单和黑名单分别按菜品稳定 ID 保存。
- 小程序随包菜库与扩展目录分开放置。扩展菜谱和素材位于 `data/catalog/`，浏览器离线预览和后台种子共用全量目录。菜谱记录逐道出处、授权和改编说明，配图保留独立出处。新增主类追加在已有索引之后。
- 修改完整菜谱时，保留 `miniprogram/core/recipes.ts` 和 `recipe-additions.ts` 中备料项目的固定标识。步骤通过这些标识引用用量，替代项注明适用的忌口标签。
- 页面可调整文案集中到 `miniprogram/core/ui-copy.ts`。HTTP 预览使用 `preview/ui-config.json` 覆盖，筛选标识、动作和路由仍由业务模型维护。
- 头像页及可下载图片在 `miniprogram/subpackages/avatars/`，原生和浏览器共用 `miniprogram/shared/avatar-gallery.wxml`。
- 京东云 MySQL 配置在 `deploy/mysql/compose.yaml`。使用独立 Compose 项目及持久化卷。按 `docs/京东云Docker部署记录.md` 初始化种子并核实健康状态，凭据只存主机。
- 界面、错误信息、注释和交付文档使用中文。行为或启动方式变更时同步更新 README。
- 无 npm 安装步骤。执行 python3 scripts/build-preview.py 进行严格类型检查并再生成 preview/index.html。不要手改生成产物。
- 运行 node --test tests/recommendations.test.cjs 验证口味推荐、忌口过滤及菜谱和外卖分支。
- 扩展目录改动后运行 node --test tests/catalog-scale.test.cjs tests/catalog-cache.test.cjs，验证全量、去重、来源、离线打开与小程序目录缓存。
- 首页口味卡、菜品库列表、历史和清单、设置按钮组都由各自的布局容器管理间距。弹层标题和关闭按钮位于滚动正文之外。修改版面后先生成预览，再运行 node --test tests/page-layout.test.cjs。
- 新增或修改小程序页面时，使用业务类显式覆盖微信 v2 原生按钮的默认宽度和居中外边距。以容器分配等宽或整行按钮，以固定尺寸布置图标按钮。同行的可变文案预留收缩空间，按钮内用 `text` 承载可换行标签。用 320 px 窄屏、长文案和真实微信模拟器检查遮挡、裁切、横向滚动与点击区，并把新路由纳入布局回归。
- 所有页面和弹层的响应式字号、页面边距、内容间距和最小点击尺寸集中维护在 `miniprogram/shared/responsive.wxss`。页面样式使用变量。窄屏、常见宽度和大屏分档设置标题字号，短屏优先减少空隙，正文和操作点击区保留可读、可点尺寸。验证时包含 320×504 的短窄屏和横向短屏。
- 启动方式为微信开发者工具导入根目录，或用浏览器打开 preview/index.html；本地服务命令见 README。回归至少覆盖抽选、收藏、跨页面修改忌口、已收藏菜冲突、主题切换及持久化。
- 菜谱后台在 backend，使用 Django 5.2。管理员的草稿与发布快照保存在独立字段，公开目录只从发布指针读取，后台改动须覆盖权限、下架和兼容。小程序通过 online-catalog 校验统一目录后更新，本机旧数据须可回退。
- 后端本地可用 SQLite，运行 `python backend/manage.py test catalog`。普通后端用 `deploy/backend/compose.yaml`，生产服务叠加 `compose.prod.yaml`。开发版和体验版读普通目录，正式版读 `/prod/` 下的生产目录。两个环境各有后台、MySQL 逻辑库和图片卷。部署和回退见 `docs/微信小程序首发图文手册.md`。
