# HowToCook 菜谱来源

`howtocook.json` 取自 [HowToCook 固定提交 58c1b9a](https://github.com/Anduin2017/HowToCook/tree/58c1b9af7900a9489c340bca39ef94a9a62314b1)，来源仓库的授权文件为 [Unlicense](https://github.com/Anduin2017/HowToCook/blob/58c1b9af7900a9489c340bca39ef94a9a62314b1/LICENSE)。每条菜谱的 `source` 保存该道菜的固定版本链接、授权及改编说明。配图链接和授权单独记录。来源仓库内可直接对应的成品图片缩小为本地图，缺图时沿用项目相应分类的成品示意。

整理时排除调味料、半成品、通用技巧、已有菜品的别名和做法近似的条目。原方的用量区间和适量作为备料提示保留。原方没给实际人数时按一批显示。热量字段沿用目录结构，页面将未经核验的每份热量标为未提供。

人工复核的备料和步骤放在 [导入修订表](../../scripts/howtocook-reviewed.json)。导入时按稳定菜品 ID 应用。修订包括公式误读、油量串到酱油或蚝油、调料分组和原方备注中的烹饪时长。引用其他做法时，在对应菜谱列出参考链接和适用条件。

河南蒸面条与蒸卤面都以两次蒸制和拌汁为主，收录有原方配图的一道。原方黄油煎虾以生抽、米酒和黑胡椒收汁，展示为「黑椒黄油煎虾」，与白葡萄酒、蒜和柠檬调味的「蒜香黄油虾」各自保留。白灼按实际步骤归类，水焯菜心归入煮烫，原方白灼虾盖锅焖熟归入炖焖。两道鱼类的解冻、腌制或煮制说明已按 [FDA 海鲜处理指南](https://www.fda.gov/food/buy-store-serve-safe-food/selecting-and-serving-fresh-and-frozen-seafood-safely) 更新，逐菜保留改编记录。

需要重新整理快照时，先获取对应提交的归档及仅包含随包 61 道菜的 JSON。图像转换脚本使用 Python 3 和 Pillow，普通应用构建直接读取已整理的数据和图片。

```sh
python3 scripts/import-howtocook.py \
  /path/to/HowToCook-58c1b9af7900a9489c340bca39ef94a9a62314b1 \
  /path/to/starter-catalog.json data/catalog/howtocook.json
```
