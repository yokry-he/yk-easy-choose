import { flatMap } from './collections'

export const restrictionGroups = [
  { key: 'vegetables', items: ['香菜', '辣椒', '葱', '姜', '蒜', '洋葱', '芹菜', '韭菜', '蘑菇'] },
  { key: 'meat', items: ['牛肉', '猪肉', '鸡肉', '羊肉', '鸭肉'] },
  { key: 'seafood', items: ['虾', '蟹', '鱼', '贝类'] },
  { key: 'pantry', items: ['鸡蛋', '牛奶', '花生', '坚果', '芝麻', '大豆', '小麦'] }
] as const

export const restrictions = flatMap(restrictionGroups, group => [...group.items])
type Restriction = (typeof restrictions)[number]
const presetRestrictions = new Set<string>(restrictions)
export const isPresetRestriction = (name: string) => presetRestrictions.has(name)
export const customRestrictionMaxLength = 24

export function normalizeRestrictionName(name: string) {
  return name.normalize('NFKC').trim().replace(/\s+/g, ' ')
}

export const isValidCustomRestriction = (name: string) => name.length >= 1 && name.length <= customRestrictionMaxLength

const ingredientNames: Record<Restriction, RegExp> = {
  香菜: /香菜|芫荽/,
  辣椒: /辣椒|小米辣|泡椒|朝天椒|剁椒|线椒|红油/,
  葱: /葱|韭葱/,
  姜: /姜(?!黄)/,
  蒜: /蒜/,
  洋葱: /洋葱|红葱头|干葱/,
  芹菜: /芹菜|西芹|香芹|水芹/,
  韭菜: /韭菜|韭黄|韭花/,
  蘑菇: /蘑菇|香菇|口蘑|杏鲍菇|金针菇|平菇|草菇|蟹味菇|松茸|牛肝菌/,
  牛肉: /牛肉|牛腩|牛腱|牛排|牛筋|牛肚|牛骨|牛尾|牛肋|牛里脊|小牛后腿|肥牛/,
  猪肉: /猪肉|猪油|猪排|猪蹄|猪肝|猪肚|猪骨|猪里脊|五花肉|培根|腊肉/,
  鸡肉: /鸡肉|鸡胸|鸡腿|鸡翅|鸡皮|鸡骨|鸡汤|鸡块|鸡丁|鸡油|鸡爪|鸡胗|整鸡|土鸡|乌鸡|^鸡$/,
  羊肉: /羊肉|羊排|羊腿|羊肚|羊骨|羊腩|肥羊/,
  鸭肉: /鸭肉|鸭腿|鸭胸|鸭翅|鸭肝|鸭掌|鸭油|烤鸭|整鸭/,
  虾: /虾/,
  蟹: /蟹(?!味菇|味棒)/,
  鱼: /鱼(?!香|腥草|皮豆)|鳕|鲈|鲤|鲫|鲭|鲑|鲶|鲷|鳗|黄鳝|鳝丝|白鱔|柴鱼|鳜|泥鳅/,
  贝类: /贝类|扇贝|干贝|蛤蜊|花蛤|文蛤|蛏|生蚝|牡蛎|蚝油|青口|贻贝|鲍鱼/,
  鸡蛋: /鸡蛋|蛋液|蛋黄|蛋清|蛋白(?!粉|质)|全蛋|温泉蛋|荷包蛋|^蛋$/,
  牛奶: /牛奶|奶粉|奶油|黄油|奶酪|芝士|酸奶|酪乳|炼乳|乳清|乳酪|干酪|马苏里拉|马斯卡彭/,
  花生: /花生|鱼皮豆/,
  坚果: /坚果|核桃|杏仁|腰果|榛子|松子|开心果|碧根果|夏威夷果|巴旦木/,
  芝麻: /芝麻|香油|麻油|麻酱/,
  大豆: /大豆|黄豆|黑豆|毛豆|豆腐|豆干|豆皮|豆豉|豆浆|豆奶|酱油|老抽|生抽|豉油|味噌|腐竹|腐乳|千张/,
  小麦: /小麦|面粉|面包|馒头|面条|挂面|面筋|麦麸|方便面|乌冬|意面|意大利面|馄饨皮|饺子皮|酥皮|吐司/,
}

const compoundIngredients: Partial<Record<Restriction, RegExp>> = {
  辣椒: /豆瓣酱|郫县豆瓣|辣酱|辣豆豉/,
  猪肉: /火腿|午餐肉|香肠|腊肠|肉松|肋排|排骨|肉末|肉馅/,
  鸡肉: /鸡精|鸡粉|鸡汁/,
  鸡蛋: /蛋糕|蛋面|蛋奶|蛋黄酱|美乃滋|沙拉酱/,
  大豆: /豆瓣酱|蚝油|海鲜酱|大酱/,
  小麦: /酱油|生抽|老抽|豉油|豆瓣酱|甜面酱|饼干|蛋糕/,
}

const ingredientLabel = (name: string) => name.split(/[（(，,；;]/, 1)[0].trim()

export const restrictionIngredientLabel = (name: string) => ingredientLabel(normalizeRestrictionName(name)).toLowerCase()

export function matchingRestrictions(tags: readonly string[], labels: readonly string[], excluded: readonly string[]) {
  // 自定义项按食材名称做字面匹配，预设项保留专门的别名与复合配料规则。
  return excluded.filter(name => tags.includes(name) ||
    (!isPresetRestriction(name) && labels.some(label => label.includes(name.toLowerCase()))))
}

export function ingredientRestrictionTags(name: string) {
  // 取备料名称，避免份量、用途说明及备注里的其他食材误标到这一行。
  const ingredient = ingredientLabel(name)
  return restrictions.filter(tag => {
    const label = tag === '葱' ? ingredient.replace(/洋葱|红葱头|干葱/g, '')
      : tag === '鱼' ? ingredient.replace(/鱿鱼|章鱼|墨鱼|鲍鱼/g, '')
      : tag === '牛奶' ? ingredient.replace(/(?:人造|植物|椰子?)奶油|人造黄油/g, '')
      : tag === '小麦' ? ingredient.replace(/(?:玉米|荞麦|糯米|大米|米)面粉/g, '')
      : ingredient
    return ingredientNames[tag].test(label)
  })
}

export function ingredientReviewTags(name: string, recipeTags: string[]) {
  const ingredient = ingredientLabel(name)
  // 复合调料配方会随品牌变化，菜谱有相应标签时只提示核对，不把推断当成明确成分。
  return restrictions.filter(tag => recipeTags.includes(tag) && compoundIngredients[tag]?.test(ingredient))
}
