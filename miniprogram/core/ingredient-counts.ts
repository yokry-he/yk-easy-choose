import type { PreparationItem } from './recipes'
import { flatMap } from './collections'

type CountReference = { grams: number, unit: string }

// 单件参考克数。SR28 编号对应 USDA 份量数据，其他来源见 README。
// 只匹配明确的食材形态，同名的酱汁、罐头、干制品和混合料保留原方用量。
const references: [string[], number, string][] = [
  [['鸡蛋', '鸡蛋液', '全蛋', '全蛋液', '去壳鸡蛋', '鸡蛋去壳', '鸡蛋(去壳计重)'], 50, '个'], // SR28 01123
  [['鸭蛋', '鲜鸭蛋'], 70, '个'], // SR28 01138
  [['鹌鹑蛋', '鲜鹌鹑蛋'], 9, '个'], // SR28 01140
  [['番茄', '西红柿', '新鲜番茄', '新鲜西红柿'], 123, '个'], // SR28 11529，中等
  [['圣女果', '小番茄', '樱桃番茄', '樱桃西红柿'], 17, '个'], // SR28 11529，樱桃番茄
  [['土豆', '马铃薯', '去皮土豆', '土豆(去皮并切片)', '土豆(去皮并切成 1.5 厘米的骰子)', '土豆(切丁)'], 213, '个'], // SR28 11352
  [['洋葱', '白洋葱', '黄洋葱', '紫洋葱', '红洋葱', '洋葱(切成块)'], 110, '个'], // SR28 11282
  [['青椒', '青甜椒', '绿甜椒', '青圆椒'], 119, '个'], // SR28 11333，青甜椒
  [['甜椒', '新鲜甜椒', '彩椒', '灯笼椒', '红甜椒', '红甜椒(切成条)', '黄甜椒'], 119, '个'], // SR28 11821，中等甜椒
  [['小红葱头', '红葱头', '干葱头'], 25, '个'], // Aprifel，单个红葱头约 25 克
  [['胡萝卜', '红萝卜'], 61, '根'], // SR28 11124，中等
  [['白萝卜', '大根'], 338, '根'], // SR28 11430，约 18 厘米
  [['黄瓜', '黄瓜丝', '去皮黄瓜'], 201, '根'], // SR28 11206，中等去皮黄瓜
  [['长茄子', '长条茄子', '日本长茄子'], 150, '根'], // 香港卫生署《营厨》，日本长茄子
  [['整根玉米', '玉米棒', '鲜玉米棒', '去皮玉米棒'], 195, '根'], // USDA 采购指南，去外叶、带芯中等玉米
  [['大蒜', '蒜', '蒜瓣', '大蒜瓣', '去皮大蒜', '去皮蒜瓣', '蒜末', '蒜蓉', '蒜片'], 3, '瓣'], // SR28 11215，去皮单瓣
  [['鲜香菇', '新鲜香菇'], 19, '朵'], // SR28 11238，新鲜整朵
  [['鲜口蘑', '新鲜口蘑', '白蘑菇'], 18, '朵'], // SR28 11260，中等白蘑菇
  [['苹果'], 182, '个'], // SR28 09003
  [['梨'], 178, '个'], // SR28 09252
  [['柠檬', '黄柠檬'], 58, '个'], // SR28 09150，约 5 厘米，去皮
  [['橙子', '橙', '甜橙'], 131, '个'], // SR28 09200
  [['香蕉', '去皮香蕉'], 118, '根'], // SR28 09040，去皮
  [['牛油果', '鳄梨'], 201, '个'], // SR28 09037，去皮去核
  [['青柠', '青柠檬'], 67, '个'], // SR28 09159，约 5 厘米
  [['猕猴桃', '奇异果'], 69, '个'], // SR28 09148
  [['草莓', '鲜草莓', '新鲜草莓'], 12, '颗'], // SR28 09316，中等
  [['橘子', '橘'], 88, '个'], // SR28 09218，中等柑橘，去皮
  [['西葫芦', '小胡瓜', '翠玉瓜'], 196, '根'], // SR28 11477
  [['丝瓜'], 178, '根'], // SR28 11220
  [['苦瓜', '凉瓜'], 124, '根'], // SR28 11024
  [['莴笋', '莴苣笋', '青笋'], 300, '根'], // 《清炒莴笋》原料参考，去皮前
  [['茭白', '茭白笋'], 90, '根'], // 台中区农业改良场，青壳种带壳单筍
  [['芦笋', '新鲜芦笋', '绿芦笋'], 16, '根'], // SR28 11011，中等
  [['秋葵', '黄秋葵'], 12, '根'], // SR28 11278，8 根约 95 克
  [['大葱'], 60, '根'], // e食なび，长葱单根参考
  [['小葱', '香葱', '小香葱'], 5, '根'], // SR28 11291，小根
  [['青葱'], 15, '根'], // SR28 11291，中等
  [['莲藕', '鲜藕', '去皮莲藕'], 200, '节'], // 《今日拱墅》及 Recipin，手掌大小的一节
  [['西芹茎', '西芹梗', '芹菜(茎)'], 40, '根'], // SR28 11143，中等西芹梗
  [['整棵菜花', '整棵花椰菜'], 588, '棵'], // SR28 11135，中等花椰菜
  [['圆白菜', '卷心菜', '包菜', '结球甘蓝', '中号圆白菜', '中号包菜', '中号卷心菜'], 908, '棵'], // SR28 11109，中等
  [['小号圆白菜', '小号包菜', '小号卷心菜'], 714, '棵'], // SR28 11109，小号
  [['大号圆白菜', '大号包菜', '大号卷心菜'], 1248, '棵'], // SR28 11109，大号
  [['娃娃菜'], 175, '棵'], // 玉溪市白菜采后商品化处理技术规程，一级商品 150–200 克
  [['鸡全翅', '鸡翅(整只)', '全翅'], 88, '只'], // USDA 采购指南，带骨带皮约 3.1 盎司
  [['鸡翅中', '鸡中翅', '翅中'], 42, '只'], // 南宁税务局食材采购规格，约 12 只每斤
  [['鸡翅根', '翅根'], 55, '只'], // 南通市教育局食材采购规格，单只 50–60 克
  [['鸡小腿', '琵琶腿', '鸡琵琶腿', '带骨鸡小腿'], 105, '只'] // USDA 采购指南，带骨带皮约 3.7 盎司
]

