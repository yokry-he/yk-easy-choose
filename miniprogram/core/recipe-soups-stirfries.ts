import type { PreparationItem, Recipe } from './recipes'

type Ingredient = Recipe['ingredients'][number]

const food = (id: string, name: string, amount: number, kcalPer100g: number): Ingredient =>
  ({ id, name, amount, kcalPer100g, unit: '克', group: 'food' })
const seasoning = (id: string, name: string, amount: number, kcalPer100g: number): Ingredient =>
  ({ ...food(id, name, amount, kcalPer100g), group: 'seasoning' })
const water = (id: string, name: string, amount: number): Ingredient =>
  ({ id, name, amount, kcalPer100g: 0, unit: '毫升', group: 'food' })
const extraWater = (id: string, name: string, amountHint: string): Ingredient =>
  ({ ...water(id, name, 0), unit: '', amountHint })
const tool = (id: string, name: string, unit: string): PreparationItem =>
  ({ id, name, unit, amount: 1, group: 'tools', scale: 'fixed' })
const step = (title: string, instructions: string): Recipe['steps'][number] => ({ title, instructions })
const salt = (amount: number) => seasoning('salt', '盐', amount, 0)
const oil = (amount: number) => seasoning('oil', '菜籽油', amount, 884)
const soy = (amount: number) => seasoning('soy', '生抽', amount, 53)

const knife = tool('knife-board', '刀和砧板', '套')
const pot = tool('pot', '深汤锅', '口')
const ladle = tool('ladle', '汤勺', '把')
const wok = tool('wok', '炒锅', '口')
const spatula = tool('spatula', '锅铲', '把')
const bowl = tool('bowl', '备料碗', '个')
const strainer = tool('strainer', '漏勺', '把')
const thermometer = tool('thermometer', '食品温度计', '支')

const safeCooking = { label: '食材熟度参考', url: 'https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures' }
const illustrated = {
  servings: 2, photoCredit: 'AI 生成的成品示意', photoSource: '', photoLicense: '', nutritionSource: '',
  preparationSources: [], shops: { meituan: [], taobao: [], douyin: [] }
}

