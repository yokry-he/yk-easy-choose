import { additionalRecipes } from './recipe-additions'
import { riceNoodleRecipes } from './recipe-rice-noodles'
import { soupStirfryRecipes } from './recipe-soups-stirfries'
import { potSnackRecipes } from './recipe-pots-snacks'

export const platforms = [
  { id: 'meituan', label: '美团外卖' },
  { id: 'taobao', label: '淘宝闪购' },
  { id: 'douyin', label: '抖音' }
] as const

export type PlatformId = typeof platforms[number]['id']
type DemoShop = { name: string, price: number, minutes: number }

type PreparationReplacement = { name: string, hint: string, restricted?: string[] }
export type PreparationItem = {
  id: string
  name: string
  stepName?: string
  amount: number
  unit: string
  group: 'food' | 'seasoning' | 'tools'
  optional?: boolean
  scale?: 'fixed' | 'per-serving'
  amountHint?: string
  replacement?: PreparationReplacement
}

type RecipeSource = {
  name: string
  url: string
  license: string
  licenseUrl: string
  revision?: string
  adaptation: string
  attribution?: string
  historyUrl?: string
}

export type Recipe = {
  id: string
  description: string
  servings: number
  time: string
  energyNote: string
  caution: string
  tip: string
  tones: string[]
  restricted: string[]
  image: string
  photoCredit: string
  photoSource: string
  photoLicense: string
  recipeSource: string
  source?: RecipeSource
  nutritionSource: string
  ingredients: (PreparationItem & { kcalPer100g: number })[]
  tools: PreparationItem[]
  steps: { title: string, instructions: string, optionalInstructions?: { item: string, text: string }[] }[]
  preparationSources: { label: string, url: string }[]
  shops: Record<PlatformId, DemoShop[]>
}

