import { recipes } from './recipes'
import { flatMap } from './collections'

// 原型只按收录配方筛选。复合调料中的受控食材也列入判断。
// 已发布目录和旧筛选使用前六个主类的固定顺序，新主类只追加。
export const types = ['饭类', '面或粉', '粥或汤', '炒菜', '锅物', '小吃', '凉菜', '蒸菜', '炖焖', '烘焙', '饮品', '卤味', '煮烫']
export const commonTypeCount = 6
export const meals = ['早餐', '午餐', '晚餐', '夜宵']
export const cuisines = ['家常菜', '川菜', '粤菜', '江浙菜', '西北菜', '日韩料理',
  '欧陆料理', '美式料理', '东南亚料理', '南亚料理', '中东料理', '拉美料理']
export const tastes = ['辣', '酸', '甜', '麻', '清淡', '浓香', '酸甜', '不辣']
export function matchesTastes(available: string[], required: string[]) {
  // 已标记酸甜的配方同时有酸味和甜味。
  const sweetAndSour = available.includes('酸甜')
  return required.every(taste => available.includes(taste) || (sweetAndSour && (taste === '酸' || taste === '甜')))
}
const groups = [
  [
    '番茄鸡蛋盖饭|0|不辣 酸甜|鸡蛋 番茄|dish-rice-01|番茄煮出的酸甜汁裹着嫩蛋，拌进热米饭里刚好。','香菇滑鸡饭|2|不辣 浓香|蘑菇 鸡肉 大豆|dish-rice-02|香菇的鲜味渗进鸡肉和米饭，吃起来香浓又顺口。','扬州炒饭|3|不辣|鸡蛋 虾 猪肉|dish-rice-03|米饭炒得粒粒分明，鸡蛋、虾仁和火腿让每一口都有不同的口感。','川味牛肉饭|1|辣|牛肉 辣椒 大豆|dish-rice-04|牛肉带着川味的辣香，拌上米饭后更容易吃出酱香。','南瓜焖饭|0|清淡 不辣|南瓜|dish-rice-05|南瓜焖得软糯，米饭吸进清甜，整体口味比较轻。','鲜虾蛋炒饭|2|不辣|虾 鸡蛋|dish-rice-06|虾仁弹嫩，蛋香裹住炒饭，适合想吃一盘鲜香主食的时候。','韩式拌饭|5|辣|辣椒 芝麻 鸡蛋 大豆|dish-rice-07|米饭拌入蔬菜、鸡蛋和辣酱，一口能吃到不同的口感。','葱油鸡饭|3|不辣|鸡肉 大豆|dish-rice-08|葱油香气鲜明，鸡肉嫩滑，和热米饭很搭。','豌豆菜饭|3|清淡 不辣|豌豆 青菜|dish-rice-09|豌豆带着自然清甜，青菜和米饭一起吃，口味清爽。','香煎豆腐饭|0|浓香 不辣|大豆|dish-rice-10|豆腐表面煎香，内里柔软，和米饭一起吃饱足。'
  ], [
    '番茄牛肉面|0|不辣 酸甜|牛肉 小麦 番茄|dish-noodle-01|番茄汤底酸甜，软糯的牛肉和有嚼劲的面条适合一起吃。','担担面|1|辣 浓香|花生 芝麻 猪肉 辣椒 小麦 大豆|dish-noodle-02|麻辣酱汁裹住面条，肉末和花生碎让酱香更突出。','葱油拌面|3|不辣 浓香|小麦 大豆|dish-noodle-03|焦香的葱段和葱油拌匀后挂在面条上，吃起来浓香。','日式乌冬面|5|清淡 不辣|小麦 鱼 大豆|dish-noodle-04|粗乌冬面有弹性，清汤带一点日式高汤的鲜味。','酸辣粉|1|辣|花生 辣椒 香菜 大豆','鸡丝米线|0|清淡 不辣|鸡肉|dish-noodle-05|细米线滑口，搭配撕开的鸡丝和清汤，滋味清鲜。','兰州牛肉面|4|辣|牛肉 小麦 辣椒 香菜|dish-noodle-06|手拉面配清牛肉汤，牛肉片、萝卜和辣油各有层次。','虾仁河粉|2|不辣|虾 大豆|dish-noodle-07|宽河粉软而有弹性，虾仁给整盘添了鲜甜。','香菇青菜面|0|清淡 不辣|蘑菇 小麦|dish-noodle-08|香菇提供汤底的鲜味，青菜和面条一起吃，口味清淡。','麻酱凉面|0|浓香 不辣|芝麻 花生 小麦 大豆|dish-noodle-09|浓稠麻酱拌凉面，黄瓜丝增加脆感，适合想吃凉口时。'
  ], [
    '小米南瓜粥|0|清淡 不辣|小米 南瓜|dish-soup-01|小米煮得绵软，南瓜带来自然甜味，适合想喝点热乎的。','皮蛋瘦肉粥|2|不辣|皮蛋 猪肉|dish-soup-02|米粥细滑，皮蛋的咸香和瘦肉的鲜味融在一起。','鲜虾粥|2|清淡 不辣|虾|dish-soup-03|米粥煮开花后带一点米香，鲜虾让汤底更清甜。','番茄蛋花汤|0|不辣 酸甜|番茄 鸡蛋|dish-soup-04|番茄的酸甜和蛋花的柔软很搭，喝起来清爽。','紫菜豆腐汤|0|清淡 不辣|紫菜 大豆|dish-soup-05|紫菜撑起清汤的鲜味，豆腐口感柔软，适合配主食。','香菇鸡丝粥|2|清淡 不辣|蘑菇 鸡肉|dish-soup-06|鸡丝和香菇把粥底煮得更鲜，米粒软糯。','莲藕排骨汤|0|不辣 浓香|莲藕 猪肉|dish-soup-07|莲藕吸进排骨汤的肉香，炖透后软糯，汤味温润。','玉米浓汤|0|不辣 浓香|玉米 牛奶|dish-soup-08|玉米和牛奶煮成浓汤，入口有奶香和玉米的自然甜味。','醪糟蛋花汤|1|不辣|鸡蛋 米酒|dish-soup-09|米酒带一点发酵后的清香，蛋花滑嫩，整体偏甜。','日式味噌汤|5|不辣|大豆 鱼|dish-soup-10|味噌带来咸鲜的豆香，豆腐和海带让汤更有层次。'
  ], [
    '宫保鸡丁|1|辣 酸甜|花生 鸡肉 辣椒 大豆|dish-stirfry-01|鸡丁嫩、花生脆，干辣椒的香气里带一点酸甜。','麻婆豆腐|1|辣|大豆 牛肉 辣椒','番茄炒蛋|0|酸甜 不辣|番茄 鸡蛋|dish-stirfry-02|番茄炒出汁后裹住软嫩的鸡蛋，酸甜的汁很适合拌饭。','清炒时蔬|0|清淡 不辣|青菜 蒜|dish-stirfry-03|用蒜香衬出时蔬的清甜，叶子柔软，菜梗爽脆。','鱼香肉丝|1|辣 酸甜|猪肉 辣椒 大豆|dish-stirfry-04|肉丝裹着酸甜带辣的酱汁，木耳和配菜增加脆感。','清蒸鲈鱼|2|清淡 不辣|鱼 大豆|dish-stirfry-05|蒸熟的鲈鱼肉质细嫩，葱香和酱汁提鲜。','虾仁炒蛋|2|不辣|虾 鸡蛋|dish-stirfry-06|鲜虾弹嫩，炒蛋柔软，味道鲜甜但不重。','醋溜土豆丝|0|酸甜 不辣|土豆 米醋|dish-stirfry-07|土豆切细后快炒，口感脆，米醋带来清爽的酸香。','黑椒牛柳|2|浓香|牛肉 大豆 黑胡椒|dish-stirfry-08|黑胡椒香气浓，葱椒与牛柳急炒，吃起来鲜香。','香菇扒菜心|2|清淡 不辣|蘑菇 青菜 大豆|dish-stirfry-09|香菇的鲜味和菜心的清甜互补，整道菜口味清爽。'
  ], [
    '番茄牛腩锅|0|酸甜 不辣|番茄 牛肉|dish-pot-01|牛腩炖到软烂，番茄的酸甜煮进汤里，适合搭一碗米饭。','菌菇豆腐锅|0|清淡 不辣|蘑菇 大豆|dish-pot-02|菌菇熬出清鲜汤底，豆腐吸进汤味，整体口味轻。','韩式泡菜锅|5|辣|辣椒 猪肉 大豆|dish-pot-03|泡菜煮出鲜明的酸辣，豆腐和猪肉让汤更浓郁。','川味牛油火锅|1|辣 浓香|辣椒 牛肉 芝麻|dish-pot-04|牛油和花椒托起麻辣锅底，香气浓，适合偏重口时。','鲜虾粉丝煲|2|不辣|虾 大豆|dish-pot-05|粉丝吸饱虾的鲜味，砂锅保温，端上桌仍热乎。','日式寿喜锅|5|浓香 不辣|牛肉 鸡蛋 大豆 蘑菇|dish-pot-06|牛肉、豆腐和蘑菇煮在咸甜汤汁里，味道偏浓。','土豆炖鸡锅|0|不辣|土豆 鸡肉 大豆|dish-pot-07|鸡肉和土豆一起炖，土豆绵软，也能拌着汤汁吃。','萝卜牛肉锅|4|清淡 不辣|牛肉 萝卜|dish-pot-08|白萝卜久煮后清甜，和牛肉的鲜味一起融进汤里。','砂锅鱼头|3|浓香 不辣|鱼 大豆|dish-pot-09|鱼头在砂锅中炖出浓鲜，豆腐吸汤后味道更足。','白菜丸子煲|0|不辣|猪肉 大豆 白菜|dish-pot-10|白菜煮软后有自然甜味，和丸子的肉香很搭。'
  ], [
    '鲜肉生煎|3|浓香 不辣|猪肉 小麦 芝麻 大豆|dish-snack-01|生煎底部焦脆，面皮松软，咬开有鲜肉的汁水。','葱油饼|3|不辣|小麦 葱|dish-snack-02|层层饼皮煎得金黄，咬下去有葱香和酥脆感。','煎饼果子|0|不辣|小麦 鸡蛋 大豆|dish-snack-03|鸡蛋摊在薄饼上，包住脆饼，外软内脆。','红油抄手|1|辣|猪肉 小麦 辣椒 芝麻 大豆|dish-snack-04|抄手皮薄馅嫩，红油和调味汁带来辣香。','西安肉夹馍|4|浓香 不辣|猪肉 小麦 大豆|dish-snack-05|烙饼夹进剁碎的卤肉，饼香和肉香一口就能吃到。','虾饺|2|清淡 不辣|虾 小麦 猪肉|dish-snack-06|半透明皮裹着虾仁，蒸熟后口感弹嫩，滋味鲜。','海苔饭团|5|清淡 不辣|海苔 芝麻|dish-snack-07|海苔包住软糯米饭，入口有淡淡的鲜味，方便拿着吃。','芝麻汤圆|3|甜 不辣|芝麻 糯米|dish-snack-08|糯米皮柔软，咬开是绵密的黑芝麻甜馅。','烤红薯|0|清淡 不辣|红薯|dish-snack-09|红薯外皮烤出焦香，内里软糯甜润。','豆沙包|0|甜 不辣|小麦 红豆|dish-snack-10|松软的包子皮裹住红豆沙，适合想吃甜口点心时。'
  ]
]
export const foods = flatMap(groups, (rows, group) => rows.map(row => {
  const [name, cuisine, tags, parts, imageKey, description = ''] = row.split('|')
  const mealTags = ['午餐', '晚餐']
  if ([1, 2, 5].includes(group)) mealTags.push('早餐', '夜宵')
  return { id: name, name, group, type: types[group], cuisine: cuisines[Number(cuisine)], tastes: tags.split(' '), parts: parts.split(' '), meals: mealTags,
    restricted: parts.split(' '), description, image: imageKey ? '/assets/' + imageKey + '.jpg' : '' }
}))
for (const recipe of recipes) {
  const parts = recipe.ingredients.filter(item => item.kcalPer100g > 0).map(item => item.name)
  const existing = foods.find(food => food.id === recipe.id)
  if (existing) {
    existing.parts = parts
    existing.restricted = recipe.restricted
    existing.tastes = recipe.tones
    existing.image = recipe.image
    existing.description = recipe.description
  } else {
    foods.push({ id: recipe.id, name: recipe.id, group: 3, type: types[3], cuisine: '川菜',
      tastes: recipe.tones, parts, meals: ['午餐', '晚餐'], restricted: recipe.restricted, image: recipe.image, description: recipe.description })
  }
}
export type NearbyShop = { name: string, distance: string }
export type Food = typeof foods[number] & { subtypes?: string[], nearbyShops?: NearbyShop[] }

