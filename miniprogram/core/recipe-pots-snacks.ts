import type { PreparationItem, Recipe } from './recipes'

const safeCooking = {
  label: '食材熟度参考',
  url: 'https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures'
}

const illustrated = {
  servings: 2, photoCredit: 'AI 生成的成品示意', photoSource: '', photoLicense: '', nutritionSource: '',
  preparationSources: [], shops: { meituan: [], taobao: [], douyin: [] }
}

type Ingredient = Recipe['ingredients'][number]

const food = (id: string, name: string, amount: number, kcalPer100g: number): Ingredient =>
  ({ id, name, amount, kcalPer100g, unit: '克', group: 'food' })
const seasoning = (id: string, name: string, amount: number, kcalPer100g: number): Ingredient =>
  ({ id, name, amount, kcalPer100g, unit: '克', group: 'seasoning' })
const water = (id: string, name: string, amount: number): Ingredient =>
  ({ id, name, amount, kcalPer100g: 0, unit: '毫升', group: 'food' })
const cookingWater = (id: string, name: string, amountHint: string): Ingredient =>
  ({ ...water(id, name, 0), unit: '', amountHint })
const tool = (id: string, name: string, unit: string): PreparationItem =>
  ({ id, name, unit, amount: 1, group: 'tools', scale: 'fixed' })

const thermometer = tool('thermometer', '食品温度计', '支')
const knifeBoard = tool('knife-board', '刀和砧板', '套')
const pot = tool('pot', '带盖炖锅', '口')
const pan = tool('pan', '平底煎锅', '口')
const bowl = tool('bowl', '搅拌碗', '个')
const pin = tool('pin', '擀面杖', '根')
const steamer = tool('steamer', '蒸锅', '口')
const ladle = tool('ladle', '汤勺', '把')

