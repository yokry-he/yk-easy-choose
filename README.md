# 点饼点酱

点饼点酱是一款个人选菜和菜谱微信小程序。首页、菜品库、历史和清单、我的共用一份本机状态。小程序随包提供 61 道完整菜谱。浏览器离线预览和后台种子收录 560 份完整菜谱，包括 528 道菜品与甜点、32 份饮品，覆盖 13 个主类。酸辣粉、麻婆豆腐和回锅肉在开发环境另有按平台展示的模拟外卖门店。

正式版、生产分支的构建和浏览器 `/prod/` 预览会对“点外卖”和“查附近商家”显示“外卖与附近商家暂未开放”。既有的外卖用餐记录仍可查看。两个分支在 `miniprogram/runtime-config.js` 中使用不同的 `productionBuild` 值，控制客户端接口和模拟外卖。

[微信小程序头像（144 × 144 PNG）](miniprogram/assets/wechat-avatar-144.png)

## 打开原型

- 浏览器体验：直接用浏览器打开 `preview/index.html`。文件包含完整菜谱目录、配图、样式和逻辑，也可以离线使用。
- 本地在线预览：在项目根目录运行 `python3 scripts/serve-preview.py`。普通目录用 [本地普通预览](http://127.0.0.1:8765/)，生产目录用 [本地生产预览](http://127.0.0.1:8765/prod/)。端口被占用时可传 `--port 8766`。两条路径分别读取对应的线上发布目录。
- 微信开发者工具：导入含 `project.config.json` 的项目根目录，选择小程序并编译。项目已配置微信公众平台对应的 AppID，使用内置 TypeScript 编译插件，无需安装 npm 依赖。使用具有开发权限的微信账号扫码登录后，可预览或上传开发版。体验版、备案、正式发布和回退步骤见[首发图文手册](docs/微信小程序首发图文手册.md)。

## 体验路径

首页有「双侠蘸饼」「满桌家常菜」「酸甜麻辣」「照菜谱备料」和「想吃清单」五张横幅。左右一直露出相邻图片，点击侧图或左右滑动即可首尾衔接。浏览器也支持方向键切换。

1. 首页可勾选口味和食物类型，点“确定”后看结果，也可点“随机抽一道”直接按当前条件抽菜。类型默认单选，先展示六个常用类型。展开后可按大类和对应子类筛选。“多选”模式下类型任一匹配，口味仍需同时匹配，全局忌口始终生效。“不限”清除所选类型。点两侧菜图或左右滑动切换，点当前主图或菜名查看详情。
2. 菜品详情展示风味简介、菜系、适合时段、示例配料和涉及的忌口项。有完整菜谱时显示份量、用时和每份估算热量。点“查看完整菜谱”或在结果页点“自己做”，会进入独立的菜谱页查看食材用量、步骤、注意事项和小技巧。没有完整菜谱时，可尝试“换一道有菜谱的”，继续沿用当前条件。在开发环境，点“点外卖”或“查附近商家”会进入同一个独立页面。平台门店和附近商家的示例由后台发布，带有演示提示。没有平台门店时，可复制当前菜名后去平台搜索。菜谱和外卖页都按进入顺序返回上一页。
3. 点“这顿自己做”或开发环境中的“这顿点外卖”后，结果页显示“这顿已选”并新增一条历史。浏览、换菜和加入清单不会写入历史。点“修改这顿”并重新确认会更新原记录。也可继续看菜谱或外卖门店，再回首页。
4. 菜品库详情的“这顿考虑它”，以及“历史和清单”的“再吃一次”和“从清单里抽一个”都进入同一个结果页。想吃清单、历史记录和黑名单沿用菜品库的缩略图。点图放大，点菜名查看详情，配图加载失败时显示分类图标。滚动时标题和切换栏保持可见，每次从本机追加最多 36 条记录。菜品库的列表和大卡片、想吃清单、历史记录都可用“拉黑”将菜品加入黑名单，菜品详情和完整菜谱也有加入入口。拉黑后，菜品只出现在“历史和清单 → 黑名单”中，并从推荐、抽选、菜品库、想吃清单和历史列表中排除。原有清单和历史记录保存在本机，在黑名单中移出菜品后恢复显示。
5. 菜品库的单行工具栏固定在顶部。可搜索菜名、食材或菜系，点爱心只看喜欢，点“筛选”调整条件，点右侧视图图标在列表和大卡片间切换。筛选按钮显示已选条件数，切换视图会记住显示方式，并保留搜索和筛选。品牌标题和结果数量固定在工具栏上方，列表铺到底部导航栏。列表显示缩略图，大卡片显示横向大图和风味简介。两种样式都可点图放大、点菜名查看详情、喜欢和加入想吃清单。上滑接近菜品区域末尾时，通过分页接口加载下一批，断网时从本机目录追加。在“我的 → 我的忌口”可以勾选预设食材，也可以填写自定义食材并选择分类。拿不准时保留默认的“其他”。点已添加的食材名称可以改分类，点旁边的 × 即可移除。自定义项和分类保存在本机，匹配按已有食材名称进行。忌口冲突的菜品从推荐、抽选和菜品库排除，仍可从清单或历史打开完整菜谱并查看标识。清单和历史里的冲突菜不能再次确认选餐。
6. 在“我的”页面的“外观主题”直接点选跟随系统、浅色、深色、花椒红、青瓷绿或夜市蓝。主题即时应用到所有页面和弹层，并保存在当前设备。在“关于小程序”可查看作者、复制反馈邮箱、阅读免责声明、核对版本或清除本机数据。
7. 点“我的饭桌”横幅左侧头像，可选青衣侠客或杏粉女侠。首次使用显示青衣侠客，选择保存在本机。这个操作只更换小程序内的形象。
8. 在“我的 → 头像”查看十二张头像，情侣头像按款式成对展示。按图片上的“保存到相册”，再到微信个人资料里选择照片。离线浏览器预览提供“下载图片”。

原型使用 25 项可选忌口。筛选结合已收录的菜谱标签和食材名称，备料清单会标出匹配的食材和调料，无法仅从调料名称确定的成分显示“核对配料”。附近商家无发布记录时显示暂无数据。实时门店、库存、价格和定位需要接入有授权的服务。

### 备料与份量

- 完整菜谱支持 1–8 人份。食材和调料的定量项按基准配方换算，步骤可引用同一份用量。原方的适量、用量区间、火候和计时保留在备料或步骤中，引用的实作用时可从菜谱出处核对。有可核验资料的菜谱显示每份热量估算，缺少成品配图的菜谱标注所用分类示意图。
- 用克或千克计量的常见食材会在人份换算后补上个、根、瓣、朵、节、棵或只等约数。番茄鸡蛋盖饭的 150 克鸡蛋液约为 3 个，360 克番茄约为 3 个。约数按半件取整，用于备料。实际重量随大小、品种及去皮去骨情况变化。[USDA SR28 食材份量表](https://fdc.nal.usda.gov/download-datasets/) · [整根玉米采购参考](https://foodbuyingguide.fns.usda.gov/files/Reports/USDA_FBG_Section2_VegetablesYieldTable.pdf#page=19) · [鸡肉部位采购参考](https://foodbuyingguide.fns.usda.gov/files/Reports/USDA_FBG_Section1_MeatsAndMeatAlternatesYieldTable.pdf#page=24)
- 虾、豆腐、吐司等商品按原方明确注明的单件净重换算，例如 `豆腐（每块净重 300 克）`。原方的适量说明、已有数量和规格不明的食材沿用原用量。
- 本地常见蔬菜和部分鸡肉部位采用对应规格的参考重量。[长茄子](https://restaurant.eatsmart.gov.hk/files/pdf/cooksmart23.pdf#page=23) · [莴笋](https://m.xiachufang.com/recipe/107527699/) · [茭白](https://www.tcdares.gov.tw/ws.php?id=1753&print=Y) · [长葱](https://enavi-test.ebase-jp.com/catalog/DispDetailShareItem.do?param=UIPLQFNLTFQFUBLJLMLMVHUPTGPNOGULNGNGVCOBWAUHYNNHNLPEPLPBQCYMQBWJVALPOALMXMRLLNMD) · [红葱头](https://www.aprifel.com/en/nutritional-sheet/shallot/) · [莲藕](https://recipin.jp/zh/recipes/renkon-hasami) · [娃娃菜](https://m.yuxi.gov.cn/u/cms/yxszfxxgk/202407/18093154r7dw.pdf#page=5) · [鸡翅中](https://guangxi.chinatax.gov.cn/nanning/tzgg/xjtzgg/202402/P020240204518843252175.pdf#page=10) · [鸡翅根](https://jyj.nantong.gov.cn/ntsjyj/upload/9958eb93-541c-4e86-a192-5f8774a2f58f.pdf#page=12)
- 备料清单分食材、调料和厨具。可标记已备、筛选未备、选择可用替代项或省略可选项目。增加份量时，只有现有备量可能不足的勾选会显示“待核对”。从结果页打开时，备料进度按本次选餐保存在本机。从菜品库或直接打开的菜谱各有一份独立草稿。
- 替代项也应用全局忌口。酸辣粉以无调味米醋替换陈醋，麻婆豆腐可换成猪肉末，回锅肉可用韭葱。参考用量按本项目原方估算。[黑醋替换参考](https://thewoksoflife.com/chinese-black-vinegar/) · [麻婆豆腐用料参考](https://thewoksoflife.com/ma-po-tofu-real-deal/) · [回锅肉用料参考](https://thewoksoflife.com/twice-cooked-pork/) · [肉末中心温度参考](https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures)

## 页面文案配置

默认文案见 `miniprogram/core/ui-copy.ts`。有线上目录时优先使用后台发布的 `uiConfig`。本地静态服务没有连接目录时，修改 `preview/ui-config.json` 并刷新即可查看效果。下面的配置会覆盖首页标题、确认按钮、菜品库名称以及两个筛选标签。

```json
{
  "text": { "homeTitle": "今天想吃什么？", "homeConfirm": "看看推荐", "navLibrary": "找菜" },
  "tastes": { "辣": "想吃辣" },
  "types": { "饭类": "米饭主食" }
}
```

`text` 覆盖标题、按钮、提示和空状态等文案。`tastes` 与 `types` 的键是筛选标识，值是展示名称。部分配置逐项合入默认值。空值、无关字段或过长的短标签会回退。直接打开单文件预览会使用生成时嵌入的文案。线上文案和菜谱由管理后台发布后通过同一个目录接口提供。

## Web 管理后台和线上目录

管理后台入口为 `/admin/`。在「菜品菜谱」编辑名称、口味、类型、配图和配方，保存后打开「预览与发布」，可按人份核对用量。选「发布此草稿」后进入线上目录。「页面文案」沿用本节的三个配置分组，也支持预览、发布和版本回退。三个配方字段使用界面示例对应的 JSON 结构。

| 页面数据 | 读取位置 |
| --- | --- |
| 首页推荐、搜索与筛选、菜品和菜谱详情 | 目录接口的 `foods`、`recipes` 和 `uiConfig`，推荐和忌口匹配在客户端计算 |
| 外卖平台和附近的示例门店 | `recipes[].shops` 与可选的 `foods[].nearbyShops`，在「菜品菜谱」编辑后发布。旧快照缺少附近字段时按空列表处理 |
| 页面文案、作者和反馈信息 | 后台 `uiConfig.text`，未配置项使用随包文案。头像分包直达时也加载同一接口 |
| 历史、想吃清单、喜欢、黑名单、忌口、主题、头像选择与备料 | 本机保存。历史、清单和黑名单引用当前目录的菜品 ID，已下架记录仍可作为历史保留 |
| 图标、横幅和头像素材 | 随包内置图标和默认横幅，其余高清素材通过 `/app-media/v1/` 按需加载。已发布菜谱的配图地址来自目录接口 |

目录刷新不会清空人份及勾选。直达菜谱时，首次成功联网后会用发布配方替换离线配方。已经开始备料的在线配方会在重新打开菜谱后切换版本。普通和生产网页预览分开缓存。单文件离线预览可独立打开。

小程序通过 `miniprogram/runtime-config.js` 选择接口。生产构建的开发版、体验版和正式版均使用 `/prod/api/v1/` 读取目录和登录。普通构建的开发版和体验版使用 `/api/v1/`，正式版使用生产接口。同一个 AppID 需登记 `https://yokry.com` 为 `request` 合法域名。首次联网前使用随包菜库，网络异常沿用同一接口最近一次完整校验的快照。大目录分块缓存，写入中断时保留上次有效版本。首页推荐与菜品库复用同一目录，草稿只在各自后台可见。生产部署和回退见[首发图文手册](docs/微信小程序首发图文手册.md)。

菜品库分页读取同一挂载路径下的 `GET /api/v1/catalog/page/`。首批从已校验快照显示，后续每批最多 36 条。全量目录用响应头 `X-Catalog-Pagination: 1` 声明分页支持。客户端收到该响应头后才请求分页。常规分页从 `offset=0` 开始，按 `nextOffset` 继续。客户端应用本机搜索、喜欢和忌口后，也可用 `version` 和 `positions` 读取指定菜品，`positions` 为公开目录中递增、唯一的零基位置。响应包含 `schemaVersion`、`version`、`foods`、`total` 和 `nextOffset`，不会携带完整做法。参数无效返回 `400`，版本失效返回 `409`。旧版后台、分页路由暂缺或网络异常时，客户端继续从可用快照分批显示。旧版首页推荐和完整菜谱仍可使用原有全量接口。

2026 年 12 月 11 日，普通和生产目录均已发布 560 份完整菜谱。新增的 499 道保留独立配图、原文出处及许可，原有发布内容和文案沿用各环境原记录。[发布验证和批次回退](docs/2026-12-11-560份菜谱发布预演.md#正式发布记录)

## 微信登录和定位权限

小程序「我的」提供微信登录和退出。后端通过微信 OpenID 识别账号，首次成功登录时建立资料记录。用户可以在「我的」选择头像、填写昵称，保存后会在「我的」显示。客户端只持久化会话令牌，资料由后端读取。喜欢、想吃清单、黑名单、历史和忌口依然保存在本机。

- Django 使用 `YK_WECHAT_APP_ID` 与 `YK_WECHAT_APP_SECRET` 开启登录。主机可用 `YK_WECHAT_APP_SECRET_FILE` 指向已有密钥文件。两个环境的会话使用各自的 Django 会话表和客户端存储键。未配置凭据时只关闭登录接口，公共菜品目录可照常读取。
- 定位用于计划中的真实附近商家查询。当前外卖门店为示例，生产入口仍显示暂未开放。权限用途、申请材料和真机验收步骤见[微信首发手册](docs/微信小程序首发图文手册.md#微信登录与附近商家权限)。

## 开发与验证

- `miniprogram/core/recipes.ts` 汇总各个 `recipe-*.ts` 模块。`miniprogram/core/catalog.ts` 将详细配方合入同名菜品。`miniprogram/core/model.ts` 统一处理忌口和页面状态。
- `miniprogram/core/preparation.ts` 处理备料换算、勾选、替换和省略，`miniprogram/core/ingredient-counts.ts` 维护单件参考重量及数量显示。步骤以备料项目的固定标识引用用量，同一食材的用量只维护一次。
- `miniprogram/pages/main/`、`miniprogram/pages/recommend/`、`miniprogram/pages/dish/`、`miniprogram/pages/recipe/`、`miniprogram/pages/delivery/` 分别提供首页、结果页、菜品详情、菜谱和外卖入口。各入口共用模板和样式。浏览器预览复用原生模板、样式和 TypeScript 逻辑。
- `miniprogram/core/themes.ts` 集中定义主题色板及跟随系统的规则，首页、独立路由、头像分包和离线预览共用。
- 高清头像为 512 × 512 JPG，保存在 `data/app-media/avatars/`，小程序打开头像分包时按需加载。保存到相册使用已配置的 `request` 域名。断网时保留随包菜谱正文，加载失败的图片显示占位。浏览器预览内嵌原始图片，可离线浏览和下载。
- 首页初始化和偏好恢复兼容缺少 `Array.prototype.flatMap` 与 `Object.fromEntries` 的微信运行环境。发布前在 iPhone 上关闭小程序后重新从体验码启动，分别检查联网和断网时的首页。
- 扩展菜谱和配图在 [data/catalog](data/catalog/README.md)。浏览器离线版和后台导入共用这一目录，来源及许可按菜谱保存。
- 更改源码后运行 `python3 scripts/build-preview.py`。需要 Python 3 和可在 PATH 找到的 TypeScript 编译器 `tsc`。生成器先执行严格类型检查，再写入单文件预览。
- 小程序和浏览器预览共用 `miniprogram/shared/responsive.wxss` 中的字号、边距、页面间距及点击尺寸。微信原生顶部栏随四个主栏目更新名称，页面内仍显示带头像的品牌标题。
- 运行 `node --test tests/recommendations.test.cjs` 验证口味匹配、旧忌口和清单数据、菜谱与外卖分支。浏览器回归还覆盖轮播过渡、左右滑动、弹层和不同宽度。微信端在开发者工具和手机上验证触摸、动画、底部安全区与长菜谱滚动。
- 生成预览后运行 `node --test tests/page-layout.test.cjs`。测试在无头 Chrome 中模拟微信 v2 按钮默认尺寸，覆盖首页、栏目、结果、详情、菜谱、外卖和头像页面，检查窄屏、短屏及桌面深浅主题下的控件边界、长文案、空态、弹层与点击区。原生渲染还需在微信开发者工具复验。macOS 默认使用系统安装的 Google Chrome，其他环境可用 `CHROME_BIN` 指定 Chromium 或 Chrome 的位置。
- 运行 `node --test tests/catalog-scale.test.cjs tests/catalog-cache.test.cjs` 验证全量种子的数量、重名、出处、首包隔离和缓存恢复。
- 独立 MySQL 服务定义在 `deploy/mysql/compose.yaml`。`python3 scripts/export-mysql-seed.py` 导出用于初始化的 SQL 快照。京东云部署和接下来的工程分工见 [京东云 Docker 部署记录](docs/京东云Docker部署记录.md)。
- 后台源码在 `backend/`。本地开发可在 Python 3.12 环境安装 `backend/requirements.txt` 中的依赖，执行 `python backend/manage.py migrate` 和 `YK_DEBUG=1 python backend/manage.py runserver`。开发默认使用 SQLite，生产使用 MySQL 作为主库、PostgreSQL 作为备库。运行 `python backend/manage.py test catalog` 验证上传、发布、回退、公开读取及复制边界。
- 界面功能图标取自 Lucide，授权文件见 `miniprogram/assets/LICENSE-lucide.txt`。品牌头像由 ImageGen 生成，描绘一位 Q 版古装侠客咬下一口刚蘸酱的葱饼。菜谱内可查看作者、图片许可及数据来源。照片经过缩放和显示裁切。
  - 首页横幅由 ImageGen 生成。默认横幅随包，另外四张由 `data/app-media/assets/` 提供。原餐桌示意图 `taste-table.jpg` 供既有菜谱目录引用。
  - “我的饭桌”的 `profile-banner.jpg` 延续双人头像画风。横幅上的两张个人形象使用同系列的单人图。
  - 随包 61 道示例菜的配图由 ImageGen 按单道菜的品类和主要食材生成，菜谱详情标为成品示意。酸辣粉、麻婆豆腐和回锅肉使用横向封面，构图居中并保留完整碗盘，适合菜品库大卡片和方形缩略图。
  - 旧线上目录和缓存识别到这三道菜的首发图片地址时，新客户端加载横向封面。首发照片保存在 `data/catalog/assets/`，供旧版目录继续引用。
  - 首发酸辣粉照片，Ccxk68，CC BY-SA 4.0。 [原图](https://commons.wikimedia.org/wiki/File:Suanlafen.jpg) · [许可](https://creativecommons.org/licenses/by-sa/4.0/)
  - 首发麻婆豆腐照片，Sichuanfoodlover，CC BY-SA 4.0。 [原图](https://commons.wikimedia.org/wiki/File:Authentic_Mapo_Tofu.jpg) · [许可](https://creativecommons.org/licenses/by-sa/4.0/)
  - 首发回锅肉照片，Huangdan2060，CC BY 3.0。 [原图](https://commons.wikimedia.org/wiki/File:Hunan_cuisine,_twice-cooked_pork.jpg) · [许可](https://creativecommons.org/licenses/by/3.0/)