const byName = new Map(flatMap(references, ([names, grams, unit]) =>
  names.map(name => [name, { grams, unit }] as const)))

export function gramsPerUnit(unit: string) {
  switch (unit.normalize('NFKC').trim().toLowerCase()) {
    case '克':
    case 'g':
      return 1
    case '千克':
    case '公斤':
    case 'kg':
      return 1000
    default:
      return 0
  }
}

function namedReference(name: string): CountReference | undefined {
  // 显式单件重量优先，要求括号中只有一项确定的规格，避免把区间当成单件重量。
  const specified = name.match(/\(\s*每\s*(个|根|瓣|朵|节|只|块|片|棵|颗)\s*(?:净重|重)?\s*约?\s*(\d+(?:\.\d+)?)\s*(千克|公斤|克|kg|g)\s*\)$/i)
  if (!specified) return byName.get(name)
  const [, unit, amount, weightUnit] = specified
  const grams = Number(amount) * gramsPerUnit(weightUnit)
  return Number.isFinite(grams) && grams > 0 ? { grams, unit } : undefined
}

export function preparationAmountLabel(item: PreparationItem, amount: number, name: string, approximate: string) {
  if (item.amountHint != null) return item.amountHint
  const weight = `${amount} ${item.unit}`
  const grams = amount * gramsPerUnit(item.unit)
  if (item.group === 'tools' || !Number.isFinite(grams) || grams <= 0) return weight

  const reference = namedReference(name.normalize('NFKC').trim())
  if (!reference) return weight

  const halves = Math.round(grams / reference.grams * 2)
  const { unit } = reference
  if (!Number.isSafeInteger(halves)) return weight
  if (halves === 0) return `${weight}（不到半${unit}）`
  if (halves === 1) return `${weight}（${approximate}半${unit}）`
  const count = Math.floor(halves / 2)
  return `${weight}（${approximate} ${count} ${unit}${halves % 2 ? '半' : ''}）`
}