// 菜谱用两人份家用锅具估算，能量按投入的原料计算。
export const potSnackRecipes: Recipe[] = [
  {
    ...illustrated,
    id: '番茄牛腩锅', image: '/assets/dish-pot-01.jpg', tones: ['酸甜', '不辣'], restricted: ['牛肉'],
    description: '牛腩小火炖软，番茄一部分煮化入汤，一部分保留成块。', time: '约 2 小时',
    energyNote: '按修去明显肥油的牛腩和整锅汤估算，米饭另计。',
    caution: '牛腩炖到软烂前，确认中心已达 63°C 且在锅中继续炖过至少 3 分钟。开盖时避开蒸汽。',
    tip: '番茄分次下锅，先下的炒出汁，后下的保留果肉和酸香。',
    recipeSource: 'https://tv.cctv.com/2015/12/02/VIDE1449018491729102.shtml',
    preparationSources: [safeCooking],
    ingredients: [
      food('beef', '牛腩', 350, 210), food('tomato', '熟番茄', 460, 18),
      seasoning('oil', '菜籽油', 9, 884), seasoning('ginger', '姜', 8, 80),
      seasoning('garlic', '蒜', 8, 149), seasoning('salt', '盐', 3, 0),
      water('broth', '炖肉用热水', 550), cookingWater('blanch', '焯肉用冷水', '能没过牛腩')
    ],
    tools: [pot, ladle, knifeBoard, thermometer],
    steps: [
      { title: '切块焯水', instructions: '将{beef}切成约 3 厘米的块，放入{blanch:name}，水位以{blanch:amount}为准。煮开后撇去浮沫，再煮 2 分钟，捞出沥干。' },
      { title: '炒番茄炖牛腩', instructions: '{tomato}去蒂切块。锅中加{oil}，把切片的{ginger}和{garlic}炒香，放约三分之二番茄炒出汁。加牛腩和{broth}，烧开后盖锅留缝，小火炖 80–95 分钟至肉块能被筷子穿透。' },
      { title: '放入剩余番茄', instructions: '加入剩下的番茄再炖约 10 分钟，牛腩炖软后加{salt}。汤太稠时可补一点热水，再煮开。' }
    ]
  },
  {
    ...illustrated,
    id: '韩式泡菜锅', image: '/assets/dish-pot-03.jpg', tones: ['辣'], restricted: ['辣椒', '猪肉', '大豆', '小麦'],
    description: '泡菜和五花肉一起煮出酸辣汤底，最后加嫩豆腐。', time: '约 40 分钟',
    energyNote: '按五花肉、豆腐和全部锅底估算，米饭另计。',
    caution: '泡菜选配料表无鱼露、虾酱的款式。生抽含大豆、常含小麦。肉中心至少达 63°C，并在锅中继续炖至少 3 分钟。',
    tip: '泡菜已有咸味，先试汤，再决定是否加剩余的生抽。',
    recipeSource: 'https://www.maangchi.com/recipe/kimchi-jjigae',
    preparationSources: [safeCooking],
    ingredients: [
      food('pork', '去皮五花肉', 150, 518), food('kimchi', '辣白菜（无鱼虾配料，含汁）', 200, 24),
      food('tofu', '嫩豆腐', 220, 61), food('onion', '洋葱', 60, 40),
      seasoning('garlic', '蒜', 8, 149), seasoning('scallion', '小葱', 10, 32),
      seasoning('flakes', '韩式辣椒粉', 4, 282), seasoning('soy', '生抽', 9, 53),
      water('broth', '煮锅用水', 500)
    ],
    tools: [pot, ladle, knifeBoard, thermometer],
    steps: [
      { title: '切肉和泡菜', instructions: '将{pork}切成约半厘米厚的片。把{kimchi}切成一口大小，泡菜汁留用。{onion}切丝，{garlic}切末。' },
      { title: '炖出泡菜味', instructions: '中火用五花肉煸出少量油，放洋葱、蒜和泡菜炒约 3 分钟。倒入泡菜汁、{broth}、{flakes}和大部分{soy}。烧开后小火煮 18–22 分钟。' },
      { title: '加豆腐和葱', instructions: '将{tofu}切厚片入锅，保持微沸 5–7 分钟。确认猪肉达到熟度后尝汤，按口味加余下生抽，放切段的{scallion}再煮片刻。' }
    ]
  },
  {
    ...illustrated,
    id: '川味牛油火锅', image: '/assets/dish-pot-04.jpg', tones: ['辣', '浓香'], restricted: ['辣椒', '牛肉', '芝麻', '大豆', '小麦'],
    description: '牛油炒香豆瓣和花椒，麻辣汤里分批涮牛肉、土豆和白菜。', time: '备菜及熬底约 35 分钟',
    energyNote: '按涮菜、全部牛油锅底和蘸料估算，少喝锅底时实际摄入会更低。',
    caution: '生肉与熟食用不同夹具。用整块牛肉切片，涮到中心至少 63°C，捞出静置 3 分钟。豆瓣酱和生抽留意大豆、小麦成分。',
    tip: '蘸料的生抽可以先放一部分。每次少下几片肉，锅底较容易恢复沸腾。',
    recipeSource: 'https://thewoksoflife.com/hot-pot/',
    preparationSources: [safeCooking],
    ingredients: [
      food('beef', '整切牛肉薄片', 250, 180), food('potato', '去皮土豆', 180, 77),
      food('cabbage', '大白菜', 180, 16), food('tofu', '北豆腐', 150, 98),
      seasoning('tallow', '牛油', 28, 902), seasoning('paste', '郫县辣豆瓣酱', 24, 230),
      seasoning('chili', '干辣椒', 6, 282), seasoning('peppercorn', '花椒', 3, 300),
      seasoning('ginger', '姜', 10, 80), seasoning('garlic', '蒜', 10, 149),
      seasoning('sesame', '芝麻油', 12, 884), seasoning('soy', '生抽', 12, 53),
      water('base', '熬锅底用热水', 760)
    ],
    tools: [pot, knifeBoard, thermometer, tool('raw-tongs', '夹生肉的夹子', '把'), tool('cooked-ladle', '捞熟食的漏勺', '把')],
    steps: [
      { title: '备好涮料', instructions: '{beef}单独装盘冷藏待用。把{potato}切薄片，{cabbage}洗净分开菜梗和叶子，{tofu}切厚片。' },
      { title: '炒香锅底', instructions: '小火化开{tallow}，加{paste}慢炒出红油。放{chili}、{peppercorn}、切片的{ginger}和一半切碎的{garlic}炒香。离火分次倒入{base}，再煮开并小火熬约 10 分钟。' },
      { title: '调蘸料分批涮', instructions: '用剩余蒜末、{sesame}和{soy}调蘸汁。先下土豆、菜梗和豆腐，煮软后加白菜叶。汤恢复沸腾后再分批涮牛肉，熟肉用干净漏勺捞到另一只盘里。' }
    ]
  },
  {
    ...illustrated,
    id: '鲜虾粉丝煲', image: '/assets/dish-pot-05.jpg', tones: ['不辣'], restricted: ['虾', '大豆', '小麦'],
    description: '虾仁和白菜铺在粉丝上，盖锅焖几分钟，粉丝吸进鲜咸汤汁。', time: '约 30 分钟',
    energyNote: '按干粉丝、去壳虾仁和全部调味料估算。',
    caution: '虾仁煮到虾肉完全不透明再出锅。生抽含大豆且常含小麦，买粉丝也要看配料。',
    tip: '粉丝只泡到能弯折。入锅后留一点汁，余温会继续收干。',
    recipeSource: 'https://hk.lkk.com/zh-hk/recipes/shrimp-with-vermicelli-casserole',
    preparationSources: [safeCooking],
    ingredients: [
      food('shrimp', '去壳去虾线的虾仁', 200, 85), food('noodles', '干绿豆粉丝', 95, 351),
      food('cabbage', '大白菜', 160, 16), seasoning('oil', '菜籽油', 10, 884),
      seasoning('soy', '生抽', 17, 53), seasoning('ginger', '姜', 8, 80),
      seasoning('garlic', '蒜', 8, 149), seasoning('scallion', '小葱', 10, 32),
      water('broth', '焖煮用水', 235), cookingWater('soak', '泡粉丝用温水', '能没过干粉丝')
    ],
    tools: [pot, knifeBoard, bowl, tool('strainer', '沥水筛', '个')],
    steps: [
      { title: '泡粉丝和切配菜', instructions: '用{soak:name}浸泡{noodles}，水位以{soak:amount}为准。泡软后捞出剪短。{cabbage}切细，{shrimp}用厨房纸按干。' },
      { title: '铺底焖煮', instructions: '锅里加{oil}，炒香切碎的{ginger}和{garlic}，下白菜炒软。加混合好的{broth}和{soy}，汤开后放粉丝，铺上虾仁。' },
      { title: '确认熟度', instructions: '盖锅中小火焖 4–6 分钟，中间把虾翻面。确认虾肉完全不透明，粉丝柔软且锅底略带汁，撒切碎的{scallion}即可。' }
    ]
  },
  {
    ...illustrated,
    id: '日式寿喜锅', image: '/assets/dish-pot-06.jpg', tones: ['浓香', '不辣'], restricted: ['牛肉', '鸡蛋', '大豆', '小麦', '蘑菇'],
    description: '牛肉和豆腐煮进咸甜酱汁，香菇和大白菜给锅底添鲜。', time: '约 35 分钟',
    energyNote: '含全量酱汁和锅中煮熟的鸡蛋，另配主食时单独计算。',
    caution: '选整切牛肉，熟透度用中心至少 63°C、静置 3 分钟核对。鸡蛋入锅煮至蛋白蛋黄凝固。酱油含大豆且通常含小麦。',
    tip: '先煎葱白和豆腐能让锅底更香。味醂按标示可能含酒精，配方用的酱汁无需收干。',
    recipeSource: 'https://www.justonecookbook.com/sukiyaki/',
    preparationSources: [safeCooking],
    ingredients: [
      food('beef', '整切牛肉薄片', 220, 180), food('tofu', '北豆腐', 180, 98),
      food('mushroom', '鲜香菇', 100, 34), food('cabbage', '大白菜', 160, 16),
      food('egg', '鸡蛋（去壳计重）', 100, 143), food('scallion', '大葱', 45, 32),
      seasoning('oil', '菜籽油', 6, 884), seasoning('soy', '生抽', 35, 53),
      seasoning('mirin', '味醂', 40, 226), seasoning('sugar', '白糖', 12, 387),
      water('sauce', '调酱汁用水', 150)
    ],
    tools: [tool('shallow-pot', '宽口锅', '口'), knifeBoard, bowl, thermometer],
    steps: [
      { title: '切配并调汁', instructions: '将{cabbage}切宽条、{mushroom}去蒂、{scallion}切段。葱白和葱绿分放。混合{sauce}、{soy}、{mirin}与{sugar}。' },
      { title: '煎出葱香', instructions: '用{oil}煎香葱白，再放切厚片的{tofu}，煎到两面微黄。加酱汁，烧开后放香菇和大白菜，煮 6–8 分钟至软。' },
      { title: '煮鸡蛋和牛肉', instructions: '加入葱绿后逐个磕入鸡蛋，每人约一只，去壳共约{egg:amount}。盖锅煮到蛋白和蛋黄凝固。加入{beef}分批涮熟，按熟度要求捞到洁净盘里，再配豆腐和菜分食。' }
    ]
  },
  {
    ...illustrated,
    id: '土豆炖鸡锅', image: '/assets/dish-pot-07.jpg', tones: ['不辣'], restricted: ['鸡肉', '大豆', '小麦'],
    description: '鸡腿肉先煸一下再炖，土豆软糯，汤汁可以拌饭。', time: '约 45 分钟',
    energyNote: '按去骨鸡腿肉和全部土豆、汤汁估算，主食另计。',
    caution: '鸡肉最厚处须达到至少 74°C。切生鸡肉的刀和砧板要与即食食物分开。生抽含大豆且常含小麦。',
    tip: '土豆延后下锅，煮到筷子能穿过即可，继续大火翻动容易碎。',
    recipeSource: 'https://tasteasianfood.com/chicken-with-potatoes/',
    preparationSources: [safeCooking],
    ingredients: [
      food('chicken', '去皮去骨鸡腿肉', 300, 144), food('potato', '去皮土豆', 270, 77),
      food('carrot', '胡萝卜', 100, 41), seasoning('oil', '菜籽油', 10, 884),
      seasoning('soy', '生抽', 16, 53), seasoning('ginger', '姜', 8, 80),
      seasoning('garlic', '蒜', 6, 149), seasoning('salt', '盐', 2, 0),
      water('broth', '炖鸡用热水', 360)
    ],
    tools: [pot, tool('spatula', '锅铲', '把'), knifeBoard, thermometer],
    steps: [
      { title: '切出大小一致的块', instructions: '{potato}和{carrot}切成约 2 厘米的块。另用洁净刀板把{chicken}切成约 3 厘米的块，按干表面。' },
      { title: '煸后加水炖', instructions: '锅中放{oil}，中火翻炒鸡块约 4 分钟。加切片的{ginger}和{garlic}炒到闻见香味，倒入{soy}与{broth}，煮开后小火炖 10 分钟。' },
      { title: '加土豆收汁', instructions: '放土豆和胡萝卜再炖约 15 分钟。确认鸡肉已达 74°C，土豆可被筷子穿过，再开盖稍收汁，放{salt}调味。' }
    ]
  },
  {
    ...illustrated,
    id: '萝卜牛肉锅', image: '/assets/dish-pot-08.jpg', tones: ['清淡', '不辣'], restricted: ['牛肉'],
    description: '牛肉和白萝卜分时下锅，牛肉炖软，萝卜仍能夹起来。', time: '约 2 小时',
    energyNote: '按修去明显肥油的牛肉和全部汤汁估算，撇去浮油后实际热量会更低。',
    caution: '牛肉中心至少达 63°C 并继续加热至少 3 分钟，炖至软烂再出锅。盛汤前先取出葱段和姜片。',
    tip: '用小火保持锅面微动，能减少汤里的碎沫；白萝卜最后下，汤仍有清甜味。',
    recipeSource: 'https://www.daydaycook.com/zh-Hans/recipe/beef-brisket-and-radish-in-stew',
    preparationSources: [safeCooking],
    ingredients: [
      food('beef', '牛腩', 320, 210), food('radish', '白萝卜', 350, 18),
      seasoning('ginger', '姜', 12, 80), seasoning('scallion', '大葱', 20, 32),
      seasoning('salt', '盐', 3, 0), water('broth', '煮汤用清水', 750),
      cookingWater('blanch', '焯牛肉用冷水', '能没过牛肉')
    ],
    tools: [pot, ladle, knifeBoard, thermometer],
    steps: [
      { title: '焯去浮沫', instructions: '将{beef}切成约 3 厘米的块，放入{blanch:name}，水位以{blanch:amount}为准。煮开撇沫，捞出牛肉并倒掉焯水。' },
      { title: '小火炖肉', instructions: '锅中加入牛肉、切片的{ginger}、切段的{scallion}与{broth}。煮开后留盖缝，小火炖约 75–90 分钟到牛肉接近软烂。' },
      { title: '下萝卜煮透', instructions: '{radish}去皮切约 3 厘米滚刀块，下锅再煮 20–25 分钟至萝卜略透、牛肉软烂。去掉葱姜，撇浮油并加{salt}。' }
    ]
  },
  {
    ...illustrated,
    id: '砂锅鱼头', image: '/assets/dish-pot-09.jpg', tones: ['浓香', '不辣'], restricted: ['鱼', '大豆', '小麦'],
    description: '先煎鱼头，再和豆腐同炖，汤浓鲜，豆腐软嫩。', time: '约 45 分钟',
    energyNote: '鱼头用带骨重量备料，热量按约四成可食部分和全量用油估算。',
    caution: '鱼头厚肉中心至少 63°C。吃时小心鱼骨和碎刺。生抽含大豆且常含小麦。',
    tip: '鱼头表面按干再煎。先在煎锅煎香，再放进已热的汤里，有利于保持鱼头完整。',
    recipeSource: 'https://news.cctv.com/2024/09/22/ARTIaNmKgMDVZHR2kWjXLqQO240922.shtml',
    preparationSources: [safeCooking],
    ingredients: [
      food('fish', '去鳃对剖的鳙鱼头（带骨）', 500, 45), food('tofu', '北豆腐', 220, 98),
      seasoning('oil', '菜籽油', 12, 884), seasoning('ginger', '姜', 12, 80),
      seasoning('scallion', '大葱', 16, 32), seasoning('soy', '生抽', 12, 53),
      seasoning('salt', '盐', 2, 0), water('broth', '煮汤用水', 680)
    ],
    tools: [tool('clay-pot', '可直火砂锅', '口'), pan, knifeBoard, thermometer],
    steps: [
      { title: '处理鱼头和豆腐', instructions: '把{fish}内侧残留的血污刮净，用厨房纸按干。{tofu}切厚片，{ginger}切片，{scallion}切段。' },
      { title: '先煎鱼后烧汤', instructions: '煎锅加{oil}，鱼头两面各煎约 2–3 分钟，放姜片炒香。砂锅用小火将{broth}加热到微沸，转入鱼头和姜片，加入葱段和{soy}。' },
      { title: '加豆腐同炖', instructions: '保持微沸煮约 12 分钟，再放豆腐煮 7–9 分钟。确认鱼头厚肉已达 63°C，加{salt}调味，盛汤前留意碎鱼骨。' }
    ]
  },
  {
    ...illustrated,
    id: '白菜丸子煲', image: '/assets/dish-pot-10.jpg', tones: ['不辣'], restricted: ['猪肉', '大豆', '小麦'],
    description: '手搅猪肉丸在白菜汤里定形，菜梗软甜，肉丸鲜嫩。', time: '约 30 分钟',
    energyNote: '按原方猪肉末、白菜和汤汁估算，主食另计。',
    caution: '用温度计检查最大一个丸子的馅心，应至少达到 71°C。生抽含大豆且常含小麦。',
    tip: '肉馅搅到能粘在勺背，用蘸水的勺子舀成丸子。下锅后先让表面定形再轻推。',
    recipeSource: 'https://thewoksoflife.com/lions-head-meatballs/',
    preparationSources: [safeCooking],
    ingredients: [
      food('pork', '猪肉末', 220, 240), food('cabbage', '大白菜', 280, 16),
      seasoning('soy', '生抽', 13, 53), seasoning('starch', '玉米淀粉', 9, 381),
      seasoning('ginger', '姜', 6, 80), seasoning('scallion', '小葱', 14, 32),
      seasoning('salt', '盐', 2, 0), water('mix-water', '拌馅用冷水', 25),
      water('broth', '煮汤用水', 600)
    ],
    tools: [pot, bowl, tool('spoon', '整形用勺', '把'), knifeBoard, thermometer],
    steps: [
      { title: '搅拌肉馅', instructions: '在{pork}中加{soy}和切末的{ginger}、{scallion}。分次加入{mix-water}搅到吸收，最后拌入{starch}，搅至黏稠。' },
      { title: '白菜打底下丸子', instructions: '把{cabbage}的菜梗切条、菜叶撕块。用{broth}先煮菜梗约 3 分钟，转微沸，将肉馅舀成约 3 厘米直径的丸子逐个下锅。' },
      { title: '煮透后调味', instructions: '丸子表面定形后轻推，微沸煮约 8–10 分钟。快熟时加入菜叶，最大的丸子中心达到 71°C 后用{salt}调味。' }
    ]
  },
  {
    ...illustrated,
    id: '鲜肉生煎', image: '/assets/dish-snack-01.jpg', tones: ['浓香', '不辣'], restricted: ['猪肉', '小麦', '芝麻', '大豆'],
    description: '发面包入葱姜肉馅，盖锅水煎至熟，再收干水分煎脆底。', time: '约 1 小时 30 分钟',
    energyNote: '按面粉、猪肉馅和全部煎油估算，每人约 4 个。',
    caution: '挑最大一个测馅心，须达到至少 71°C。加水后及时盖锅，揭盖避开蒸汽和溅油。',
    tip: '炒锅底部正中受热偏强，宜用厚底平锅。生坯之间留点空隙，熟后容易铲起。',
    recipeSource: 'https://thewoksoflife.com/shanghai-pan-fried-pork-buns-shengjian-mantou/',
    preparationSources: [safeCooking],
    ingredients: [
      food('flour', '中筋面粉', 150, 364), food('yeast', '即发干酵母', 2, 325),
      food('pork', '猪肉末', 155, 250), seasoning('sugar', '白糖', 5, 387),
      seasoning('soy', '生抽', 12, 53), seasoning('ginger', '姜', 5, 80),
      seasoning('scallion', '小葱', 15, 32), seasoning('sesame', '熟白芝麻', 6, 573),
      seasoning('oil', '菜籽油', 12, 884), water('dough', '和面用温水', 80),
      water('filling', '拌馅用冷水', 26), water('pan-water', '水煎用清水', 105)
    ],
    tools: [tool('lidded-pan', '带盖平底锅', '口'), bowl, pin, knifeBoard, thermometer],
    steps: [
      { title: '和面发酵', instructions: '混合{flour}、{yeast}与{sugar}，加入{dough}揉成团，盖住放到温暖处发至约 1.5 倍大。' },
      { title: '搅馅包生坯', instructions: '将{pork}与{soy}、切碎的{ginger}和{scallion}搅匀。分次加{filling}搅至黏稠，盖好冷藏待用。面团排气后按每人 4 个分剂，擀成中间稍厚的圆皮，均分肉馅包紧。盖好再醒约 10 分钟。' },
      { title: '先蒸熟再煎脆', instructions: '平底锅加{oil}，摆入生坯，中小火煎至底部微黄。沿锅边倒{pan-water}至约包子高度四分之一，分批时水也分用。迅速盖锅焖 8–10 分钟，馅心达到 71°C 后揭盖收干，撒{sesame}，煎脆底部。' }
    ]
  },
  {
    ...illustrated,
    id: '煎饼果子', image: '/assets/dish-snack-03.jpg', tones: ['不辣'], restricted: ['小麦', '鸡蛋', '大豆'],
    description: '绿豆面糊摊成薄饼，铺上鸡蛋和薄脆，折起来趁热吃。', time: '约 25 分钟',
    energyNote: '按自调面糊、鸡蛋、薄脆和甜面酱估算，每人一张。',
    caution: '鸡蛋完全凝固再折饼。甜面酱和薄脆须看包装配料，常见版本含小麦，部分也含大豆。',
    tip: '锅刚热的时候用勺背摊薄，面糊容易推匀。薄脆最后放，能多保留一点脆感。',
    recipeSource: 'https://redhousespice.com/jian-bing-chinese-crepes/',
    preparationSources: [safeCooking],
    ingredients: [
      food('mung', '绿豆面粉', 65, 347), food('flour', '中筋面粉', 35, 364),
      food('egg', '鸡蛋去壳', 100, 143), food('cracker', '煎饼用原味薄脆', 36, 510),
      seasoning('paste', '甜面酱', 24, 165), seasoning('scallion', '小葱', 12, 32),
      seasoning('oil', '菜籽油', 5, 884), water('batter', '调面糊用水', 165)
    ],
    tools: [pan, bowl, ladle, knifeBoard, tool('spatula', '薄锅铲', '把')],
    steps: [
      { title: '调绿豆面糊', instructions: '混合{mung}和{flour}，分次加{batter}搅顺，静置约 10 分钟。将{egg}打散，{scallion}切碎。' },
      { title: '摊面糊和鸡蛋', instructions: '平锅刷薄薄一层{oil}，中小火分张摊面糊。饼面不再流动后铺一份蛋液并撒一份葱花。等蛋层凝固再翻面，将两面煎熟。' },
      { title: '涂酱包薄脆', instructions: '将{paste}按每张饼分用，抹在饼内，放入平分的{cracker}。折住两边和上下口即可。' }
    ]
  },
  {
    ...illustrated,
    id: '红油抄手', image: '/assets/dish-snack-04.jpg', tones: ['辣'], restricted: ['猪肉', '小麦', '辣椒', '芝麻', '大豆'],
    description: '薄皮包着猪肉馅，熟抄手沥干后拌入蒜醋辣油。', time: '约 35 分钟',
    energyNote: '按抄手皮、肉馅及全量红油调味汁估算，每人约 8 个。',
    caution: '最大一个抄手的馅心至少 71°C。抄手皮和生抽含或常含小麦，辣油也要看配料表。',
    tip: '包好一盘就用干净湿布盖住，皮边较不容易风干。碗中先留一部分调味汁，尝过再添。',
    recipeSource: 'https://thewoksoflife.com/sichuan-spicy-wontons/',
    preparationSources: [safeCooking],
    ingredients: [
      food('wrappers', '方形抄手皮', 120, 290), food('pork', '猪肉末', 155, 240),
      seasoning('ginger', '姜', 5, 80), seasoning('garlic', '蒜', 6, 149),
      seasoning('soy', '生抽', 18, 53), seasoning('vinegar', '无调味米醋', 14, 19),
      seasoning('chili-oil', '菜籽辣椒油', 16, 884), seasoning('sesame-oil', '芝麻油', 4, 884),
      seasoning('sugar', '白糖', 4, 387), water('filling-water', '拌馅用冷水', 22),
      cookingWater('boiling-water', '煮抄手用水', '能没过抄手且留出翻滚空间')
    ],
    tools: [pot, bowl, knifeBoard, tool('strainer', '漏勺', '把'), thermometer],
    steps: [
      { title: '拌肉馅包抄手', instructions: '将{pork}与切末的{ginger}和约三分之一{soy}搅匀。分次加{filling-water}搅到发黏，留几滴润皮边。在{wrappers}上各放一小勺肉馅，润边捏紧，再把两个底角搭起来捏合。' },
      { title: '在碗底调好红油', instructions: '把余下生抽、{vinegar}、{chili-oil}、{sesame-oil}、{sugar}与切碎的{garlic}混匀。' },
      { title: '水煮至熟', instructions: '烧开{boiling-water:name}，水量以{boiling-water:amount}为准。抄手下锅后用漏勺轻推，从回沸开始计时，保持微沸约 2 分钟后开始检查。浮起后继续煮至馅心达 71°C，沥水装碗拌调味汁。' }
    ]
  },
  {
    ...illustrated,
    id: '西安肉夹馍', image: '/assets/dish-snack-05.jpg', tones: ['浓香', '不辣'], restricted: ['猪肉', '小麦', '大豆'],
    description: '猪肩肉卤到能剁开，热馍夹肉再浇少量卤汁。', time: '约 2 小时',
    energyNote: '按两个自制馍及投入的猪肉估算，剩余卤汁和浮油会使实际摄入降低。',
    caution: '猪肩肉炖制时中心至少达 63°C，再继续炖至少 3 分钟。切热馍时先用夹子固定，防止滑手。',
    tip: '肉出锅略沥再剁，夹好后才浇一点卤汁，馍皮不容易软塌。',
    recipeSource: 'https://thewoksoflife.com/chinese-hamburgers-rou-jia-mo/',
    preparationSources: [safeCooking],
    ingredients: [
      food('pork', '猪肩肉', 280, 240), food('flour', '中筋面粉', 160, 364),
      food('yeast', '即发干酵母', 2, 325), seasoning('salt', '盐', 1, 0),
      seasoning('soy', '生抽', 16, 53), seasoning('dark-soy', '老抽', 6, 64),
      seasoning('sugar', '冰糖', 7, 387), seasoning('ginger', '姜', 9, 80),
      seasoning('anise', '八角', 2, 337), seasoning('cassia', '桂皮', 2, 247),
      water('dough', '揉面用温水', 85), water('broth', '卤肉用水', 550)
    ],
    tools: [pot, pan, bowl, pin, knifeBoard, thermometer],
    steps: [
      { title: '卤肉和面', instructions: '把{pork}切成约 4 厘米的块，与{broth}一起煮开撇沫。加{soy}、{dark-soy}、{sugar}、{ginger}、{anise}和{cassia}，盖锅留缝小火炖 85–105 分钟至筷子易穿透。利用炖肉的时间，将{flour}、{yeast}、{salt}和{dough}揉匀，盖住醒至体积略增。' },
      { title: '整形烙馍', instructions: '面团按每人一个切分，每份搓长擀开后卷起，从卷口一侧压成圆坯，再擀成约 1 厘米厚。干锅中小火两面各烙 5–7 分钟，必要时加盖焖一会儿，检查内层熟透。' },
      { title: '剁肉夹馍', instructions: '捞出炖软的肉，挑去香料，粗粗剁碎。将馍趁热从侧面切开，留少部分边缘相连，夹入肉碎和少量撇过油的卤汁。' }
    ]
  },
  {
    ...illustrated,
    id: '虾饺', image: '/assets/dish-snack-06.jpg', tones: ['清淡', '不辣'], restricted: ['虾', '小麦', '猪肉'],
    description: '澄粉皮蒸熟后透亮，里面包着虾仁、少量猪肥肉和笋丁。', time: '约 55 分钟',
    energyNote: '按两种淀粉、虾仁和少量猪肥肉估算，每人约 8 个。',
    caution: '澄粉是小麦淀粉，忌小麦者需避开。馅内含生猪肉，蒸到最大一个虾饺中心至少 71°C，虾肉完全不透明。',
    tip: '用沸水烫澄粉，稍凉再揉。剩下的小剂子盖着保湿，擀一张包一张。',
    recipeSource: 'https://thewoksoflife.com/har-gow/',
    preparationSources: [safeCooking],
    ingredients: [
      food('shrimp', '去壳去虾线的虾仁', 160, 85), food('pork-fat', '猪肥肉', 22, 812),
      food('shoots', '无调味熟笋', 35, 27), food('wheat-starch', '澄粉（小麦淀粉）', 85, 351),
      food('tapioca', '木薯淀粉', 27, 358), seasoning('oil', '菜籽油', 5, 884),
      seasoning('salt', '盐', 2, 0), seasoning('sugar', '白糖', 3, 387),
      seasoning('cornstarch', '玉米淀粉', 4, 381), water('dough', '烫面用沸水', 108),
      cookingWater('steam', '蒸虾饺用水', '能持续产汽且低于笼屉')
    ],
    tools: [steamer, bowl, pin, knifeBoard, thermometer],
    steps: [
      { title: '调虾仁馅', instructions: '把{shrimp}一半切块、一半剁成泥。将{pork-fat}和{shoots}切细丁，和虾肉、{salt}、{sugar}及{cornstarch}拌至黏合，加盖冷藏待用。' },
      { title: '烫皮并包虾饺', instructions: '混合{wheat-starch}和{tapioca}，冲入{dough}，用筷子拌成团。待不烫手时加{oil}揉匀，按每人 8 个分剂，逐一擀成薄圆皮，包馅捏牢。' },
      { title: '上汽后蒸熟', instructions: '放入{steam:name}，水量以{steam:amount}为准。沸水上汽后将虾饺间隔放在铺有防粘蒸笼纸的屉上，大火蒸约 7–9 分钟，以馅心温度核对熟度。' }
    ]
  },
  {
    ...illustrated,
    id: '海苔饭团', image: '/assets/dish-snack-07.jpg', tones: ['清淡', '不辣'], restricted: ['芝麻'],
    description: '温热米饭拌一点熟芝麻，捏成三角饭团，再包上海苔。', time: '约 45 分钟',
    energyNote: '按生米、无调味海苔和熟芝麻估算，每人约两个小饭团。',
    caution: '使用洁净厨具和食品级保鲜膜整形。剩余饭团尽快在 1 小时内冷藏，24 小时内吃完。',
    tip: '米饭温热时容易捏紧。海苔在吃前包上，接触饭粒的时间短，口感更脆。',
    recipeSource: 'https://www.justonecookbook.com/onigiri-rice-balls/',
    preparationSources: [{ label: '熟米饭冷却参考', url: 'https://www.gov.uk/government/publications/home-food-fact-checker/home-food-fact-checker' }],
    ingredients: [
      food('rice', '生圆粒米', 140, 365), food('nori', '无调味海苔', 6, 306),
      seasoning('sesame', '熟白芝麻', 7, 573), seasoning('salt', '盐', 2, 0),
      water('rice-water', '煮饭用水', 180)
    ],
    tools: [tool('rice-cooker', '电饭煲', '台'), tool('paddle', '饭勺', '把'), tool('wrap', '食品级保鲜膜', '卷')],
    steps: [
      { title: '煮饭并焖透', instructions: '淘洗{rice}并沥去洗米水，加入{rice-water}用电饭煲煮熟。饭熟后盖着焖约 10 分钟，开盖松饭。' },
      { title: '拌味捏团', instructions: '趁饭温热拌入{salt}和{sesame}，按每人两个分好。用食品级保鲜膜包住一份，轻压并依次整出三个边。' },
      { title: '包海苔', instructions: '把{nori}剪成条，去掉饭团的保鲜膜后，将海苔贴在便于拿取的一侧。' }
    ]
  },
  {
    ...illustrated,
    id: '芝麻汤圆', image: '/assets/dish-snack-08.jpg', tones: ['甜', '不辣'], restricted: ['芝麻'],
    description: '黑芝麻磨细后拌成甜馅，包在软糯的糯米皮里。', time: '约 45 分钟',
    energyNote: '计入糯米皮、甜芝麻馅和全部用油，每人约 5 个。',
    caution: '刚出锅的芝麻馅很烫，把汤圆放到温热后再吃。',
    tip: '糯米面团干了容易开裂，包的时候用盖子遮住剩下的面团。裂缝用手蘸一点水抹合。',
    recipeSource: 'https://thewoksoflife.com/tang-yuan-recipe/',
    ingredients: [
      food('flour', '水磨糯米粉', 100, 360), food('sesame', '熟黑芝麻', 35, 573),
      seasoning('oil', '精炼椰子油', 20, 892), seasoning('sugar', '白糖', 23, 387),
      water('dough', '和面用温水', 76), cookingWater('boil', '煮汤圆用水', '能没过汤圆且留出翻滚空间')
    ],
    tools: [pot, bowl, tool('grinder', '干磨机', '台'), tool('strainer', '漏勺', '把')],
    steps: [
      { title: '做芝麻馅', instructions: '将{sesame}和{sugar}磨细，拌入融化的{oil}。按每人 5 个分成小份，放冰箱冷冻 15–20 分钟至能拿起。' },
      { title: '和面包馅', instructions: '向{flour}分次加{dough}，揉成无干粉的软面团。按馅的个数分团，压成小圆皮逐个包拢，捏紧收口。' },
      { title: '微沸煮透', instructions: '烧开{boil:name}，水量以{boil:amount}为准，汤圆下锅后轻轻推动。转中小火，汤圆浮起后再煮约 2–3 分钟，盛出前检查表皮柔软、馅心热透。' }
    ]
  },
  {
    ...illustrated,
    id: '烤红薯', image: '/assets/dish-snack-09.jpg', tones: ['清淡', '不辣'], restricted: [],
    description: '整只红薯烤软，掰开时内里湿润，外皮带微微焦香。', time: '约 1 小时',
    energyNote: '按生红薯重量估算，原方不加油或糖。',
    caution: '用隔热手套取烤盘；掰开红薯时避开芯里的热汽。',
    tip: '同盘选粗细接近的红薯。糖汁冒出后也要插到最厚处检查，筷子能轻松穿透才算烤软。',
    recipeSource: 'https://extension.illinois.edu/gardening/preparing-sweet-potatoes',
    ingredients: [food('sweet-potato', '细长红薯', 360, 86)],
    tools: [tool('oven', '烤箱', '台'), tool('tray', '烤盘', '个'), tool('fork', '叉子', '把'), tool('mitts', '隔热手套', '副')],
    steps: [
      { title: '预热烤箱并擦干', instructions: '烤箱预热至 200°C。将{sweet-potato}刷洗干净、擦干表面，用叉子扎几个浅孔。' },
      { title: '烤软后略放凉', instructions: '红薯排在烤盘上，置中层烤 45–60 分钟。小个先检查，大个可延长。筷子能插透最厚处即可，取出放几分钟再掰开。' }
    ]
  },
  {
    ...illustrated,
    id: '豆沙包', image: '/assets/dish-snack-10.jpg', tones: ['甜', '不辣'], restricted: ['小麦'],
    description: '红豆煮软后炒成甜馅，包进发好的面里蒸松软。', time: '约 2 小时 30 分钟，另计泡豆',
    energyNote: '按干红豆、面粉和全量用糖、油估算，每人约 3 个。',
    caution: '用冷藏泡豆，煮到红豆能轻松压成泥。揭蒸锅盖时，让蒸汽从远离自己的一侧散出。',
    tip: '豆沙放凉后再包，手上更容易操作。二次醒发到包子稍变轻盈即可上锅。',
    recipeSource: 'https://thewoksoflife.com/steamed-red-bean-buns/',
    ingredients: [
      food('beans', '干红豆', 65, 329), food('flour', '中筋面粉', 150, 364),
      food('yeast', '即发干酵母', 2, 325), seasoning('filling-sugar', '豆沙用白糖', 26, 387),
      seasoning('dough-sugar', '面团用白糖', 4, 387), seasoning('oil', '菜籽油', 7, 884),
      water('boil', '煮豆用水', 500), water('dough', '和面用温水', 82),
      cookingWater('soak', '泡豆用冷水', '水面高出红豆几厘米'),
      cookingWater('steam', '蒸包子用水', '能持续产汽且低于笼屉')
    ],
    tools: [pot, steamer, pan, bowl, pin, tool('spatula', '刮铲', '把')],
    steps: [
      { title: '泡豆煮软', instructions: '将{beans}洗净，用{soak:name}冷藏浸泡 6–8 小时，水量以{soak:amount}为准。倒去浸泡水，再加{boil}烧开并小火煮约 50–65 分钟至豆粒软烂。' },
      { title: '炒馅发面', instructions: '滤去多余的煮豆水，把红豆压细，加入{filling-sugar}和{oil}，小火炒到可搓团，放凉。等待煮豆时，可以将{flour}、{yeast}、{dough-sugar}和{dough}揉成团，盖住发到约 1.5 倍大。' },
      { title: '包馅二次醒发', instructions: '将面团和豆沙分别按每人 3 个分份。面皮擀成中间略厚的圆片，包紧后收口朝下，放铺好蒸笼纸的笼屉中醒 15–20 分钟。' },
      { title: '蒸熟豆沙包', instructions: '放入{steam:name}，水量以{steam:amount}为准。烧到上汽后放入笼屉，中火蒸 12–14 分钟。关火等约 3 分钟再揭盖检查。' }
    ]
  }
]