// 旧目录未保存子类字段，按稳定菜品 ID 补足标签。蒸菜现为主类，仍兼容旧目录的蒸制标签。
export const extraTypes = [
  { value: '盖饭', group: 0, dishes: ['番茄鸡蛋盖饭', '香菇滑鸡饭', '川味牛肉饭', '葱油鸡饭', '香煎豆腐饭'] },
  { value: '炒饭', group: 0, dishes: ['扬州炒饭', '鲜虾蛋炒饭'] },
  { value: '汤面', group: 1, dishes: ['番茄牛肉面', '日式乌冬面', '兰州牛肉面', '香菇青菜面'] },
  { value: '拌面', group: 1, dishes: ['担担面', '葱油拌面', '麻酱凉面'] },
  { value: '粥类', group: 2, dishes: ['小米南瓜粥', '皮蛋瘦肉粥', '鲜虾粥', '香菇鸡丝粥'] },
  { value: '汤类', group: 2, dishes: ['番茄蛋花汤', '紫菜豆腐汤', '莲藕排骨汤', '玉米浓汤', '醪糟蛋花汤', '日式味噌汤'] },
  { value: '蒸菜', group: 7, dishes: ['清蒸鲈鱼', '虾饺'] },
  { value: '面点', group: 5, dishes: ['鲜肉生煎', '葱油饼', '煎饼果子', '红油抄手', '西安肉夹馍', '虾饺', '豆沙包'] },
  { value: '甜品', group: 5, dishes: ['芝麻汤圆', '烤红薯', '豆沙包', '醪糟蛋花汤'] }
]
export const subtypeOptions = extraTypes.filter(option => !types.includes(option.value))
export const foodTypeOptions = [...types.map((value, group) => ({ value, group })), ...subtypeOptions]

export function foodSubtypes(food: Food) {
  return food.subtypes ?? extraTypes.filter(type => type.dishes.includes(food.id)).map(type => type.value)
}

export function matchesFoodTypes(food: Food, selected: string[]) {
  if (!selected.length) return true
  const subtypes = foodSubtypes(food)
  return selected.some(value => food.type === value || subtypes.includes(value))
}

