import type { PreparationItem, Recipe } from './recipes'

const illustrated = {
  photoCredit: 'AI 生成的成品示意', photoSource: '', photoLicense: '', nutritionSource: '',
  preparationSources: [], shops: { meituan: [], taobao: [], douyin: [] }
}

const food = (id: string, name: string, amount: number, kcalPer100g: number): Recipe['ingredients'][number] =>
  ({ id, name, amount, kcalPer100g, unit: '克', group: 'food' })
const seasoning = (id: string, name: string, amount: number, kcalPer100g: number): Recipe['ingredients'][number] =>
  ({ ...food(id, name, amount, kcalPer100g), group: 'seasoning' })
const water = (id: string, name: string, amount: number): Recipe['ingredients'][number] =>
  ({ id, name, amount, kcalPer100g: 0, unit: '毫升', group: 'food' })
// 焯煮或蒸制用水取决于锅具，份量调整时保留相同的操作提示。
const potWater = (name: string, amountHint: string): Recipe['ingredients'][number] =>
  ({ ...water('pot-water', name, 0), unit: '', amountHint })
const tool = (id: string, name: string, unit: string): PreparationItem =>
  ({ id, name, unit, amount: 1, group: 'tools', scale: 'fixed' })

const knife = tool('knife-board', '刀和砧板', '套')
const wok = tool('wok', '炒锅', '口')
const spatula = tool('spatula', '锅铲', '把')
const bowl = tool('bowl', '拌料碗', '个')
const pot = tool('pot', '汤锅', '口')
const noodlePot = tool('noodle-pot', '煮面锅', '口')
const strainer = tool('strainer', '漏勺', '把')
const cooker = tool('cooker', '电饭煲', '台')
const thermometer = { ...tool('thermometer', '厨房温度计', '支'), optional: true }
const cookingTemperatures = [{
  label: '食材中心温度参考', url: 'https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures'
}]

