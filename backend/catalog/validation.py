import math
import re

from django.core.exceptions import ValidationError

# 主类索引已写入历史发布快照，新类别追加在现有主类之后。
TYPES = ('饭类', '面或粉', '粥或汤', '炒菜', '锅物', '小吃', '凉菜', '蒸菜', '炖焖', '烘焙', '饮品', '卤味', '煮烫')
# 保留旧数据里的蒸制标签，新菜也可直接把蒸菜作为主类。
EXTRA_TYPES = ('盖饭', '炒饭', '汤面', '拌面', '粥类', '汤类', '蒸菜', '面点', '甜品')
CUISINES = ('家常菜', '川菜', '粤菜', '江浙菜', '西北菜', '日韩料理',
            '欧陆料理', '美式料理', '东南亚料理', '南亚料理', '中东料理', '拉美料理')
MEALS = ('早餐', '午餐', '晚餐', '夜宵')
TASTES = ('辣', '酸', '甜', '麻', '清淡', '浓香', '酸甜', '不辣')
PLATFORMS = ('meituan', 'taobao', 'douyin')
RESTRICTIONS = ('花生', '香菜', '辣椒', '牛肉', '猪肉', '鸡肉', '鸡蛋', '虾', '鱼', '牛奶', '芝麻', '大豆', '小麦', '蘑菇')
PHOTO = re.compile(r'^/(?:assets/[a-z0-9-]+\.(?:jpg|png)|media/dish/[a-f0-9]{32}\.jpg)$')
ITEM_ID = re.compile(r'^[a-z-]+$')
REFERENCE = re.compile(r'\{([a-z-]+)(?::(?:name|amount))?\}')


def require(condition, message):
    if not condition:
        raise ValidationError(message)


def number(value):
    return type(value) in (int, float) and math.isfinite(value) and value >= 0


def text(value):
    return isinstance(value, str) and bool(value.strip())


def labels(value):
    return isinstance(value, list) and all(text(item) for item in value)


def validate_content(kind, key, payload):
    require(isinstance(payload, dict), '请输入有效的内容。')
    if kind == 'copy':
        for group in ('text', 'tastes', 'types'):
            value = payload.get(group, {})
            require(isinstance(value, dict) and all(isinstance(label, str) and len(label) <= 256 for label in value.values()),
                    '文案字段必须为长度不超过 256 字的文本。')
        return

    food = payload.get('food')
    require(isinstance(food, dict) and food.get('id') == key and text(food.get('name')), '请填写菜名并保留稳定的菜品标识。')
    require(food.get('type') in TYPES and type(food.get('group')) is int and TYPES.index(food['type']) == food['group'],
            '请选择有效的食物类型。')
    subtypes = food.get('subtypes', [])
    require(isinstance(subtypes, list) and all(value in EXTRA_TYPES for value in subtypes), '请选择有效的细分类。')
    require(food.get('cuisine') in CUISINES, '请选择菜系。')
    for field in ('tastes', 'parts', 'meals', 'restricted'):
        require(labels(food.get(field)), f'菜品 {field} 必须是一组有效文字。')
    require(text(food.get('description')), '请填写菜品简介。')
    require(isinstance(food.get('image'), str) and PHOTO.fullmatch(food['image']), '请选择菜品配图。')
    nearby = food.get('nearbyShops', [])
    require(isinstance(nearby, list) and all(isinstance(shop, dict) and text(shop.get('name'))
                and text(shop.get('distance')) for shop in nearby), '附近商家需要填写名称和距离。')

    recipe = payload.get('recipe')
    if recipe is None:
        return
    require(isinstance(recipe, dict) and recipe.get('id') == key, '完整菜谱的标识应与菜品一致。')
    require(all(isinstance(recipe.get(field), str) for field in ('description', 'photoCredit', 'photoSource',
                'photoLicense', 'recipeSource', 'nutritionSource')), '请补全菜谱简介和来源字段。')
    require(labels(recipe.get('tones')) and labels(recipe.get('restricted')), '请补全菜谱口味和忌口字段。')
    servings = recipe.get('servings')
    require(type(servings) is int and 1 <= servings <= 8, '基准人份须在 1 到 8 之间。')
    for field in ('time', 'energyNote', 'caution', 'tip'):
        require(text(recipe.get(field)), f'请填写完整菜谱的 {field}。')
    ingredients, tools, steps = (recipe.get(field) for field in ('ingredients', 'tools', 'steps'))
    require(isinstance(ingredients, list) and ingredients and isinstance(tools, list) and tools
            and isinstance(steps, list) and steps, '至少需要一项食材、一项厨具和一个做法步骤。')
    ids = set()
    for item in [*ingredients, *tools]:
        require(isinstance(item, dict) and isinstance(item.get('id'), str) and ITEM_ID.fullmatch(item['id'])
                and item['id'] not in ids and text(item.get('name')) and number(item.get('amount')),
                '备料项目需要互不重复的英文标识、名称和非负用量。')
        require(isinstance(item.get('unit'), str), '请为备料设置单位。')
        require(('scale' not in item or item['scale'] in ('fixed', 'per-serving')) and
                ('optional' not in item or isinstance(item['optional'], bool)) and
                all(field not in item or text(item[field]) for field in ('stepName', 'amountHint')),
                '备料的换算方式、可选标记或提示无效。')
        if 'replacement' in item:
            replacement = item['replacement']
            require(isinstance(replacement, dict) and text(replacement.get('name')) and
                    isinstance(replacement.get('hint'), str) and labels(replacement.get('restricted', [])),
                    '备料替代项需要填写名称、提示和有效的忌口列表。')
        ids.add(item['id'])
    for item in ingredients:
        require(item.get('group') in ('food', 'seasoning') and number(item.get('kcalPer100g')), '请补全食材分组和估算热量。')
    require(all(item.get('group') == 'tools' for item in tools), '厨具项目必须归到厨具组。')
    for step in steps:
        require(isinstance(step, dict) and text(step.get('title')) and text(step.get('instructions')), '每个做法步骤都需要标题和正文。')
        require(all(reference in ids for reference in REFERENCE.findall(step['instructions'])), '做法引用了不存在的备料项目。')
        optional_steps = step.get('optionalInstructions', [])
        require(isinstance(optional_steps, list), '可选做法必须是一组步骤。')
        for optional in optional_steps:
            require(isinstance(optional, dict) and optional.get('item') in ids and text(optional.get('text'))
                    and all(reference in ids for reference in REFERENCE.findall(optional['text'])),
                    '可选做法引用了不存在的备料项目。')
    sources = recipe.get('preparationSources')
    require(isinstance(sources, list) and all(isinstance(source, dict) and text(source.get('label'))
                and text(source.get('url')) for source in sources), '菜谱补充来源需要填写名称和链接。')
    shops = recipe.get('shops')
    require(isinstance(shops, dict), '请为外卖平台提供门店列表。')
    for platform in PLATFORMS:
        entries = shops.get(platform)
        require(isinstance(entries, list) and all(isinstance(shop, dict) and text(shop.get('name'))
                    and number(shop.get('price')) and number(shop.get('minutes')) for shop in entries),
                '各外卖平台的示例需要填写门店名称、非负价格和预计送达分钟数。')