// 口味、用料和门店均沿用已确认的示例配方。复合调料按常见配料保守检查忌口。
export const recipes: Recipe[] = [
  {
    id: '酸辣粉',
    description: '醋香和红油拌进汤里，粉条滑溜有嚼劲。',
    servings: 1,
    time: '约 20 分钟',
    energyNote: '按原配方每份估算，含汤和调味料。用时另计泡粉。',
    caution: '原配方含花生和大豆。核对辣椒油、酱油和粉条的包装配料。',
    tip: '如果准备了花生，最后撒上更脆。加醋时可先放一部分，尝过再添。',
    tones: [ '辣', '酸', '麻' ],
    restricted: [ '花生', '大豆', '辣椒', '小麦' ],
    image: '/assets/suanlafen.jpg',
    photoCredit: 'Ccxk68 · 酸辣粉 · CC BY-SA 4.0',
    photoSource: 'https://commons.wikimedia.org/wiki/File:Suanlafen.jpg',
    photoLicense: 'https://creativecommons.org/licenses/by-sa/4.0/',
    recipeSource: 'https://tv.cctv.com/2016/02/25/VIDE9SlgPgoV6znYiSLYntC1160225.shtml',
    nutritionSource: 'https://www.taoyuan.gov.cn/zwgk/public/6616339/1666442701.html',
    ingredients: [
      { id: 'noodles', group: 'food', name: '干红薯粉条', amount: 80, kcalPer100g: 340, unit: '克' },
      { id: 'greens', group: 'food', name: '小白菜', amount: 80, kcalPer100g: 13, unit: '克' },
      { id: 'peanuts', group: 'food', name: '烤花生', amount: 15, kcalPer100g: 587, unit: '克', optional: true },
      { id: 'chili-oil', group: 'seasoning', name: '辣椒油', amount: 12, kcalPer100g: 884, unit: '克' },
      { id: 'vinegar', group: 'seasoning', name: '陈醋', amount: 15, kcalPer100g: 19, unit: '克', replacement: { name: '米醋', hint: '选无调味的米醋，先加一部分，再尝味调整。' } },
      { id: 'soy', group: 'seasoning', name: '生抽', amount: 10, kcalPer100g: 53, unit: '克' },
      { id: 'sugar', group: 'seasoning', name: '白糖', amount: 4, kcalPer100g: 387, unit: '克', optional: true },
      { id: 'garlic', group: 'seasoning', name: '蒜', amount: 6, kcalPer100g: 149, unit: '克' },
      { id: 'scallion', group: 'seasoning', name: '葱花', amount: 5, kcalPer100g: 32, unit: '克', optional: true },
      { id: 'peppercorn', group: 'seasoning', name: '花椒粉', amount: 1, kcalPer100g: 300, unit: '克' },
      { id: 'broth-water', group: 'food', name: '汤底用水', amount: 300, kcalPer100g: 0, unit: '毫升' },
      { id: 'pot-water', group: 'food', name: '煮粉用水', amount: 0, kcalPer100g: 0, unit: '', amountHint: '能没过粉条' }
    ],
    tools: [
      { id: 'pot', group: 'tools', name: '煮粉的锅', amount: 1, unit: '口', scale: 'fixed', replacement: { name: '深汤锅', hint: '留出足够水量与沸腾空间。' } },
      { id: 'strainer', group: 'tools', name: '漏勺', amount: 1, unit: '把', scale: 'fixed', replacement: { name: '耐热滤网', hint: '用来捞出粉条和小白菜。' } },
      { id: 'bowls', group: 'tools', name: '耐热汤碗', amount: 1, unit: '个', scale: 'per-serving' },
      { id: 'knife-board', group: 'tools', name: '刀和砧板', amount: 1, unit: '套', scale: 'fixed' },
      { id: 'scale', group: 'tools', name: '厨房秤', amount: 1, unit: '台', scale: 'fixed', optional: true }
    ],
    preparationSources: [{ label: '醋的替换参考', url: 'https://thewoksoflife.com/chinese-black-vinegar/' }],
    steps: [
      { title: '泡粉、备料', instructions: '按包装说明泡软{noodles}。{greens:name}洗净，{garlic:name}剁碎。' },
      { title: '调酸辣汤底', instructions: '碗里放准备好的蒜末、{soy}、{vinegar}、{chili-oil}和{peppercorn}。倒入{broth-water:amount}开水搅匀。调料可先少放一部分，尝味后再加。',
        optionalInstructions: [{ item: 'sugar', text: '想要一点回甜时加入{sugar}。' }] },
      { title: '煮粉和青菜', instructions: '另烧一锅水，水量能没过粉条。水开后下泡软的粉条，按包装计时，煮到能咬断且没有硬芯。粉条快好时下{greens:name}，烫至菜梗变软，一起沥水捞进汤碗。' },
      { title: '拌匀出碗', instructions: '轻轻拌匀，趁热吃。',
        optionalInstructions: [{ item: 'peanuts', text: '把{peanuts}拍碎后撒上。' }, { item: 'scallion', text: '撒上{scallion}。' }] }
    ],
    shops: {
      meituan: [ { name: '南桥红油粉铺', price: 18, minutes: 25 }, { name: '巷尾酸辣粉馆', price: 21, minutes: 32 } ],
      taobao: [ { name: '桂街手工粉坊', price: 19, minutes: 27 }, { name: '一碗红薯粉', price: 16, minutes: 35 } ],
      douyin: [ { name: '椒香粉院', price: 20, minutes: 30 }, { name: '红油三号小铺', price: 17, minutes: 37 } ]
    }
  },
  {
    id: '麻婆豆腐',
    description: '小火炒出豆瓣红油，豆腐软嫩，起锅带一点花椒香。',
    servings: 2,
    time: '约 25 分钟',
    energyNote: '按原配方每份估算，含调味料与油，不含米饭。',
    caution: '肉末中心应达到至少 71°C。豆瓣酱和生抽已经带咸味，尝过再决定是否加盐。对大豆、小麦等有忌口时核对调味料标签。',
    tip: '下豆腐后用锅铲背轻推或晃锅，豆腐更完整。水淀粉静置会沉底，每次倒之前先搅一下。',
    tones: [ '辣', '麻' ],
    restricted: [ '大豆', '牛肉', '辣椒', '小麦' ],
    image: '/assets/mapo-tofu.jpg',
    photoCredit: 'Sichuanfoodlover · 麻婆豆腐 · CC BY-SA 4.0',
    photoSource: 'https://commons.wikimedia.org/wiki/File:Authentic_Mapo_Tofu.jpg',
    photoLicense: 'https://creativecommons.org/licenses/by-sa/4.0/',
    recipeSource: 'https://tv.cctv.com/2016/02/25/VIDE9SlgPgoV6znYiSLYntC1160225.shtml',
    nutritionSource: 'https://shop.lkk.com/en/collections/classic-sauce/products/chili-bean-sauce-240g',
    ingredients: [
      { id: 'tofu', group: 'food', name: '嫩豆腐', amount: 300, kcalPer100g: 61, unit: '克' },
      { id: 'mince', group: 'food', name: '牛肉末，约 15% 脂肪', stepName: '牛肉末', amount: 80, kcalPer100g: 215, unit: '克', replacement: { name: '猪肉末', hint: '按同样重量准备，煮熟后再出锅。', restricted: ['猪肉'] } },
      { id: 'bean-paste', group: 'seasoning', name: '辣豆瓣酱', amount: 18, kcalPer100g: 230, unit: '克' },
      { id: 'oil', group: 'seasoning', name: '食用油', amount: 10, kcalPer100g: 884, unit: '克' },
      { id: 'soy', group: 'seasoning', name: '生抽', amount: 8, kcalPer100g: 53, unit: '克' },
      { id: 'garlic', group: 'seasoning', name: '蒜', amount: 8, kcalPer100g: 149, unit: '克' },
      { id: 'ginger', group: 'seasoning', name: '姜', amount: 5, kcalPer100g: 80, unit: '克' },
      { id: 'starch', group: 'seasoning', name: '玉米淀粉', amount: 6, kcalPer100g: 381, unit: '克' },
      { id: 'scallion', group: 'seasoning', name: '葱花', amount: 8, kcalPer100g: 32, unit: '克', optional: true },
      { id: 'peppercorn', group: 'seasoning', name: '花椒粉', amount: 1, kcalPer100g: 300, unit: '克' },
      { id: 'braise-water', group: 'food', name: '煨豆腐用水', amount: 160, kcalPer100g: 0, unit: '毫升' },
      { id: 'slurry-water', group: 'food', name: '勾芡用水', amount: 20, kcalPer100g: 0, unit: '毫升' },
      { id: 'pot-water', group: 'food', name: '焯豆腐用水', amount: 0, kcalPer100g: 0, unit: '', amountHint: '能没过豆腐' }
    ],
    tools: [
      { id: 'wok', group: 'tools', name: '炒锅', amount: 1, unit: '口', scale: 'fixed', replacement: { name: '深煎锅', hint: '锅边要够高，能容纳豆腐与汤汁。' } },
      { id: 'pot', group: 'tools', name: '焯豆腐的锅', amount: 1, unit: '口', scale: 'fixed', replacement: { name: '同一口炒锅', hint: '先焯豆腐，再倒掉焯水并擦干锅。' } },
      { id: 'spatula', group: 'tools', name: '锅铲', amount: 1, unit: '把', scale: 'fixed' },
      { id: 'bowl', group: 'tools', name: '调水淀粉的小碗', amount: 1, unit: '个', scale: 'fixed' },
      { id: 'knife-board', group: 'tools', name: '刀和砧板', amount: 1, unit: '套', scale: 'fixed' },
      { id: 'scale', group: 'tools', name: '厨房秤', amount: 1, unit: '台', scale: 'fixed', optional: true }
    ],
    preparationSources: [{ label: '肉末的替换参考', url: 'https://thewoksoflife.com/ma-po-tofu-real-deal/' }, { label: '肉末中心温度参考', url: 'https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures' }],
    steps: [
      { title: '处理豆腐', instructions: '将{tofu}切成约 2 厘米的块。用能没过豆腐的微沸水焯约 1 分钟，再沥水。' },
      { title: '炒肉末和豆瓣', instructions: '锅里加{oil}，中火炒散{mince}。转小火，下切碎的{ginger}和{garlic}，再加入{bean-paste}，炒到有香味。' },
      { title: '下豆腐煨入味', instructions: '加{braise-water:amount}水和{soy}，煮开后放豆腐。小火煨 5–7 分钟，确保肉末中心达到至少 71°C。' },
      { title: '勾芡并出锅', instructions: '用{slurry-water:amount}冷水调匀{starch}。分两次淋入，轻晃锅煮到汤汁裹住豆腐，出锅撒{peppercorn}。',
        optionalInstructions: [{ item: 'scallion', text: '也可撒上{scallion}。' }] }
    ],
    shops: {
      meituan: [ { name: '南巷川味小馆', price: 22, minutes: 28 }, { name: '豆腐巷家常菜', price: 19, minutes: 35 } ],
      taobao: [ { name: '柳桥小灶', price: 24, minutes: 25 }, { name: '花椒院子', price: 21, minutes: 34 } ],
      douyin: [ { name: '木桌川味食堂', price: 20, minutes: 29 }, { name: '晚灯家常厨房', price: 23, minutes: 36 } ]
    }
  },
  {
    id: '回锅肉',
    description: '五花肉先煮再炒，肉片微卷，裹上豆瓣酱和蒜苗香。',
    servings: 2,
    time: '约 40 分钟',
    energyNote: '按投入的五花肉和用油估算，不含米饭。倒掉煸出的油后，实际热量会更低。',
    caution: '擦干肉片再下锅，减少热油飞溅。豆瓣酱很咸，对其中的豆类或小麦成分有忌口时先看标签。',
    tip: '把肉片拨到锅边，用中间的油小火炒豆瓣酱。浅色梗段和叶段分开下，叶子不容易炒蔫。',
    tones: [ '辣', '浓香' ],
    restricted: [ '猪肉', '大豆', '辣椒', '小麦' ],
    image: '/assets/twice-cooked-pork.jpg',
    photoCredit: 'Huangdan2060 · 回锅肉 · CC BY 3.0',
    photoSource: 'https://commons.wikimedia.org/wiki/File:Hunan_cuisine,_twice-cooked_pork.jpg',
    photoLicense: 'https://creativecommons.org/licenses/by/3.0/',
    recipeSource: 'https://github.com/Anduin2017/HowToCook/blob/master/dishes/meat_dish/回锅肉/回锅肉.md',
    nutritionSource: 'https://shop.lkk.com/en/collections/classic-sauce/products/chili-bean-sauce-240g',
    ingredients: [
      { id: 'pork', group: 'food', name: '去皮五花肉', amount: 160, kcalPer100g: 518, unit: '克' },
      { id: 'green-pepper', group: 'food', name: '青椒', amount: 100, kcalPer100g: 20, unit: '克' },
      { id: 'green-garlic', group: 'food', name: '蒜苗', amount: 60, kcalPer100g: 32, unit: '克', replacement: { name: '韭葱', hint: '洗净后斜切，浅色梗段先下，叶段最后下。' } },
      { id: 'bean-paste', group: 'seasoning', name: '辣豆瓣酱', amount: 18, kcalPer100g: 230, unit: '克' },
      { id: 'oil', group: 'seasoning', name: '食用油', amount: 5, kcalPer100g: 884, unit: '克' },
      { id: 'ginger', group: 'seasoning', name: '姜', amount: 5, kcalPer100g: 80, unit: '克' },
      { id: 'garlic', group: 'seasoning', name: '蒜', amount: 6, kcalPer100g: 149, unit: '克' },
      { id: 'soy', group: 'seasoning', name: '生抽', amount: 5, kcalPer100g: 53, unit: '克' },
      { id: 'sugar', group: 'seasoning', name: '白糖', amount: 4, kcalPer100g: 387, unit: '克', optional: true },
      { id: 'pot-water', group: 'food', name: '煮肉用水', amount: 0, kcalPer100g: 0, unit: '', amountHint: '能没过五花肉' }
    ],
    tools: [
      { id: 'pot', group: 'tools', name: '煮肉的锅', amount: 1, unit: '口', scale: 'fixed', replacement: { name: '深炒锅', hint: '先煮肉，清洗并擦干锅后再炒。' } },
      { id: 'wok', group: 'tools', name: '炒锅', amount: 1, unit: '口', scale: 'fixed', replacement: { name: '大煎锅', hint: '把肉片摊开，份量多时分批炒。' } },
      { id: 'spatula', group: 'tools', name: '锅铲', amount: 1, unit: '把', scale: 'fixed' },
      { id: 'thermometer', group: 'tools', name: '食品温度计', amount: 1, unit: '支', scale: 'fixed' },
      { id: 'knife-board', group: 'tools', name: '刀和砧板', amount: 1, unit: '套', scale: 'fixed' },
      { id: 'scale', group: 'tools', name: '厨房秤', amount: 1, unit: '台', scale: 'fixed', optional: true }
    ],
    preparationSources: [{ label: '韭葱的替换参考', url: 'https://thewoksoflife.com/twice-cooked-pork/' }],
    steps: [
      { title: '先煮五花肉', instructions: '将{pork}和切片的{ginger}放入冷水，水盖过肉。小火煮至中心至少 63°C，取出静置至少 3 分钟。' },
      { title: '切薄片', instructions: '把肉放到不烫手，擦干表面，再切成约 3 毫米厚的片。切好{green-pepper}与{green-garlic}，将浅色梗段和叶段分开放，{garlic:name}切片。' },
      { title: '煸肉片、炒豆瓣', instructions: '锅里加{oil}，中火煸到肉片边缘微卷。油多可倒掉一部分，转小火用余油炒香{bean-paste}和蒜片，再与肉拌匀。' },
      { title: '加配菜出锅', instructions: '放{green-pepper:name}和{green-garlic:name}的浅色梗段炒到断生，加{soy}翻匀。最后加入叶段，炒到叶子转软即出锅。',
        optionalInstructions: [{ item: 'sugar', text: '喜欢微甜时，可以在加生抽时加入{sugar}。' }] }
    ],
    shops: {
      meituan: [ { name: '青蒜小馆', price: 33, minutes: 31 }, { name: '红炉家常菜', price: 29, minutes: 39 } ],
      taobao: [ { name: '麦巷川菜小炒', price: 32, minutes: 27 }, { name: '锅边小灶', price: 30, minutes: 35 } ],
      douyin: [ { name: '榕桥回锅肉馆', price: 31, minutes: 33 }, { name: '蒜苗小炒铺', price: 28, minutes: 40 } ]
    }
  },
  ...additionalRecipes,
  ...riceNoodleRecipes,
  ...soupStirfryRecipes,
  ...potSnackRecipes
]