// 份量以原料的备料重量计。带骨排骨的热量按可食比例折算。
export const soupStirfryRecipes: Recipe[] = [
  {
    ...illustrated,
    id: '皮蛋瘦肉粥', image: '/assets/dish-soup-02.jpg', tones: ['不辣'], restricted: ['猪肉', '鸡蛋'],
    description: '米粥细滑，皮蛋的咸香和瘦肉的鲜味融在一起。', time: '约 50 分钟',
    energyNote: '按干米、去壳皮蛋、猪肉可食部和调味料估算。',
    caution: '皮蛋选鸡蛋制的，查看包装确认蛋种。整切猪肉最厚处至少 63°C，保持至少 3 分钟后食用。',
    tip: '用一半皮蛋随粥煮出味，余下的临出锅再放，碗里还吃得到完整小块。',
    recipeSource: 'https://thewoksoflife.com/20-minute-congee-recipe/',
    preparationSources: [safeCooking],
    ingredients: [
      food('rice', '干粳米', 75, 365), food('pork', '猪里脊', 110, 120), food('century-egg', '去壳皮蛋', 55, 171),
      water('water', '煮粥用水', 850), seasoning('ginger', '姜', 7, 80), salt(1.5)
    ],
    tools: [pot, ladle, knife, thermometer],
    steps: [
      step('熬米粥', '淘洗{rice}并沥水。烧开{water}，倒入大米搅匀。再次煮开后转小火，锅盖留缝煮约 30 分钟，每隔几分钟搅一次锅底。'),
      step('切肉和皮蛋', '将{pork}逆纹切成薄片，{century-egg}切小丁。把{ginger}切丝，和半份皮蛋一起放入粥里煮约 5 分钟。'),
      step('煮肉和调味', '把肉片拨散下锅。最厚处达到至少 63°C 后，转微沸再煮至少 3 分钟。加入余下的皮蛋和{salt}，搅匀后盛碗。')
    ]
  },
  {
    ...illustrated,
    id: '鲜虾粥', image: '/assets/dish-soup-03.jpg', tones: ['清淡', '不辣'], restricted: ['虾'],
    description: '米粥煮开花后带一点米香，鲜虾让汤底更清甜。', time: '约 45 分钟',
    energyNote: '按干米、生虾仁净重和调味料估算。',
    caution: '冷冻虾仁在冷藏室解冻。下锅后煮到最厚处呈乳白色、不透明。',
    tip: '先把米熬到软糯再下虾。虾变熟就关火，口感更嫩。',
    recipeSource: 'https://www.chinasichuanfood.com/chinese-shrimp-congee/',
    preparationSources: [safeCooking],
    ingredients: [
      food('rice', '干粳米', 75, 365), food('shrimp', '去壳去线虾仁', 160, 85), water('water', '煮粥用水', 850),
      seasoning('ginger', '姜', 8, 80), seasoning('scallion', '小葱', 8, 32), salt(2)
    ],
    tools: [pot, ladle, knife],
    steps: [
      step('煮出粥底', '淘洗{rice}。将{water}烧开，下米搅匀，保持微沸约 35 分钟，煮到米粒开花。中途搅拌几次以免粘底。'),
      step('备虾和葱姜', '将{shrimp}擦干，较大的虾仁切成两段。把{ginger}切细丝，{scallion}切葱花。'),
      step('下虾并调味', '粥底煮稠后加入姜丝和虾仁，开中火并轻轻拨散，煮约 2–4 分钟至虾仁中心不透明。用{salt}调味，撒上葱花。')
    ]
  },
  {
    ...illustrated,
    id: '番茄蛋花汤', image: '/assets/dish-soup-04.jpg', tones: ['不辣', '酸甜'], restricted: ['鸡蛋'],
    description: '番茄的酸甜和蛋花的柔软很搭，喝起来清爽。', time: '约 18 分钟',
    energyNote: '按番茄、去壳蛋液和全部用油估算。',
    caution: '先把番茄表面的水沥掉再下油锅。蛋花需完全凝固。',
    tip: '先把番茄炒出汁，再加水，清汤也有番茄味。',
    recipeSource: 'https://thewoksoflife.com/tomato-egg-drop-soup/',
    preparationSources: [safeCooking],
    ingredients: [
      food('tomato', '番茄', 280, 18), food('egg', '去壳鸡蛋', 100, 143), water('water', '煮汤用水', 480),
      oil(6), seasoning('scallion', '小葱', 5, 32), salt(2)
    ],
    tools: [pot, ladle, knife, bowl],
    steps: [
      step('切番茄打蛋', '把{tomato}去蒂切块。打散{egg}至没有明显的蛋清团，切好{scallion}。'),
      step('炒软番茄', '锅中加{oil}，中火翻炒番茄约 3 分钟。用勺背压一下较软的番茄块，加入{water}煮开，再小火煮约 5 分钟。'),
      step('淋入蛋液', '加入{salt}，让汤保持微沸。沿锅边分散淋入蛋液，蛋花完全凝固后轻推一次，撒上葱花。')
    ]
  },
  {
    ...illustrated,
    id: '紫菜豆腐汤', image: '/assets/dish-soup-05.jpg', tones: ['清淡', '不辣'], restricted: ['大豆'],
    description: '紫菜撑起清汤的鲜味，豆腐口感柔软，适合配主食。', time: '约 15 分钟',
    energyNote: '按紫菜干重、嫩豆腐和调味料估算。',
    caution: '使用原味干紫菜。速食紫菜汤包可能含虾、鱼或其他复合调味料。',
    tip: '豆腐开锅后保持微沸，用汤勺轻推，盛出时小块更完整。',
    recipeSource: 'https://www.elderly.gov.hk/doc/recipes/Seaweed_Mushroom_and_Tofu_Soup_TC.pdf',
    ingredients: [
      food('tofu', '嫩豆腐', 220, 61), food('seaweed', '原味干紫菜', 6, 300), water('water', '煮汤用水', 550),
      seasoning('ginger', '姜', 5, 80), seasoning('scallion', '小葱', 6, 32), salt(2)
    ],
    tools: [pot, ladle, knife],
    steps: [
      step('准备豆腐和紫菜', '将{tofu}切成约 2 厘米的小块。按包装说明处理{seaweed}，沥净水后撕成小片。'),
      step('煮豆腐', '把{ginger}切成薄片，放入{water}中煮开。下豆腐，再次沸腾后转小火煮约 5 分钟。'),
      step('下紫菜', '放入紫菜搅散，小火煮 1–2 分钟。加{salt}调味，撒上切碎的{scallion}。')
    ]
  },
  {
    ...illustrated,
    id: '香菇鸡丝粥', image: '/assets/dish-soup-06.jpg', tones: ['清淡', '不辣'], restricted: ['蘑菇', '鸡肉'],
    description: '鸡丝和香菇把粥底煮得更鲜，米粒软糯。', time: '约 50 分钟',
    energyNote: '按干米、生鸡胸肉、鲜香菇和调味料估算。',
    caution: '生鸡肉与即食食材分开处理。鸡肉最厚处至少 74°C，再取出撕丝。',
    tip: '撕好的鸡丝等米粥煮稠再回锅，保持嫩度。',
    recipeSource: 'https://news.cnhnb.com/rdzx/detail/148370/',
    preparationSources: [safeCooking],
    ingredients: [
      food('rice', '干粳米', 75, 365), food('chicken', '去皮鸡胸肉', 140, 120), food('mushrooms', '鲜香菇', 90, 34),
      water('water', '煮粥用水', 850), seasoning('ginger', '姜', 8, 80), seasoning('scallion', '小葱', 7, 32), salt(2)
    ],
    tools: [pot, ladle, knife, strainer, thermometer],
    steps: [
      step('处理食材', '淘洗{rice}。把{mushrooms}擦洗干净，去掉硬蒂后切片。将{ginger}切成薄片，{scallion}切碎。'),
      step('煮鸡留汤', '把{water}烧开，放入{chicken}和姜片，小火煮约 12–18 分钟。鸡肉最厚处达到 74°C 后捞出，稍放凉再用干净的叉子撕丝，留下汤底。'),
      step('熬粥并放鸡丝', '把米放入鸡汤小火煮约 25 分钟，期间搅拌锅底。放香菇再煮 8 分钟至软，然后把鸡丝倒回锅内煮热，用{salt}和葱花调味。')
    ]
  },
  {
    ...illustrated,
    id: '莲藕排骨汤', image: '/assets/dish-soup-07.jpg', tones: ['不辣', '浓香'], restricted: ['猪肉'],
    description: '莲藕吸进排骨汤的肉香，炖透后软糯，汤味温润。', time: '约 1 小时 45 分钟',
    energyNote: '按带骨排骨约七成可食部及去皮莲藕估算，肉的肥瘦会影响热量。',
    caution: '排骨炖熟后留意碎骨。测温时探针应插在最厚的肉里，避开骨头。',
    tip: '选口感粉糯的炖汤藕。炖至排骨能轻松用筷子拨动再关火。',
    recipeSource: 'https://www.chinasichuanfood.com/lotus-root-soup/',
    preparationSources: [safeCooking],
    ingredients: [
      food('ribs', '带骨猪肋排（斩段）', 350, 190), food('lotus', '去皮莲藕', 280, 74),
      water('water', '炖汤用水', 950), extraWater('blanch-water', '焯水用水', '能没过排骨'), seasoning('ginger', '姜', 10, 80), salt(3)
    ],
    tools: [pot, ladle, knife, strainer, thermometer],
    steps: [
      step('焯排骨', '将{ribs}和{blanch-water:name}一起下锅，水量以{blanch-water:amount}为准。煮开后撇沫，再煮约 3 分钟。捞出排骨，倒掉焯水。'),
      step('慢炖排骨', '把排骨、切片的{ginger}和{water}放入汤锅。烧开后转小火，盖锅留缝煮约 45 分钟。'),
      step('加藕煮软', '把{lotus}切成约 3 厘米的块放进汤里，再煮约 30–40 分钟。排骨最厚处至少 63°C 并保持 3 分钟，莲藕能用筷子穿透时放{salt}。')
    ]
  },
  {
    ...illustrated,
    id: '玉米浓汤', image: '/assets/dish-soup-08.jpg', tones: ['不辣', '浓香'], restricted: ['牛奶'],
    description: '玉米和牛奶煮成浓汤，入口有奶香和玉米的自然甜味。', time: '约 25 分钟',
    energyNote: '按甜玉米粒、全脂牛奶和黄油估算。',
    caution: '牛奶和黄油都含乳成分。搅打热汤前先离火，使用手持搅拌器时保持刀头浸没，防止溅出。',
    tip: '想保留玉米粒的口感，可以在搅打前用汤勺舀出一小部分，最后放回锅中。',
    recipeSource: 'https://www.justonecookbook.com/corn-potage/',
    ingredients: [
      food('corn', '甜玉米粒', 250, 86), food('milk', '全脂牛奶', 260, 61), food('onion', '洋葱', 45, 40),
      seasoning('butter', '无盐黄油', 8, 717), water('water', '煮玉米用水', 100), salt(1.5)
    ],
    tools: [pot, ladle, knife, tool('blender', '手持搅拌器', '台')],
    steps: [
      step('炒香洋葱', '切碎{onion}。锅中用小火化开{butter}，加洋葱炒到透明，再翻炒{corn}约 1 分钟。'),
      step('煮软打匀', '倒入{water}，盖锅小火煮约 8 分钟。确认玉米熟透后离火，加入{milk}，等汤略凉再打匀。'),
      step('回锅调味', '把汤放回小火上边煮边搅，出现轻微气泡时放{salt}，搅匀后关火。')
    ]
  },
  {
    ...illustrated,
    id: '醪糟蛋花汤', image: '/assets/dish-soup-09.jpg', tones: ['不辣'], restricted: ['鸡蛋'],
    description: '米酒带一点发酵后的清香，蛋花滑嫩，整体偏甜。', time: '约 12 分钟',
    energyNote: '按醪糟和去壳鸡蛋估算，甜酒酿的热量随品牌变化。',
    caution: '醪糟可能含酒精，短时间煮沸后仍可能残留。蛋花要煮至完全凝固。',
    tip: '把蛋液沿锅边分两圈淋入，先让蛋花定形，再轻轻搅动。',
    recipeSource: 'https://www.travel.taipei/file/2703/#page=53',
    preparationSources: [safeCooking, { label: '烹煮时酒精保留参考', url: 'https://pubmed.ncbi.nlm.nih.gov/28407905/' }],
    ingredients: [food('brew', '甜酒酿（醪糟）', 180, 100), food('egg', '去壳鸡蛋', 100, 143), water('water', '煮汤用水', 360)],
    tools: [pot, ladle, bowl],
    steps: [
      step('打散鸡蛋', '把{egg}打散，搅至蛋清与蛋黄混匀。'),
      step('煮醪糟', '将{water}烧开，加入{brew}并拨散结块。汤再次烧开后转中小火煮约 2 分钟。'),
      step('淋蛋花', '趁汤微沸，把蛋液分散淋入。轻推几下，煮至蛋花完全凝固后关火。')
    ]
  },
  {
    ...illustrated,
    id: '日式味噌汤', image: '/assets/dish-soup-10.jpg', tones: ['不辣'], restricted: ['大豆', '鱼'],
    description: '味噌带来咸鲜的豆香，豆腐和海带让汤更有层次。', time: '约 25 分钟',
    energyNote: '按豆腐、味噌和全部投料估算，滤去汤底料后实际热量略低。',
    caution: '本配方用鲣鱼片熬汤，滤去鲣鱼片后汤里仍有鱼类成分。选用以大豆、米和盐制作的米曲味噌。',
    tip: '用小碗舀热汤化开味噌再倒回锅里，汤里不会留豆酱团。',
    recipeSource: 'https://www.justonecookbook.com/homemade-miso-soup/',
    ingredients: [
      food('tofu', '嫩豆腐', 160, 61), food('kelp', '干昆布', 5, 140), food('bonito', '干鲣鱼片', 8, 350),
      food('wakame', '干裙带菜', 2, 180), water('water', '熬高汤用水', 520), seasoning('miso', '米曲味噌', 30, 198),
      seasoning('scallion', '小葱', 6, 32)
    ],
    tools: [pot, ladle, tool('sieve', '细滤网', '个'), knife, bowl],
    steps: [
      step('煮昆布汤', '擦去{kelp}上的砂粒，和{water}一起放进锅里静置 10 分钟。小火加热，水将沸时取出昆布。'),
      step('做鲣鱼高汤', '加{bonito}煮约 1 分钟，关火静置约 3 分钟，用细网滤去鱼片。'),
      step('放豆腐和味噌', '将{tofu}切小块，与{wakame}一起放入回锅的高汤中。小火加热到裙带菜展开、豆腐热透后关火。用一勺热汤把{miso}化开后拌入，撒上切碎的{scallion}。')
    ]
  },
  {
    ...illustrated,
    id: '宫保鸡丁', image: '/assets/dish-stirfry-01.jpg', tones: ['辣', '酸甜'], restricted: ['花生', '鸡肉', '辣椒', '大豆', '小麦'],
    description: '鸡丁嫩、花生脆，干辣椒的香气里带一点酸甜。', time: '约 30 分钟',
    energyNote: '按去皮鸡腿肉、熟花生和全部调味料估算。',
    caution: '鸡丁中心要达到至少 74°C。酱油和酿造香醋可能含小麦，按包装核对。',
    tip: '先调好碗汁再开火。关火后加花生，能让花生少吸一点水汽。',
    recipeSource: 'https://thewoksoflife.com/kung-pao-chicken/',
    preparationSources: [safeCooking],
    ingredients: [
      food('chicken', '去皮鸡腿肉', 250, 145), food('peanuts', '无盐熟花生仁', 35, 587),
      seasoning('chili', '干红辣椒', 5, 282), seasoning('peppercorn', '花椒', 1, 300),
      seasoning('scallion', '大葱', 30, 32), seasoning('ginger', '姜', 6, 80), seasoning('garlic', '蒜', 8, 149),
      seasoning('starch', '玉米淀粉', 7, 381), seasoning('vinegar', '香醋', 12, 19),
      seasoning('sugar', '白糖', 9, 387), soy(15), oil(20), water('water', '调汁用水', 40)
    ],
    tools: [wok, spatula, knife, tool('bowls', '腌鸡与调料碗', '套'), thermometer],
    steps: [
      step('切鸡丁并腌制', '将{chicken}切成约 1.5 厘米的小丁。取{soy}和{starch}的各一半拌入鸡肉，冷藏腌约 10 分钟。'),
      step('切香料并调汁', '把{scallion}切段，{ginger}和{garlic}切片，{chili}剪段。将{vinegar}、{sugar}、{water}与剩下的生抽、淀粉调匀。'),
      step('爆香炒鸡', '锅中加{oil}，中小火把干辣椒和{peppercorn}炒香。下姜蒜和鸡丁，转中大火拨开翻炒至最厚处至少 74°C。'),
      step('收汁拌花生', '加入葱段，搅匀碗汁后倒入锅内，炒到汁能挂在鸡丁上。关火拌入{peanuts}。')
    ]
  },
  {
    ...illustrated,
    id: '清炒时蔬', image: '/assets/dish-stirfry-03.jpg', tones: ['清淡', '不辣'], restricted: [],
    description: '用蒜香衬出时蔬的清甜，叶子柔软，菜梗爽脆。', time: '约 12 分钟',
    energyNote: '按小白菜净重、蒜和全部用油估算。',
    caution: '菜叶缝里的泥沙要冲净。菜叶沥去表面水分后再入热锅。',
    tip: '一锅菜太多时分两批炒，叶子更容易保持脆嫩。',
    recipeSource: 'https://thewoksoflife.com/garlic-baby-bok-choy/',
    ingredients: [
      { ...food('greens', '小白菜', 320, 13), replacement: { name: '小油菜', hint: '用同样重量，先炒较厚的梗，叶片后放。' } },
      seasoning('garlic', '蒜', 10, 149), oil(10), salt(2)
    ],
    tools: [wok, spatula, knife],
    steps: [
      step('洗菜沥水', '将{greens}逐叶洗净并沥干，切成约 4 厘米的段，将梗和叶分开。把{garlic}切碎。'),
      step('先炒菜梗', '炒锅中火加热，倒入{oil}。下蒜末炒香，转中大火加入菜梗翻炒约 1 分钟。'),
      step('下叶调味', '加入叶片快炒约 1 分钟，到叶片变软、菜梗熟而脆时撒{salt}。翻匀即可出锅。')
    ]
  },
  {
    ...illustrated,
    id: '鱼香肉丝', image: '/assets/dish-stirfry-04.jpg', tones: ['辣', '酸甜'], restricted: ['猪肉', '辣椒', '大豆', '小麦', '蘑菇'],
    description: '肉丝裹着酸甜带辣的酱汁，木耳和配菜增加脆感。', time: '约 40 分钟',
    energyNote: '按里脊肉、木耳干重、配菜和全部调味料估算。',
    caution: '黑木耳用干净的冷水泡 20–30 分钟，泡好立即做。酱油、豆瓣酱和酿造香醋需核对大豆与小麦配料。',
    tip: '开炒前先把糖醋汁调好，倒进锅前再搅一次，防止淀粉沉底。',
    recipeSource: 'https://thewoksoflife.com/pork-garlic-sauce/',
    preparationSources: [safeCooking, { label: '木耳浸泡参考', url: 'https://www.cfs.gov.hk/tc_chi/multimedia/multimedia_pub/multimedia_pub_fsf_200_04.html' }],
    ingredients: [
      food('pork', '猪里脊', 220, 120), food('wood-ear', '干黑木耳', 6, 284), food('celtuce', '去皮莴笋', 110, 15),
      seasoning('bean-paste', '郫县豆瓣酱', 15, 135), seasoning('garlic', '蒜', 10, 149), seasoning('ginger', '姜', 6, 80),
      seasoning('vinegar', '香醋', 14, 19), seasoning('sugar', '白糖', 10, 387), seasoning('starch', '玉米淀粉', 8, 381),
      soy(13), oil(18), water('sauce-water', '调汁用水', 45), extraWater('soak-water', '泡木耳用冷水', '能没过木耳')
    ],
    tools: [wok, spatula, knife, tool('bowls', '泡木耳、腌肉与调料碗', '套'), thermometer],
    steps: [
      step('泡木耳、切丝', '冲净{wood-ear}，加{soak-water:name}，水量以{soak-water:amount}为准。泡 20–30 分钟后洗净，去掉硬蒂，与{celtuce}分别切丝。'),
      step('腌肉并调汁', '将{pork}切成均匀的细长条，以{soy}和{starch}的各一半抓匀。将{vinegar}、{sugar}、{sauce-water}和余下的生抽、淀粉调匀。'),
      step('炒香配料', '热锅用半份{oil}把肉丝炒散、炒至变色后盛出。用余油小火炒香切碎的{garlic}、{ginger}和{bean-paste}，加木耳、莴笋中火翻炒约 3 分钟。'),
      step('回锅裹汁', '倒回肉丝和重新搅匀的碗汁，煮到肉丝最厚处至少 63°C、木耳熟透。收汁后静置至少 3 分钟再食用。')
    ]
  },
  {
    ...illustrated,
    id: '清蒸鲈鱼', image: '/assets/dish-stirfry-05.jpg', tones: ['清淡', '不辣'], restricted: ['鱼', '大豆', '小麦'],
    description: '蒸熟的鲈鱼肉质细嫩，葱香和酱汁提鲜。', time: '约 25 分钟',
    energyNote: '按净鱼约六成可食部和全部淋油估算。',
    caution: '鱼肉最厚处至少 63°C，测温时避开鱼骨。开盖时让蒸汽朝外散，热油分次淋在沥干的葱丝上。',
    tip: '做 1 份可用半边带骨鱼肉，多人份用大小相近的净鱼分盘蒸。',
    recipeSource: 'https://thewoksoflife.com/steamed-whole-fish/',
    preparationSources: [safeCooking],
    ingredients: [
      food('fish', '去鳞去内脏鲈鱼', 500, 58), seasoning('ginger', '姜', 12, 80), seasoning('scallion', '小葱', 20, 32),
      soy(16), oil(12), extraWater('steam-water', '蒸锅用水', '高于锅的最低水位，低于蒸架')
    ],
    tools: [tool('steamer', '蒸锅', '口'), tool('dish', '耐热蒸鱼盘', '个'), tool('pan', '烧油小锅', '口'), knife, thermometer],
    steps: [
      step('备鱼和葱姜', '将{fish}清理干净，用纸巾擦干。{ginger}切片，部分垫在鱼下，余下的放入鱼腹。把{scallion}切细丝并沥干。'),
      step('上锅蒸鱼', '加{steam-water:name}，水量以{steam-water:amount}为准。水沸后放入鱼盘，盖盖大火蒸约 8–12 分钟，直到鱼肉最厚处至少 63°C。'),
      step('淋葱油', '取出鱼盘，倒去盘底蒸汁，铺上葱丝并沿盘边倒入{soy}。小锅用中火热{oil}至油面轻微波动，关火，分次淋到葱丝上。')
    ]
  },
  {
    ...illustrated,
    id: '虾仁炒蛋', image: '/assets/dish-stirfry-06.jpg', tones: ['不辣'], restricted: ['虾', '鸡蛋'],
    description: '鲜虾弹嫩，炒蛋柔软，味道鲜甜但不重。', time: '约 16 分钟',
    energyNote: '按去壳蛋液、虾仁净重和全部用油估算。',
    caution: '让虾仁煮至内部乳白而不透明，蛋液完全凝固且中心达到 71°C。',
    tip: '炒蛋时用锅铲从边缘向中间推，形成大而软的蛋块。',
    recipeSource: 'https://thewoksoflife.com/stir-fried-shrimp-eggs/',
    preparationSources: [safeCooking],
    ingredients: [
      food('shrimp', '去壳去线虾仁', 160, 85), food('egg', '去壳鸡蛋', 150, 143),
      seasoning('scallion', '小葱', 8, 32), oil(12), salt(2)
    ],
    tools: [wok, spatula, knife, bowl, thermometer],
    steps: [
      step('备虾和蛋液', '用纸巾擦干{shrimp}，把个头较大的虾仁切成两段。将{egg}与{salt}打匀，拌入切碎的{scallion}。'),
      step('先炒虾仁', '锅内加半份{oil}，用中火将虾仁两面翻炒，直到最厚处不透明，盛到干净的盘里。'),
      step('合炒出锅', '锅内加余油，中小火倒入蛋液。从锅边往内推，鸡蛋半凝固时倒回虾仁，继续炒至蛋液完全凝固且中心达到 71°C。')
    ]
  },
  {
    ...illustrated,
    id: '醋溜土豆丝', image: '/assets/dish-stirfry-07.jpg', tones: ['酸甜', '不辣'], restricted: [],
    description: '土豆切细后快炒，口感脆，米醋带来清爽的酸香。', time: '约 18 分钟',
    energyNote: '按去皮土豆和全部调味料估算。',
    caution: '选表皮完好、没有发芽或发绿的土豆。洗好的土豆丝沥干后再入锅。',
    tip: '米醋分两次放，最后一次在出锅前加，香气更明显。',
    recipeSource: 'https://chinasichuanfood.com/spicy-and-sour-potato/',
    preparationSources: [{ label: '土豆挑选参考', url: 'https://www.cfs.gov.hk/tc_chi/multimedia/multimedia_pub/multimedia_pub_fsf_172_03.html' }],
    ingredients: [
      food('potato', '去皮土豆', 330, 77), seasoning('garlic', '蒜', 6, 149), seasoning('vinegar', '纯米醋', 16, 19),
      seasoning('sugar', '白糖', 4, 387), oil(12), salt(2)
    ],
    tools: [wok, spatula, knife, tool('colander', '沥水篮', '个')],
    steps: [
      step('切丝冲洗', '将{potato}切成约 2 毫米的匀细丝，过清水冲去表面淀粉，充分沥干。把{garlic}切碎。'),
      step('快炒土豆丝', '炒锅加{oil}，中火炒香蒜末。放土豆丝，转中大火翻炒 2 分钟后拌入半份{vinegar}。'),
      step('调酸甜并出锅', '加{salt}和{sugar}，炒到土豆丝变得略透明，尝起来断生而脆。关火前淋上余下的米醋，翻匀即可。')
    ]
  },
  {
    ...illustrated,
    id: '黑椒牛柳', image: '/assets/dish-stirfry-08.jpg', tones: ['浓香'], restricted: ['牛肉', '大豆', '小麦', '辣椒'],
    description: '黑胡椒香气浓，葱椒与牛柳急炒，吃起来鲜香。', time: '约 25 分钟',
    energyNote: '按牛里脊可食部、甜椒和全部调味料估算，配饭另计。',
    caution: '整切牛肉中心至少 63°C，离火后静置至少 3 分钟。甜椒属椒类，按辣椒项筛选，生抽可能含小麦。',
    tip: '牛肉逆着纹理切成细长条。大份可分批下肉，减少出水。',
    recipeSource: 'https://www.marionskitchen.com/chinese-black-pepper-beef/',
    preparationSources: [safeCooking],
    ingredients: [
      food('beef', '牛里脊', 240, 148), food('bell-pepper', '甜椒', 100, 26), food('onion', '洋葱', 90, 40),
      seasoning('pepper', '粗磨黑胡椒', 3, 251), seasoning('starch', '玉米淀粉', 7, 381), seasoning('sugar', '白糖', 4, 387),
      soy(18), oil(18), water('water', '调汁用水', 45)
    ],
    tools: [wok, spatula, knife, tool('bowls', '腌肉与调料碗', '套'), thermometer],
    steps: [
      step('切肉并调汁', '将{beef}逆纹切成约 1 厘米粗的条。取{soy}与{starch}的各一半抓匀腌肉。剩下的生抽和淀粉与{water}、{pepper}、{sugar}调匀。'),
      step('分开炒蔬菜和牛肉', '把{onion}、{bell-pepper}切成宽条，用半份{oil}炒约 2 分钟后盛出。锅内放余油加热，铺开牛肉，煎上色后翻面。'),
      step('回锅收汁', '把蔬菜和调匀的黑椒汁倒回锅内，翻炒到酱汁裹住食材、牛柳中心至少 63°C。出锅后静置至少 3 分钟。')
    ]
  },
  {
    ...illustrated,
    id: '香菇扒菜心', image: '/assets/dish-stirfry-09.jpg', tones: ['清淡', '不辣'], restricted: ['蘑菇', '大豆', '小麦'],
    description: '香菇的鲜味和菜心的清甜互补，整道菜口味清爽。', time: '约 22 分钟',
    energyNote: '按鲜香菇、菜心净重与全部芡汁估算。',
    caution: '用可明确辨识来源的食用香菇并煮熟。生抽含大豆，常见产品也含小麦。',
    tip: '菜心焯好要沥水再摆盘，芡汁淋上时才不会被稀释。',
    recipeSource: 'https://web.jfk.edu.hk/curr/he/subject/home/liu/%E9%A6%99%E8%8F%87%E6%89%92%E8%8F%9C%E8%83%86.pdf',
    ingredients: [
      food('greens', '菜心', 300, 16), food('mushrooms', '鲜香菇', 140, 34),
      seasoning('garlic', '蒜', 7, 149), seasoning('starch', '玉米淀粉', 5, 381), soy(12), oil(10),
      water('sauce-water', '调汁用水', 100), extraWater('blanch-water', '焯菜用水', '能没过菜心')
    ],
    tools: [pot, wok, spatula, knife, bowl, strainer],
    steps: [
      step('洗菜切菇', '把{greens}洗净，较粗的菜梗纵向剖开。将{mushrooms}洗净去硬蒂，切厚片。'),
      step('焯菜心', '加{blanch-water:name}，水量以{blanch-water:amount}为准。烧开后下菜心，焯约 1–2 分钟至梗变软，捞出沥水摆盘。'),
      step('炖香菇并勾芡', '炒锅中火加{oil}，炒香切碎的{garlic}，下香菇炒约 3 分钟。用{sauce-water}调匀{soy}和{starch}，倒入锅中煮约 3 分钟至香菇熟透、汤汁略稠，连菇带汁浇在菜心上。')
    ]
  }
]