// 用量为 2 人份家常配方。页面中的来源用于参考做法，热量按实际列出的食材估算。
export const riceNoodleRecipes: Recipe[] = [
  {
    ...illustrated,
    id: '番茄鸡蛋盖饭', image: '/assets/dish-rice-01.jpg', tones: ['不辣', '酸甜'], restricted: ['鸡蛋'],
    description: '番茄煮出的酸甜汁裹着嫩蛋，拌进热米饭里刚好。',
    servings: 2, time: '约 20 分钟',
    energyNote: '按熟米饭、蛋液和全量炒制用油估算。',
    caution: '鸡蛋回锅后炒到蛋液完全凝固。番茄带水，入锅时小心溅油。',
    tip: '番茄切成一半小丁、一半稍大的块，既容易出汁，也能保留果肉。',
    recipeSource: 'https://thewoksoflife.com/stir-fried-tomato-and-egg/',
    ingredients: [
      food('egg', '鸡蛋液', 150, 143), food('tomato', '番茄', 360, 18), food('rice', '熟米饭', 320, 130),
      seasoning('oil', '玉米油', 14, 884), seasoning('salt', '盐', 2, 0),
      seasoning('sugar', '白糖', 3, 387), seasoning('scallion', '小葱', 6, 32)
    ],
    tools: [wok, spatula, bowl, knife],
    steps: [
      { title: '备好米饭和浇头食材', instructions: '打匀{egg}，{tomato}去蒂后切块，{scallion}切碎。将{rice}加热并分碗盛好。' },
      { title: '炒蛋和番茄', instructions: '用一半{oil}中火炒蛋，凝成大块时先盛出。用余油大火炒番茄约 1 分钟至出汁，压烂一部分，加{salt}和{sugar}。' },
      { title: '回锅盖饭', instructions: '把蛋块拨回锅。汤汁较少时加少许水，盖锅焖约 1–2 分钟至番茄变软，确认蛋液完全凝固。连汁一起浇在热米饭上，撒葱花。' }
    ]
  },
  {
    ...illustrated,
    id: '香菇滑鸡饭', image: '/assets/dish-rice-02.jpg', tones: ['不辣', '浓香'], restricted: ['蘑菇', '鸡肉', '大豆', '小麦'],
    description: '香菇的鲜味渗进鸡肉和米饭，吃起来香浓又顺口。',
    servings: 2, time: '约 35 分钟',
    energyNote: '按熟米饭、去皮鸡腿肉及整份芡汁估算。',
    caution: '鸡肉最厚处应达到 74°C。生抽含大豆，常见产品也含小麦。',
    tip: '鸡腿肉顺着筋膜分块，再切成均匀小片，比较容易一起熟透。',
    recipeSource: 'https://thewoksoflife.com/chicken-mushroom-clay-pot-rice/',
    preparationSources: cookingTemperatures,
    ingredients: [
      food('chicken', '去骨去皮鸡腿肉', 260, 144), food('mushroom', '鲜香菇', 120, 34),
      food('rice', '熟米饭', 320, 130), seasoning('ginger', '姜', 8, 80), seasoning('soy', '生抽', 16, 53),
      seasoning('starch', '玉米淀粉', 8, 381), seasoning('oil', '玉米油', 10, 884), water('water', '滑鸡用水', 60)
    ],
    tools: [wok, spatula, bowl, knife, thermometer],
    steps: [
      { title: '切鸡肉、腌上浆', instructions: '把{chicken}切约 1 厘米厚的小片，加切丝的{ginger}、{soy}和{starch}抓匀，腌 10 分钟。' },
      { title: '滑炒鸡片和香菇', instructions: '洗净{mushroom}并切片。锅里加{oil}，先下鸡片翻到表面变白，放香菇炒软。' },
      { title: '焖熟后连汁盖饭', instructions: '加入{water}，加盖焖约 5 分钟，确认鸡肉中心达到 74°C。开盖把汁收至略稠，浇到热好的{rice}上。' }
    ]
  },
  {
    ...illustrated,
    id: '扬州炒饭', image: '/assets/dish-rice-03.jpg', tones: ['不辣'], restricted: ['鸡蛋', '虾', '猪肉'],
    description: '米饭炒得粒粒分明，鸡蛋、虾仁和火腿让每一口都有不同的口感。',
    servings: 2, time: '约 20 分钟',
    energyNote: '按熟米饭、去壳虾仁和熟猪火腿的可食重量估算。',
    caution: '选配料中无大豆和小麦的熟猪火腿，并核对包装的忌口提示。冷藏饭要炒热透，虾仁炒至不透明。',
    tip: '下锅前捏松饭团，把配菜切得比虾粒略小，每一口都容易舀到。',
    recipeSource: 'https://www.madewithlau.com/recipes/yangzhou-fried-rice',
    ingredients: [
      food('rice', '熟米饭', 340, 130), food('egg', '鸡蛋液', 100, 143), food('shrimp', '去壳去虾线虾仁', 100, 85),
      food('ham', '原味熟猪火腿', 60, 145), food('carrot', '胡萝卜', 50, 41), food('peas', '豌豆粒', 45, 81),
      seasoning('scallion', '小葱', 8, 32), seasoning('oil', '玉米油', 16, 884), seasoning('salt', '盐', 1, 0)
    ],
    tools: [wok, spatula, bowl, knife],
    steps: [
      { title: '切小丁，打散米饭', instructions: '把{rice}打散，将{shrimp}切成小粒。{ham}和{carrot}切小丁，{scallion}切葱花，打匀{egg}。' },
      { title: '炒熟虾仁和配菜', instructions: '用三分之一{oil}炒熟虾粒和蛋液，盛出。再用同量油炒胡萝卜丁和{peas}到熟，加入火腿丁炒热。' },
      { title: '合炒至米粒松散', instructions: '下剩余的油和米饭，翻炒并拍松饭团。至米粒热透时放回虾仁和蛋，加{salt}翻匀，撒葱花出锅。' }
    ]
  },
  {
    ...illustrated,
    id: '川味牛肉饭', image: '/assets/dish-rice-04.jpg', tones: ['辣'], restricted: ['牛肉', '辣椒', '大豆', '小麦'],
    description: '牛肉带着川味的辣香，拌上米饭后更容易吃出酱香。',
    servings: 2, time: '约 1 小时 50 分钟',
    energyNote: '按生牛腩、熟米饭和炖汁估算，实际热量随牛腩肥瘦及余汁量变化。',
    caution: '豆瓣酱带咸味，配料可能同时含辣椒、大豆和小麦，购买时核对标签。',
    tip: '豆瓣酱用小火炒到油色发红再加水，开大火容易炒焦。',
    recipeSource: 'https://www.177milkstreet.com/recipes/sichuan-red-braised-beef',
    ingredients: [
      food('beef', '牛腩', 320, 205), food('rice', '熟米饭', 320, 130),
      seasoning('bean-paste', '郫县豆瓣酱', 22, 130), seasoning('oil', '玉米油', 10, 884),
      seasoning('ginger', '姜', 10, 80), seasoning('garlic', '蒜', 8, 149), seasoning('scallion', '小葱', 12, 32),
      seasoning('sugar', '白糖', 4, 387), water('water', '炖牛肉用水', 500), potWater('焯牛肉用水', '能没过牛肉')
    ],
    tools: [pot, wok, spatula, strainer, knife],
    steps: [
      { title: '切牛腩焯水', instructions: '把{beef}切成约 3 厘米的块，冷水下锅，水量{pot-water:amount}。煮开撇沫后捞出。' },
      { title: '炒酱炖牛肉', instructions: '用{oil}小火炒香{bean-paste}、拍扁的{garlic}和切片的{ginger}。放牛腩翻匀，倒入{water}和{sugar}。加盖小火炖 75–90 分钟，至牛腩能用筷子扎透。' },
      { title: '收汁浇饭', instructions: '开盖收汁到浓稠但还有足够汤汁。再切碎{scallion}撒上，把牛肉和酱汁铺在热好的{rice}上。' }
    ]
  },
  {
    ...illustrated,
    id: '南瓜焖饭', image: '/assets/dish-rice-05.jpg', tones: ['清淡', '不辣'], restricted: [],
    description: '南瓜焖得软糯，米饭吸进清甜，整体口味比较轻。',
    servings: 2, time: '约 45 分钟',
    energyNote: '以干米和去皮去籽南瓜重量估算。',
    caution: '电饭煲开盖时避开蒸汽。加量时留意内胆容量和刻度。',
    tip: '盛饭前压碎几块南瓜轻轻拌散，再留些完整的块，能同时吃到软糯的南瓜和清甜的饭粒。',
    recipeSource: 'https://www.kdais.gov.tw/upload/kdais/files/web_structure/4622/veg19.pdf#page=6',
    ingredients: [
      food('rice', '大米', 140, 365), food('pumpkin', '去皮去籽南瓜', 200, 26),
      water('water', '煮饭用水', 175), seasoning('oil', '玉米油', 5, 884), seasoning('salt', '盐', 1, 0)
    ],
    tools: [cooker, knife, tool('rice-paddle', '饭勺', '把')],
    steps: [
      { title: '淘米、切南瓜', instructions: '淘洗{rice}后沥水。把{pumpkin}切成约 2 厘米的小块。' },
      { title: '一起焖熟', instructions: '内胆放米和{water}，拌入{oil}和{salt}。将南瓜铺在米面，按普通煮饭键。' },
      { title: '焖一会儿再拌', instructions: '程序结束后再加盖焖 5 分钟。待南瓜能被饭勺压开，轻轻翻松米饭即可。' }
    ]
  },
  {
    ...illustrated,
    id: '鲜虾蛋炒饭', image: '/assets/dish-rice-06.jpg', tones: ['不辣'], restricted: ['虾', '鸡蛋'],
    description: '虾仁弹嫩，蛋香裹住炒饭，适合想吃一盘鲜香主食的时候。',
    servings: 2, time: '约 20 分钟',
    energyNote: '按熟米饭、去壳虾仁、蛋液和炒制用油估算。',
    caution: '使用及时冷藏的熟米饭并炒至热透。冷冻虾仁先冷藏解冻，炒至不透明再吃。',
    tip: '把虾仁沥干后用厨房纸吸去表面水分，下锅更容易炒香。',
    recipeSource: 'https://thewoksoflife.com/shrimp-fried-rice/',
    ingredients: [
      food('rice', '熟米饭', 330, 130), food('shrimp', '去壳去虾线虾仁', 150, 85), food('egg', '鸡蛋液', 100, 143),
      seasoning('oil', '玉米油', 14, 884), seasoning('salt', '盐', 2, 0), seasoning('scallion', '小葱', 8, 32)
    ],
    tools: [wok, spatula, knife, bowl],
    steps: [
      { title: '备好米饭和虾仁', instructions: '把{rice}打散。{shrimp}擦干，较大的虾仁对切，{egg}打匀，{scallion}切碎。' },
      { title: '先炒虾，再炒蛋饭', instructions: '用一半{oil}将虾仁炒至紧实且不透明，先盛出。下剩余的油和蛋液，在蛋液快凝固时倒入米饭翻炒。冷藏米饭翻炒约 5 分钟至热透。' },
      { title: '回锅合炒', instructions: '饭粒炒散且热透后加{salt}，把虾仁和葱花翻回锅，炒至鸡蛋完全凝固即盛出。' }
    ]
  },
  {
    ...illustrated,
    id: '韩式拌饭', image: '/assets/dish-rice-07.jpg', tones: ['辣'], restricted: ['辣椒', '芝麻', '鸡蛋', '大豆', '小麦'],
    description: '米饭拌入蔬菜、鸡蛋和辣酱，一口能吃到不同的口感。',
    servings: 2, time: '约 30 分钟',
    energyNote: '按熟米饭、蔬菜、煎蛋和全量拌饭酱估算。',
    caution: '韩式辣酱可能含小麦与大豆，购买时核对配料。黄豆芽要煮熟，蛋白和蛋黄都煎至凝固。',
    tip: '青菜和豆芽要沥干再铺到饭上，辣酱就不容易被菜水冲淡。',
    recipeSource: 'https://www.maangchi.com/recipe/Bibimbap',
    preparationSources: [
      { label: '菠菜焯水计时', url: 'https://www.maangchi.com/recipe/sigumchi-namul' },
      { label: '煎全熟鸡蛋参考', url: 'https://www.fda.gov/food/people-risk-foodborne-illness/cooking-food-safety-moms-be' }
    ],
    ingredients: [
      food('rice', '熟米饭', 330, 130), food('spinach', '菠菜', 120, 23), food('sprouts', '黄豆芽', 100, 122),
      food('carrot', '胡萝卜', 80, 41), food('zucchini', '西葫芦', 100, 17), food('egg', '去壳鸡蛋', 100, 143),
      seasoning('chili-paste', '韩式辣酱', 28, 195), seasoning('sesame-oil', '芝麻油', 8, 884),
      seasoning('sesame', '熟白芝麻', 3, 573), seasoning('vinegar', '无调味米醋', 8, 18),
      seasoning('oil', '玉米油', 10, 884), potWater('焯菜用水', '能没过蔬菜')
    ],
    tools: [pot, strainer, wok, spatula, knife, bowl],
    steps: [
      { title: '处理蔬菜', instructions: '水量{pot-water:amount}。开水下{spinach}焯约 30–60 秒至叶片变软，捞起沥干。另按参考做法在锅底放少量水，加盖用中大火煮{sprouts}约 20 分钟至豆粒熟透，沥干。把{carrot}和{zucchini}切细条。' },
      { title: '炒菜和煎蛋', instructions: '用一半{oil}先炒胡萝卜条约 1 分钟，再放西葫芦条炒约 1 分钟至变软。用余油煎{egg}，中小火加盖约 4 分钟，至蛋黄、蛋白都凝固。' },
      { title: '调辣酱并拌饭', instructions: '搅匀{chili-paste}、{sesame-oil}和{vinegar}。备好热的{rice}，分碗铺上蔬菜和煎蛋，撒{sesame}，吃的时候拌进辣酱。' }
    ]
  },
  {
    ...illustrated,
    id: '葱油鸡饭', image: '/assets/dish-rice-08.jpg', tones: ['不辣'], restricted: ['鸡肉', '大豆', '小麦'],
    description: '葱油香气鲜明，鸡肉嫩滑，和热米饭很搭。',
    servings: 2, time: '约 35 分钟',
    energyNote: '按熟米饭、去骨鸡腿肉和全量葱油估算。',
    caution: '确认鸡肉最厚处达到 74°C，拿蒸盘时防烫。擦干葱后再入油锅，生抽按包装核对大豆和小麦。',
    tip: '把蒸盘里带鲜味的清汁和葱油拌匀，淋到鸡肉和米饭上。',
    recipeSource: 'https://charwok.com/cn/scallion-oil-chicken/',
    preparationSources: cookingTemperatures,
    ingredients: [
      food('chicken', '去骨去皮鸡腿肉', 300, 144), food('rice', '熟米饭', 320, 130),
      seasoning('scallion', '小葱', 50, 32), seasoning('ginger', '姜', 10, 80),
      seasoning('soy', '生抽', 14, 53), seasoning('oil', '玉米油', 15, 884),
      potWater('蒸鸡用水', '低于蒸架且足够蒸 20 分钟')
    ],
    tools: [tool('steamer', '蒸锅', '口'), tool('plate', '耐热深盘', '个'), wok, knife, thermometer],
    steps: [
      { title: '上锅蒸鸡', instructions: '取{chicken}切成约 3 厘米的块，和切片的{ginger}一起码到耐热深盘。蒸锅加水，水量{pot-water:amount}。水开后蒸约 15–20 分钟，确认最厚处达到 74°C。' },
      { title: '熬葱油', instructions: '将{scallion}擦干，葱白切短段，葱绿切碎。用{oil}小火炒葱白至浅黄，关火后拌入葱绿。' },
      { title: '装饭、淋葱油', instructions: '把{rice}热透装碗，铺上蒸熟的鸡肉。将稍凉的葱油与{soy}及少量蒸鸡汁拌匀，淋到碗里。' }
    ]
  },
  {
    ...illustrated,
    id: '豌豆菜饭', image: '/assets/dish-rice-09.jpg', tones: ['清淡', '不辣'], restricted: [],
    description: '豌豆带着自然清甜，青菜和米饭一起吃，口味清爽。',
    servings: 2, time: '约 45 分钟',
    energyNote: '按干米、去荚豌豆、青菜和炒菜用油估算。',
    caution: '冷冻豌豆按包装说明充分煮熟。电饭煲启盖时留意蒸汽。',
    tip: '青菜单独炒好再拌进饭里，菜叶颜色更鲜，菜梗也能保持脆嫩。',
    recipeSource: 'https://www.jitco.or.jp/webtomo/pdf/recipe_Chinese2013_04_2.pdf',
    ingredients: [
      food('rice', '大米', 140, 365), food('peas', '豌豆粒', 130, 81), food('greens', '上海青', 180, 13),
      water('water', '煮饭用水', 190), seasoning('oil', '玉米油', 9, 884), seasoning('salt', '盐', 2, 0)
    ],
    tools: [cooker, wok, spatula, knife],
    steps: [
      { title: '煮豌豆饭', instructions: '淘洗{rice}并沥水，放电饭煲内，加{water}和洗净的{peas}。按普通煮饭键，等程序结束提示。' },
      { title: '把青菜炒熟', instructions: '{greens}洗净切碎，菜梗和菜叶分开。用{oil}先炒菜梗，再下菜叶，熟透后加{salt}。' },
      { title: '趁热拌匀', instructions: '饭煮到米粒柔软、豌豆熟透时开盖。放进炒好的青菜拌匀，趁热盛出。' }
    ]
  },
  {
    ...illustrated,
    id: '番茄牛肉面', image: '/assets/dish-noodle-01.jpg', tones: ['不辣', '酸甜'], restricted: ['牛肉', '小麦'],
    description: '番茄汤底酸甜，软糯的牛肉和有嚼劲的面条适合一起吃。',
    servings: 2, time: '约 1 小时 45 分钟',
    energyNote: '按干面条、生牛腩和全量番茄汤估算。',
    caution: '使用小麦面条。汤锅保持微沸，开盖时避开蒸汽，炖煮期间留意水量。',
    tip: '先炒碎一半番茄，再把另一半切块留到最后下锅，汤味浓也吃得到果肉。',
    recipeSource: 'https://omnivorescookbook.com/chinese-tomato-beef-soup/',
    ingredients: [
      food('noodles', '干小麦面条', 160, 348), food('beef', '牛腩', 300, 205), food('tomato', '番茄', 400, 18),
      seasoning('ginger', '姜', 10, 80), seasoning('oil', '玉米油', 8, 884), seasoning('salt', '盐', 4, 0),
      seasoning('sugar', '白糖', 4, 387), water('water', '煮汤用水', 850), potWater('焯牛肉和煮面用水', '能没过食材')
    ],
    tools: [pot, noodlePot, strainer, knife],
    steps: [
      { title: '给牛肉焯水', instructions: '把{beef}切成 2–3 厘米块，冷水下锅，水量{pot-water:amount}。煮开后撇去浮沫，捞出牛肉。' },
      { title: '炖番茄牛肉汤', instructions: '{tomato}切块。汤锅用{oil}炒香切片的{ginger}和一半番茄块，把番茄压出汁后倒入{water}。放入牛肉，小火加盖炖 70–85 分钟至软。' },
      { title: '煮面、合碗', instructions: '汤中倒入剩余番茄煮软，加{salt}和{sugar}。另用清水将{noodles}煮熟，沥干后分碗，浇上番茄汤并放入牛肉块。' }
    ]
  },
  {
    ...illustrated,
    id: '担担面', image: '/assets/dish-noodle-02.jpg', tones: ['辣', '浓香'],
    restricted: ['花生', '芝麻', '猪肉', '辣椒', '小麦', '大豆'],
    description: '麻辣酱汁裹住面条，肉末和花生碎让酱香更突出。',
    servings: 2, time: '约 25 分钟',
    energyNote: '按干面、肉末和整份拌面酱估算，包含花生碎。',
    caution: '花生、芝麻、生抽与面条分别带入忌口项，核对辣椒油和碎米芽菜配料。猪肉末中心至少达到 71°C。',
    tip: '芝麻酱先拌匀再用适量面汤化开。面条捞出后马上和酱汁拌合，酱汁更均匀。',
    recipeSource: 'https://thewoksoflife.com/dan-dan-noodles/',
    preparationSources: cookingTemperatures,
    ingredients: [
      food('noodles', '干小麦面条', 160, 348), food('pork', '猪肉末', 130, 240), food('greens', '小白菜', 120, 13),
      food('peanuts', '熟花生碎', 18, 587), seasoning('preserved-greens', '碎米芽菜', 18, 90),
      seasoning('sesame-paste', '纯芝麻酱', 24, 595), seasoning('chili-oil', '辣椒油', 18, 884),
      seasoning('soy', '生抽', 16, 53), seasoning('oil', '玉米油', 7, 884), seasoning('garlic', '蒜', 8, 149),
      seasoning('peppercorn', '花椒粉', 1, 300), seasoning('vinegar', '无调味米醋', 8, 18),
      potWater('煮面用水', '能没过面条')
    ],
    tools: [noodlePot, strainer, wok, spatula, bowl, knife, thermometer],
    steps: [
      { title: '炒肉臊', instructions: '用{oil}中火炒散{pork}，确认肉末中心达到至少 71°C。把{preserved-greens}另炒几分钟至香，再与肉末拌匀。' },
      { title: '拌麻辣底料', instructions: '搅匀{sesame-paste}、{chili-oil}、{soy}、{vinegar}和{peppercorn}，再拌入切碎的{garlic}。' },
      { title: '煮面装碗', instructions: '水量{pot-water:amount}。水开后下{noodles}，按包装用时煮至没有硬芯，最后下洗好的{greens}烫至变软。舀少量面汤把底料调开，再加入沥干的面条和青菜，铺肉臊，撒{peanuts}后拌匀。' }
    ]
  },
  {
    ...illustrated,
    id: '日式乌冬面', image: '/assets/dish-noodle-04.jpg', tones: ['清淡', '不辣'], restricted: ['小麦', '鱼', '大豆'],
    description: '粗乌冬面有弹性，清汤带一点日式高汤的鲜味。',
    servings: 2, time: '约 15 分钟',
    energyNote: '按冷冻乌冬、昆布鲣鱼高汤与调味料估算。',
    caution: '乌冬和生抽可能含小麦，鲣鱼高汤含鱼。即食汤料用前核对配料并按包装稀释。',
    tip: '乌冬面和汤分开煮，沥掉面水再入汤，汤色更清。',
    recipeSource: 'https://www.justonecookbook.com/udon-noodle-soup/',
    ingredients: [
      food('noodles', '冷冻乌冬面', 400, 135), food('dashi', '无盐昆布鲣鱼高汤', 650, 6),
      food('spinach', '菠菜', 80, 23), seasoning('soy', '生抽', 18, 53),
      seasoning('mirin', '味醂', 16, 240), seasoning('scallion', '小葱', 8, 32),
      potWater('煮面用水', '能没过乌冬面')
    ],
    tools: [pot, noodlePot, strainer, knife],
    steps: [
      { title: '调汤底', instructions: '将{dashi}、{soy}和{mirin}煮至微沸，继续敞盖煮约 2 分钟。' },
      { title: '煮面和菠菜', instructions: '另起一锅水，水量{pot-water:amount}，按包装说明把{noodles}煮好并捞出。{spinach}洗净后在沸水中烫熟，沥干。' },
      { title: '盛面浇汤', instructions: '面条和菠菜分入碗中，浇上滚热的高汤，用切碎的{scallion}收尾。' }
    ]
  },
  {
    ...illustrated,
    id: '鸡丝米线', image: '/assets/dish-noodle-05.jpg', tones: ['清淡', '不辣'], restricted: ['鸡肉'],
    description: '细米线滑口，搭配撕开的鸡丝和清汤，滋味清鲜。',
    servings: 2, time: '约 40 分钟，另计米线浸泡',
    energyNote: '按干米线、去皮鸡腿肉和整份鸡汤估算。',
    caution: '鸡腿肉最厚处应达到 74°C。撕鸡丝前先把肉放至不烫手，另用干净餐具。',
    tip: '鸡汤保持微沸就好，可撇掉表面的浮沫和部分油花。',
    recipeSource: 'https://k.sina.com.cn/article_6421448105_17ebf85a900100sw59.html',
    preparationSources: cookingTemperatures,
    ingredients: [
      food('noodles', '干米线', 160, 352), food('chicken', '去骨去皮鸡腿肉', 250, 144),
      food('greens', '小白菜', 120, 13), seasoning('ginger', '姜', 12, 80),
      seasoning('scallion', '小葱', 12, 32), seasoning('salt', '盐', 4, 0),
      water('water', '鸡汤用水', 850), potWater('煮米线用水', '能没过米线')
    ],
    tools: [pot, noodlePot, strainer, knife, thermometer],
    steps: [
      { title: '煮清鸡汤', instructions: '{chicken}整片下锅，加{water}和切片的{ginger}。沸腾后撇沫，微沸煮约 20–25 分钟，确认肉最厚处达到 74°C 后取出。' },
      { title: '煮米线和青菜', instructions: '按包装说明泡好并煮熟{noodles}，煮制水量{pot-water:amount}。米线捞出后，将洗净的{greens}烫熟。' },
      { title: '撕鸡丝、合碗', instructions: '将鸡腿肉放至不烫手，顺着纤维撕成条。鸡汤拣去姜片，放{salt}煮开。米线、青菜与鸡丝分碗，浇汤后撒上切碎的{scallion}。' }
    ]
  },
  {
    ...illustrated,
    id: '兰州牛肉面', image: '/assets/dish-noodle-06.jpg', tones: ['辣'],
    restricted: ['牛肉', '小麦', '辣椒', '香菜'],
    description: '手拉面配清牛肉汤，牛肉片、萝卜和辣油各有层次。',
    servings: 2, time: '约 2 小时',
    energyNote: '家常版使用鲜拉面，按生牛腱、面条及辣椒油估算。',
    caution: '拉面通常含小麦。辣椒油选用菜籽油和辣椒制成的产品，核对配料表。',
    tip: '牛肉保持微沸慢炖，熟后稍放凉再逆着纹理切，片会更完整。',
    recipeSource: 'https://thewoksoflife.com/lanzhou-beef-noodle-soup/',
    ingredients: [
      food('noodles', '鲜小麦拉面', 240, 265), food('beef', '牛腱肉', 280, 176), food('radish', '白萝卜', 180, 18),
      seasoning('ginger', '姜', 12, 80), seasoning('anise', '八角', 2, 337),
      seasoning('peppercorn', '花椒粒', 1, 300), seasoning('salt', '盐', 5, 0),
      seasoning('chili-oil', '菜籽油辣椒油', 14, 884), seasoning('cilantro', '香菜', 10, 23),
      seasoning('garlic-sprouts', '青蒜苗', 12, 40), water('water', '牛肉汤用水', 1000),
      potWater('焯牛肉和煮面用水', '能没过食材')
    ],
    tools: [pot, noodlePot, strainer, knife],
    steps: [
      { title: '炖清牛肉汤', instructions: '{beef}整块冷水下锅焯开，撇沫后捞出。另取{water}入锅，加牛肉、切片的{ginger}、{anise}和{peppercorn}，微沸炖约 90–105 分钟至牛肉能扎透。' },
      { title: '切牛肉、煮萝卜', instructions: '捞出牛肉稍放凉并切薄片。用漏勺捞去香料，把{radish}切薄片后下汤煮至边缘透亮。加{salt}调味，保温备用。' },
      { title: '煮面并添辣油', instructions: '另起一锅清水，水量{pot-water:amount}，煮熟{noodles}。碗里放沥干的面、牛肉片和萝卜，浇牛肉汤，放切碎的{cilantro}、{garlic-sprouts}和{chili-oil}。' }
    ]
  },
  {
    ...illustrated,
    id: '虾仁河粉', image: '/assets/dish-noodle-07.jpg', tones: ['不辣'], restricted: ['虾', '大豆', '小麦'],
    description: '宽河粉软而有弹性，虾仁给整盘添了鲜甜。',
    servings: 2, time: '约 25 分钟',
    energyNote: '按鲜河粉、去壳虾仁和全量炒制用油估算。',
    caution: '虾仁炒至不透明，豆芽充分炒熟。生抽含大豆且可能含小麦，鲜河粉也应查看配料。',
    tip: '把河粉提前拆散，用锅铲轻托翻动。锅小时把河粉分批炒，比较不易碎。',
    recipeSource: 'https://healthyrecipes101.com/shrimp/recipe/shrimp-chow-fun/',
    ingredients: [
      food('noodles', '鲜宽河粉', 400, 145), food('shrimp', '去壳去虾线虾仁', 170, 85), food('sprouts', '绿豆芽', 100, 30),
      food('scallion', '小葱', 25, 32), seasoning('soy', '生抽', 20, 53), seasoning('oil', '玉米油', 16, 884),
      seasoning('starch', '玉米淀粉', 4, 381)
    ],
    tools: [wok, spatula, bowl, knife],
    steps: [
      { title: '拆散河粉，处理虾仁', instructions: '轻轻拆散{noodles}。擦干{shrimp}后拌上{starch}。{sprouts}洗净沥水，{scallion}切段。' },
      { title: '炒熟虾仁和豆芽', instructions: '炒锅用一半{oil}把虾仁炒到不透明，先盛出。补余油炒香葱白，把豆芽炒软至熟透。' },
      { title: '快炒合味', instructions: '下河粉翻匀，沿锅边淋{soy}。河粉炒热后让虾仁回锅，加入葱绿翻几下即盛出。' }
    ]
  },
  {
    ...illustrated,
    id: '香菇青菜面', image: '/assets/dish-noodle-08.jpg', tones: ['清淡', '不辣'], restricted: ['蘑菇', '小麦'],
    description: '香菇提供汤底的鲜味，青菜和面条一起吃，口味清淡。',
    servings: 2, time: '约 25 分钟',
    energyNote: '按干面、鲜香菇和煮汤用油估算。',
    caution: '使用来源明确的食用香菇并煮熟。干小麦面条含小麦。',
    tip: '香菇片先炒到微黄再煮，清水也能煮出有香气的汤底。',
    recipeSource: 'https://www.epicurious.com/recipes/food/views/shiitake-bok-choy-soup-with-noodles-100870',
    ingredients: [
      food('noodles', '干小麦面条', 160, 348), food('mushroom', '鲜香菇', 180, 34), food('greens', '小白菜', 160, 13),
      seasoning('oil', '玉米油', 8, 884), seasoning('garlic', '蒜', 6, 149), seasoning('salt', '盐', 4, 0),
      water('water', '菌菇汤用水', 850), potWater('煮面用水', '能没过面条')
    ],
    tools: [pot, noodlePot, strainer, knife],
    steps: [
      { title: '切香菇和青菜', instructions: '洗净{mushroom}后去硬蒂，切成薄片。{greens}洗净切段，梗与叶分开。' },
      { title: '煮香菇汤', instructions: '汤锅里用{oil}炒香切片的{garlic}，加入香菇翻炒出香味。倒入{water}，烧开后小火煮 8–10 分钟。依次放青菜梗和叶煮熟，加{salt}调味。' },
      { title: '另锅煮面', instructions: '另烧水煮熟{noodles}，水量{pot-water:amount}。面条捞进碗里，取香菇和青菜铺在面上，浇热汤。' }
    ]
  },
  {
    ...illustrated,
    id: '麻酱凉面', image: '/assets/dish-noodle-09.jpg', tones: ['浓香', '不辣'], restricted: ['芝麻', '花生', '小麦', '大豆'],
    description: '浓稠麻酱拌凉面，黄瓜丝增加脆感，适合想吃凉口时。',
    servings: 2, time: '约 20 分钟',
    energyNote: '按干面及全部芝麻花生拌酱估算。',
    caution: '配方含芝麻、花生、小麦和大豆。熟面用冷的饮用水过凉，沥干后及时食用。',
    tip: '先把温饮用水分几次拌进酱里，等芝麻酱顺滑再放其他调味料。',
    recipeSource: 'https://thewoksoflife.com/cold-sesame-noodles/',
    ingredients: [
      food('noodles', '干小麦面条', 160, 348), food('cucumber', '黄瓜', 150, 15),
      seasoning('sesame-paste', '纯芝麻酱', 30, 595), seasoning('peanut-butter', '无糖花生酱', 18, 588),
      seasoning('soy', '生抽', 16, 53), seasoning('vinegar', '无调味米醋', 10, 18),
      seasoning('sugar', '白糖', 4, 387), seasoning('garlic', '蒜', 5, 149),
      water('water', '调酱用温饮用水', 45), potWater('煮面用水', '能没过面条')
    ],
    tools: [noodlePot, strainer, bowl, knife],
    steps: [
      { title: '调芝麻花生酱', instructions: '搅匀{sesame-paste}和{peanut-butter}，分次打入{water}，再加{soy}、{vinegar}、{sugar}和磨碎的{garlic}。' },
      { title: '煮面过凉', instructions: '煮面水量{pot-water:amount}。水开后下{noodles}，按这款面条的包装说明计时。熟透后沥水，用冷的饮用水快速过凉，再沥干。' },
      { title: '切黄瓜并拌面', instructions: '洗净{cucumber}，切细丝。把拌好的酱分到面碗，铺黄瓜丝，吃前再拌开。' }
    ]
  }
]
