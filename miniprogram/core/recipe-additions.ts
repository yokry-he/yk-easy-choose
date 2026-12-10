import type { PreparationItem, Recipe } from './recipes'

const illustrated = {
  photoCredit: 'AI 生成的成品示意', photoSource: '', photoLicense: '', nutritionSource: '',
  preparationSources: [], shops: { meituan: [], taobao: [], douyin: [] }
}

const tool = (id: string, name: string, unit: string): PreparationItem =>
  ({ id, name, unit, amount: 1, group: 'tools', scale: 'fixed' })

// 菜名沿用现有菜品 ID，份量以实际投入的可食部估算，示意图沿用菜品库配图。
export const additionalRecipes: Recipe[] = [
  {
    ...illustrated,
    id: '香煎豆腐饭', image: '/assets/dish-rice-10.jpg', tones: ['浓香', '不辣'], restricted: ['大豆', '小麦'],
    description: '豆腐外面煎得焦香，里面软嫩，淋一点鲜咸的汁配米饭。', servings: 2, time: '约 20 分钟',
    energyNote: '按原方估算，含熟米饭、豆腐和整份煎油。',
    caution: '生抽含大豆，常见产品也含小麦。豆腐入锅前擦去水分，避免溅油。',
    tip: '豆腐煎到边缘微黄再翻面。如果铲起来还有阻力，可以多等一会儿。',
    recipeSource: 'https://thewoksoflife.com/pan-fried-tofu/',
    ingredients: [
      { id: 'tofu', group: 'food', name: '北豆腐', amount: 280, unit: '克', kcalPer100g: 98 },
      { id: 'rice', group: 'food', name: '熟米饭', amount: 300, unit: '克', kcalPer100g: 130 },
      { id: 'oil', group: 'seasoning', name: '食用油', amount: 12, unit: '克', kcalPer100g: 884 },
      { id: 'soy', group: 'seasoning', name: '生抽', amount: 12, unit: '克', kcalPer100g: 53 },
      { id: 'water', group: 'food', name: '调汁用水', amount: 30, unit: '毫升', kcalPer100g: 0 },
      { id: 'scallion', group: 'seasoning', name: '小葱', amount: 8, unit: '克', kcalPer100g: 32, optional: true }
    ],
    tools: [tool('pan', '平底煎锅', '口'), tool('spatula', '锅铲', '把'), tool('knife-board', '刀和砧板', '套')],
    steps: [
      { title: '切豆腐', instructions: '把{tofu}切成约 1 厘米厚的片，轻轻按干表面。' },
      { title: '两面煎黄', instructions: '锅里加{oil}，中火加热。把豆腐排开，两面各煎 3–5 分钟至金黄。' },
      { title: '调汁装碗', instructions: '混合{soy}和{water}，倒进锅里煮至略收汁，将豆腐铺到{rice}上。',
        optionalInstructions: [{ item: 'scallion', text: '有{scallion:name}可以切碎撒上。' }] }
    ]
  },
  {
    ...illustrated,
    id: '葱油拌面', image: '/assets/dish-noodle-03.jpg', tones: ['浓香', '不辣'], restricted: ['小麦', '大豆'],
    description: '小火炸出的葱油带着焦香，配咸鲜的酱汁拌进面条。', servings: 2, time: '约 20 分钟',
    energyNote: '按干面和全量葱油估算，按实际拌入的量调整。',
    caution: '面条通常含小麦，酱油含大豆且可能含小麦。葱段擦干后再放入油里，调汁时先把油锅移离火源。',
    tip: '葱段炸到金棕色就捞出，余温还会继续上色。酱汁先拌一部分，再尝味。',
    recipeSource: 'https://thewoksoflife.com/soy-scallion-noodles-cong-ban-mian/',
    ingredients: [
      { id: 'noodles', group: 'food', name: '干挂面', amount: 160, unit: '克', kcalPer100g: 348 },
      { id: 'scallion', group: 'food', name: '小葱', amount: 70, unit: '克', kcalPer100g: 32 },
      { id: 'oil', group: 'seasoning', name: '食用油', amount: 20, unit: '克', kcalPer100g: 884 },
      { id: 'soy', group: 'seasoning', name: '生抽', amount: 15, unit: '克', kcalPer100g: 53 },
      { id: 'sugar', group: 'seasoning', name: '白糖', amount: 4, unit: '克', kcalPer100g: 387, optional: true },
      { id: 'water', group: 'food', name: '煮面用水', amount: 0, unit: '', kcalPer100g: 0, amountHint: '能没过面条' }
    ],
    tools: [tool('pot', '煮面锅', '口'), tool('pan', '炸葱用小锅', '口'), tool('strainer', '漏勺', '把')],
    steps: [
      { title: '煮面', instructions: '水开后下{noodles}，按这款挂面的包装说明计时。面条没有硬芯时捞出沥水，先留一点面汤。' },
      { title: '熬葱油', instructions: '擦干{scallion}并切段，与{oil}一起放进小锅。小火慢炸至葱段金棕，关火捞出。' },
      { title: '调味拌面', instructions: '葱油略冷后，取一部分和{soy}在碗中调匀，倒入面条。觉得干时加少量面汤，再铺上炸好的葱段。',
        optionalInstructions: [{ item: 'sugar', text: '喜欢回甜可以把{sugar}先调入酱汁。' }] }
    ]
  },
  {
    ...illustrated,
    id: '小米南瓜粥', image: '/assets/dish-soup-01.jpg', tones: ['清淡', '不辣'], restricted: [],
    description: '小米煮得绵软，南瓜融进粥里带出自然的甜味。', servings: 2, time: '约 35 分钟',
    energyNote: '按干小米和去皮南瓜估算，清水不计热量。',
    caution: '小米沸腾时容易溢锅，转小火后把锅盖留一条缝。粥出锅略放凉再盛给小朋友。',
    tip: '想喝更稠的粥，可以在出锅前用勺背压碎一部分南瓜。',
    recipeSource: 'https://www.yantai.gov.cn/art/2023/10/9/art_83633_3167914.html',
    ingredients: [
      { id: 'millet', group: 'food', name: '小米', amount: 60, unit: '克', kcalPer100g: 378 },
      { id: 'pumpkin', group: 'food', name: '去皮南瓜', amount: 160, unit: '克', kcalPer100g: 26,
        replacement: { name: '去皮红薯', hint: '可按同重量换成红薯，切小块煮至筷子能穿透。' } },
      { id: 'water', group: 'food', name: '煮粥用水', amount: 780, unit: '毫升', kcalPer100g: 0 }
    ],
    tools: [tool('pot', '汤锅', '口'), tool('ladle', '汤勺', '把'), tool('knife-board', '刀和砧板', '套')],
    steps: [
      { title: '洗小米和切南瓜', instructions: '淘洗{millet}后沥水。把{pumpkin}切成约 2 厘米的小块。' },
      { title: '小火熬煮', instructions: '烧开{water}，下小米搅匀。再次沸腾后转小火，加入切好的{pumpkin:name}，保持微沸约 25 分钟。' },
      { title: '检查软烂度', instructions: '小米煮开花后检查{pumpkin:name}，能轻易压碎即可关火。粥太稠时加少量热水煮匀。' }
    ]
  },
  {
    ...illustrated,
    id: '番茄炒蛋', image: '/assets/dish-stirfry-02.jpg', tones: ['酸甜', '不辣'], restricted: ['鸡蛋'],
    description: '先炒蛋再煸番茄，让温软的蛋块吸一点番茄汁。', servings: 2, time: '约 15 分钟',
    energyNote: '按蛋液、番茄和炒菜用油估算。配餐的米饭另计。',
    caution: '配方含鸡蛋，回锅后炒到蛋液完全凝固。番茄刚入锅水汽较大，小心溅油。',
    tip: '番茄太酸时可少量调糖，比较熟的番茄通常只需要一点盐。',
    recipeSource: 'https://thewoksoflife.com/stir-fried-tomato-and-egg/',
    preparationSources: [{ label: '鸡蛋熟度参考', url: 'https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures' }],
    ingredients: [
      { id: 'egg', group: 'food', name: '鸡蛋去壳', stepName: '蛋液', amount: 150, unit: '克', kcalPer100g: 143 },
      { id: 'tomato', group: 'food', name: '番茄', amount: 300, unit: '克', kcalPer100g: 18 },
      { id: 'oil', group: 'seasoning', name: '食用油', amount: 14, unit: '克', kcalPer100g: 884 },
      { id: 'salt', group: 'seasoning', name: '盐', amount: 2, unit: '克', kcalPer100g: 0 },
      { id: 'sugar', group: 'seasoning', name: '白糖', amount: 4, unit: '克', kcalPer100g: 387, optional: true },
      { id: 'scallion', group: 'seasoning', name: '小葱', amount: 6, unit: '克', kcalPer100g: 32, optional: true }
    ],
    tools: [tool('pan', '炒锅', '口'), tool('spatula', '锅铲', '把'), tool('bowl', '打蛋碗', '个')],
    steps: [
      { title: '打蛋和切番茄', instructions: '把{egg}打散。{tomato}去蒂，切成能一口吃下的块。' },
      { title: '分别煎炒', instructions: '将{oil}分成两次用。先用一半油中火炒蛋，凝成大块时盛出。再用余油大火炒番茄约 1 分钟至出汁，加入{salt}。',
        optionalInstructions: [{ item: 'sugar', text: '酱汁偏酸时可加{sugar}，也可按口味少加。' }] },
      { title: '合炒出锅', instructions: '让蛋块重新入锅。汤汁较少时加一点水，盖锅焖约 1–2 分钟至番茄变软，确认蛋液完全凝固。',
        optionalInstructions: [{ item: 'scallion', text: '起锅时撒上切碎的{scallion}。' }] }
    ]
  },
  {
    ...illustrated,
    id: '菌菇豆腐锅', image: '/assets/dish-pot-02.jpg', tones: ['清淡', '不辣'], restricted: ['蘑菇', '大豆'],
    description: '鲜菌菇煮出清汤，豆腐和小青菜在热汤里吸足鲜味。', servings: 2, time: '约 25 分钟',
    energyNote: '按原配方估算，含少量炒菌菇用油。',
    caution: '使用来源明确的食用菌，清洗后煮熟。豆腐含大豆。',
    tip: '先少油炒一下菌菇，再加水，清水也能煮出香味。',
    recipeSource: 'https://www.elderly.gov.hk/doc/recipes/Seaweed_Mushroom_and_Tofu_Soup_EN.pdf',
    ingredients: [
      { id: 'mushrooms', group: 'food', name: '鲜香菇', amount: 180, unit: '克', kcalPer100g: 34,
        replacement: { name: '鲜平菇', hint: '可用同重量鲜平菇，掰成小朵后煮熟。', restricted: ['蘑菇'] } },
      { id: 'tofu', group: 'food', name: '嫩豆腐', amount: 240, unit: '克', kcalPer100g: 61 },
      { id: 'greens', group: 'food', name: '小白菜', amount: 120, unit: '克', kcalPer100g: 13 },
      { id: 'water', group: 'food', name: '煮汤用水', amount: 550, unit: '毫升', kcalPer100g: 0 },
      { id: 'oil', group: 'seasoning', name: '食用油', amount: 8, unit: '克', kcalPer100g: 884 },
      { id: 'salt', group: 'seasoning', name: '盐', amount: 2, unit: '克', kcalPer100g: 0 }
    ],
    tools: [tool('pot', '深汤锅', '口'), tool('ladle', '汤勺', '把'), tool('knife-board', '刀和砧板', '套')],
    steps: [
      { title: '清洗切块', instructions: '洗净{mushrooms}并切片，{tofu}切成大块，{greens}洗净切段。' },
      { title: '煮鲜汤', instructions: '锅内放{oil}，中火炒香菌菇。倒入{water}烧开，转中小火煮约 8 分钟。' },
      { title: '下豆腐和青菜', instructions: '轻轻放下{tofu:name}，再煮 5 分钟。加入{greens:name}煮软，用{salt}调味。' }
    ]
  },
  {
    ...illustrated,
    id: '葱油饼', image: '/assets/dish-snack-02.jpg', tones: ['不辣'], restricted: ['小麦'],
    description: '揉好的面团卷入葱花，煎到外皮焦脆，掰开能看见松软的层次。', servings: 2, time: '约 45 分钟',
    energyNote: '以面粉和全量用油估算，每人约一张饼。',
    caution: '面粉含小麦。热水倒入面粉后先用筷子拌，待降温再用手揉。',
    tip: '盘成卷后静置几分钟再擀，面团不容易回缩。葱花尽量擦干，饼皮较少破裂。',
    recipeSource: 'https://thewoksoflife.com/scallion-pancakes-with-garlic-soy-dipping-sauce/',
    ingredients: [
      { id: 'flour', group: 'food', name: '中筋面粉', amount: 180, unit: '克', kcalPer100g: 364 },
      { id: 'water', group: 'food', name: '揉面用热水', amount: 115, unit: '毫升', kcalPer100g: 0 },
      { id: 'scallion', group: 'food', name: '小葱', amount: 35, unit: '克', kcalPer100g: 32 },
      { id: 'oil', group: 'seasoning', name: '食用油', amount: 18, unit: '克', kcalPer100g: 884 },
      { id: 'salt', group: 'seasoning', name: '盐', amount: 2, unit: '克', kcalPer100g: 0 }
    ],
    tools: [tool('bowl', '和面盆', '个'), tool('pin', '擀面杖', '根'), tool('pan', '平底锅', '口')],
    steps: [
      { title: '和面醒面', instructions: '将{water}分次倒进{flour}，用筷子拌成絮状。凉到不烫手后揉成团，盖住醒约 20 分钟。' },
      { title: '卷入葱花', instructions: '将面团按人数均分。擀开后用一部分{oil}抹面，撒入{salt}和切碎的{scallion}。卷成长条，再盘成圆卷后擀开。' },
      { title: '小火煎香', instructions: '平底锅用余油薄薄刷一层。饼下锅后中小火两面煎至金黄，确认饼心没有生面，再切块端上桌。' }
    ]
  }
]
