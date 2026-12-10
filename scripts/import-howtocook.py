"""把固定版本 HowToCook 文档与配图整理成项目菜库快照。"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import unicodedata
from urllib.parse import unquote, quote

REVISION = '58c1b9af7900a9489c340bca39ef94a9a62314b1'
REPO = 'https://github.com/Anduin2017/HowToCook/blob/' + REVISION + '/'
LICENSE = REPO + 'LICENSE'
REVIEWED_RECIPES = Path(__file__).with_name('howtocook-reviewed.json')
GROUPS = ('饭类', '面或粉', '粥或汤', '炒菜', '锅物', '小吃', '凉菜', '蒸菜', '炖焖', '烘焙', '饮品', '卤味', '煮烫')
BASE_DUPLICATES = '''
番茄炒鸡蛋 西红柿炒鸡蛋 西红柿炒蛋 番茄煎蛋 番茄炒蛋盖饭 西红柿鸡蛋盖饭 西红柿鸡蛋汤
西红柿蛋花汤 番茄鸡蛋汤 番茄蛋汤 番茄蛋汤面 西红柿牛肉面 兰州牛肉拉面 兰州拉面 日式乌冬
皮蛋瘦肉稀饭 南瓜小米粥 锅巴牛肉饭 电饭煲南瓜焖饭 韩式石锅拌饭 石锅拌饭 葱油拌面的做法
港式虾饺 虾仁滑蛋 滑蛋虾仁 鲜虾炒蛋 清蒸鲈鱼的做法 赛螃蟹版虾仁炒蛋 酸甜土豆丝 酸辣土豆丝
韩国泡菜锅 豆腐菌菇锅 豆腐蘑菇锅 日式寿喜烧 寿喜烧 寿喜锅 日式味增汤 味噌汤 酒酿蛋花汤
醪糟鸡蛋汤 鲜肉生煎包 红油馄饨 西安腊汁肉夹馍 肉夹馍 酸辣粉的做法
番茄牛腩 西红柿牛腩 番茄炖牛腩 西红柿土豆炖牛肉 红烧萝卜牛肉 牛肉炖白萝卜 白萝卜炖牛肉 广式萝卜牛腩
炒青菜 香菇滑鸡 鸡肉炖土豆 土豆炖鸡 家常烧白菜丸子 回锅肉的做法 葱姜清蒸鲈鱼
'''.split()
SAME_DISH = {
    '可乐鸡翅（下饭版）': '可乐鸡翅', '可乐鸡翅（糖醋版）': '可乐鸡翅',
    '家常版西湖醋鱼': '西湖醋鱼', '家常版红烧肉': '红烧肉',
    '零失败版红烧肉': '红烧肉',
}
IGNORE_DIRS = {'template', 'semi-finished', 'condiment'}
IGNORE_DISHES = set('''
使用说明 示例菜 炖人参 百里香茶 陈皮水 打发蛋白 白米饭 煮米饭 凉水 冰块 番茄红酱 披萨饼皮
淄博烧烤 吐司果酱 桂林十八酿 汤面 电饭煲蒸米饭 煮锅蒸米饭 冰粉 卤菜
'''.split())
DUPLICATE_VARIANTS = set('''
乡村啤酒鸭 芥末黄油罗氏虾 小炒肉 小米辣炒肉 红烧鲤鱼 南派红烧肉 简易红烧肉
湖南家常红烧肉 完美水煮蛋 猪油拌饭
微波炉蒸蛋 蒸水蛋 微波炉鸡蛋羹 蒸箱鸡蛋羹 微波炉荷包蛋 温泉蛋
排骨山药玉米汤 炒滑蛋 空气炸锅照烧鸡饭 蒸卤面
'''.split())
# 名称可补充风味差异，已分配的编号和原始出处保持稳定。
DISPLAY_NAMES = {'黄油煎虾': '黑椒黄油煎虾'}
SAVORY_BAKES = r'烤鱼|烤鸡|烤全翅|烤茄子'
# 原方把这些量分散写在步骤或同一行中，按原数值拆成可逐项备料的清单。
RECIPE_AMOUNTS = {
    '芝麻烧饼': ('面团用面粉 300g', '酵母粉 3g', '白糖 3g', '温水 180g', '面团用食用油 20g',
                 '油酥用面粉 30g', '盐 2g', '十三香 4g', '油酥用食用油 20g', '白芝麻 可选'),
    '猪皮冻': ('猪皮 1kg', '水 4kg', '八角 10g', '花椒 5g', '生姜 20g', '料酒 50ml', '白醋 20g',
               '盐 13g', '味精 10g', '鸡精 15g', '生抽 50ml', '老抽 20ml', '小葱 10g'),
    '水油焖蔬菜': ('叶菜类蔬菜 300g ~ 500g', '水 150ml', '盐 3g', '蚝油 3ml（可选）', '食用油 2ml'),
    '炒河粉': ('河粉 250g', '黄瓜丝 30g', '面筋块 30g', '绿豆芽 30g', '鸡蛋 1 个', '大蒜 2 个',
               '小葱 1 根', '河粉料 20g', '老抽 10ml', '生抽 15ml'),
}
SESAME_CAKE_STEP_AMOUNTS = (
    (0, '面团用面粉', '300 克面粉'), (0, '面团用食用油', '20 克食用油'),
    (1, '油酥用面粉', '30 克面粉'), (1, '油酥用食用油', '20 克食用油'),
)
SEAFOOD_REFERENCE = {
    'label': 'FDA 海鲜解冻与加热参考',
    'url': 'https://www.fda.gov/food/buy-store-serve-safe-food/selecting-and-serving-fresh-and-frozen-seafood-safely',
}
SEASONING = (r'盐|糖|蜂蜜|胡椒|花椒|孜然|油(?!菜|豆腐|条|面|麦菜|皮|果)|椒粉|椒面|味精|鸡精|'
             r'酱(?!肉|牛肉)|生抽|老抽|味极鲜|豉油|豆瓣(?!菜)|醋|料酒|酒|淀粉|香叶|桂皮|八角|茴香|香草精|'
             r'^(?:鱼露|咖喱[块粉]|(?:阳江)?豆豉|生粉|五香粉|十三香|鸡粉|蒜粉|姜粉)$')
TOOLS = r'^(?:一?口|一?个|一?把|一?只)?(?:工具|厨具|写字纸|砂锅|铝合金阳极模具|刮刀|冰箱|雪克杯|刷子|盆|杯子|杯|毛巾|蒸篦子|漏勺|定时器|平底煎锅|厚底锅|电压力锅|烤盘|锡纸盘|铝箔纸|夹子|厨房用夹|烤箱|空气炸锅|微波炉|蒸锅|电饭[锅煲]|平底锅|炒锅|高压锅|压力锅|模具|筷子|菜刀|菜板|砧板|料理机|搅拌机|打蛋器|模具|保鲜膜|裱花袋)(?:[（(].*)?$'
TOOL_FROM_METHOD = r'空气炸锅|微波炉|电饭[锅煲]|高压锅|平底锅|蒸锅|烤箱|砂锅|料理机|打蛋器|搅拌机'
ALIASES = {
    '食盐': '盐', '精盐': '盐', '味极鲜': '生抽', '生抽酱油': '生抽',
    '老抽酱油': '老抽', '食用油': '油', '植物油': '油', '炒菜油': '油',
    '大蒜': '蒜', '蒜瓣': '蒜', '大蒜瓣': '蒜', '姜片': '生姜', '鲜姜': '生姜',
    '鸡精（可选）': '鸡精', '马铃薯': '土豆', '西红柿': '番茄', '白砂糖': '白糖',
    '砂糖': '白糖', '白米饭': '米饭', '生粉': '淀粉', '白洋葱': '洋葱', '洋葱大': '洋葱', '大洋葱': '洋葱', '食用盐': '盐', '红糖粉': '红糖'
}
UNITS = {
    'g': '克', 'kg': '千克', 'ml': '毫升', 'l': '升', '克': '克', 'kg.': '千克',
    '千克': '千克', '公斤': '千克', '毫升': '毫升', '升': '升', 'cc': '毫升',
    '斤': '斤', '两': '两', '克拉': '克拉', '杯': '杯', '勺': '勺', '小勺': '小勺', '茶匙': '茶匙',
    '大勺': '大勺', '汤勺': '汤勺', '汤匙': '汤匙', '匙': '匙', '个': '个', '只': '只',
    '根': '根', '棵': '棵', '颗': '颗', '粒': '粒', '枚': '枚', '片': '片', '瓣': '瓣',
    '块': '块', '条': '条', '段': '段', '朵': '朵', '张': '张', '包': '包', '袋': '袋',
    '盒': '盒', '罐': '罐', '瓶': '瓶', '把': '把', '碗': '碗', '滴': '滴',
}
UNIT_PATTERN = '|'.join(sorted(map(re.escape, UNITS), key=len, reverse=True))
AMOUNT = rf'(?P<number>\d+(?:\.\d+)?(?:/\d+)?|半|[一二两三四五六七八九十])\s*(?P<unit>{UNIT_PATTERN})(?![a-z])'
QUANTITY = re.compile(AMOUNT, re.I)
NUMBER = {'半': .5, **dict(zip('一二两三四五六七八九十', [1, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10]))}
BULLET = re.compile(r'^\s*(?:[-*+]\s+|\d+[.、)）]\s*)')
LINK = re.compile(r'!?\[([^\]]*)\]\(([^)]+)\)')
PHOTO_PATH = re.compile(r'!\[([^\]]*)\]\(([^)]+)\)')
QUALITATIVE = re.compile(r'(?:少量|适量|少许|若干|酌量|适当|按需|一撮|一小撮|没过|按口味|按个人口味)')
RANGE = re.compile(fr'(?:\d|半)\s*(?:{UNIT_PATTERN})?\s*[-–—~～至到]\s*\d', re.I)
RATIO = re.compile(r'\d\s*[:∶：]\s*\d|\d\s*倍|\d\s*%|每\s*\d')
RECIPE_SECTIONS = re.compile(r'^#{1,6}\s+')
PROVENANCE_PREFIX = 'HowToCook 贡献者'
RESTRICTIONS = (
    ('花生', '花生|落花生|鱼皮豆'),
    ('香菜', '香菜|芫荽'),
    ('辣椒', '辣椒|剁椒|小米辣|朝天椒|二荆条|干辣椒|小米椒|豆瓣酱|郫县豆瓣|辣酱|红油|泡椒|野山椒|线椒|尖椒|小米辣|青辣椒|红辣椒|辣豆豉|韩式辣酱|韩式泡菜|鲜辣粉|藤椒酱'),
    ('牛肉', '牛肉|牛腩|牛肋|牛筋|牛排|牛腱|牛尾|牛杂|肥牛|牛肚|牛骨|牛油|牛柳|肉眼|牛里脊|牛仔骨'),
    ('猪肉', '猪|五花肉|梅花肉|里脊|大排|肋排|排骨|龙骨|火腿|午餐肉|培根|腊肉|腊肠|香肠|肉松'),
    ('鸡肉', '鸡肉|鸡胸|鸡腿|鸡翅|鸡爪|鸡脚|鸡柳|鸡排|鸡皮|鸡肝|鸡胗|鸡脖|鸡架|柴鸡|土鸡|乌鸡|三黄鸡|整鸡|嫩鸡|仔鸡|鸡骨|鸡汤|老母鸡|鸡精|鸡粉|^鸡$|鲜鸡|半只鸡|全鸡|捞鸡|手撕鸡'),
    ('鸡蛋', '鸡蛋|全蛋|蛋黄|蛋液|蛋白|蛋清|荷包蛋|温泉蛋|低筋粉蛋糕|蛋糕|蛋面|蛋奶|蛋黄酱|美乃滋|沙拉酱'),
    ('虾', '虾|虾米|虾皮|虾酱|海米|基围'),
    ('鱼', '鱼|鳝|三文鱼|鱼露|鲅|泥鳅|柴鱼|罗非|海鲈|鲫|黄花鱼|鳕|马鲛|黑鲷|鲳|鳜'),
    ('牛奶', '牛奶|奶粉|奶油|炼乳|乳清|酸奶|黄油|奶酪|芝士|干酪|乳酪|乳制品|马苏里拉|马斯卡彭|淡奶|全脂奶|纯奶'),
    ('芝麻', '芝麻|芝麻油|麻油|香油|麻酱|芝麻酱'),
    ('大豆', '大豆|豆腐|黄豆|毛豆|豆浆|豆瓣酱|腐竹|腐乳|豆皮|豆豉|豆干|千张|豆泡|油豆泡|豆芽|酱油|生抽|老抽|豉油|味噌|味增|蚝油|黄豆酱|海鲜酱'),
    ('小麦', '小麦|面粉|低筋|高筋|中筋|面包|馒头|面条|挂面|方便面|小麦粉|乌冬|生抽|老抽|酱油|面筋|面包糠|普通饼干|饼皮|馄饨皮|饺子皮|意面|意大利面|豆瓣酱|甜面酱'),
    ('蘑菇', '蘑菇|香菇|杏鲍菇|金针菇|松茸|口蘑|海鲜菇|蟹味菇|草菇|双孢菇|白玉菇|平菇|茶树菇|牛肝菌|羊肚菌|鸡枞'),
)
CATEGORIES = {
    0: ('dish-rice-09.jpg', ['午餐', '晚餐']), 1: ('dish-noodle-08.jpg', ['早餐', '午餐', '晚餐', '夜宵']),
    2: ('dish-soup-05.jpg', ['早餐', '午餐', '晚餐']), 3: ('dish-stirfry-03.jpg', ['午餐', '晚餐']),
    4: ('dish-pot-02.jpg', ['午餐', '晚餐']), 5: ('dish-snack-02.jpg', ['早餐', '午餐', '夜宵']),
    6: ('taste-table.jpg', ['午餐', '晚餐']), 7: ('taste-table.jpg', ['午餐', '晚餐']),
    8: ('dish-pot-02.jpg', ['午餐', '晚餐']), 9: ('taste-table.jpg', ['早餐', '夜宵']),
    10: ('taste-table.jpg', ['早餐', '午餐', '晚餐']), 11: ('taste-table.jpg', ['午餐', '晚餐', '夜宵']),
    12: ('taste-table.jpg', ['午餐', '晚餐']),
}


def clean(line):
    line = LINK.sub(lambda match: '' if match.group(0).startswith('!') else match[1], line)
    line = re.sub(r'<!--.*?-->|<[^>]+>|\`|\*\*|__|(?<!\w)_|_(?!\w)|\r', '', line)
    return line.strip().strip('\\').strip()


def canonical(name):
    text = unicodedata.normalize('NFKC', name).casefold()
    text = re.sub(r'\([^)]*\)|（[^）]*）|的做法$|做法$|教程$', '', text)
    text = re.sub(r'[^\w\u3400-\u9fff]', '', text).replace('马铃薯', '土豆').replace('西红柿', '番茄').replace('炒鸡蛋', '炒蛋')
    return text


def restrictions(details):
    # 鱼香是复合味型，不能只凭菜名标记含鱼。
    string = re.sub(r'鱼香(?=肉丝|茄子|鸡丝)|鱼眼', '', details)
    return [name for name, pattern in RESTRICTIONS if re.search(pattern, string)]


def list_entries(lines):
    for raw in lines:
        marker = BULLET.match(raw)
        if marker:
            item = clean(raw[marker.end():]).strip('|').strip()
            if item:
                yield item


def item_name(raw):
    clean_name = re.sub(r'[（(][^）)]*[）)]', '', raw)
    clean_name = QUANTITY.sub('', clean_name)
    clean_name = QUALITATIVE.sub('', clean_name)
    clean_name = re.split(r'(?<!\d)[，、；:：。]|（|（?可选|（?可省略', clean_name)[0]
    clean_name = re.sub(r'^(?:准备|需要|约|使用)\s*|(?:用量|用量为|用量建议|为|取|需|或|可选)$', '', clean_name)
    return clean_name.strip(' -：:，、=.\t').rstrip('的')


def match_name(name):
    key = re.sub(r'^(?:新鲜|鲜嫩|新鲜的|优质|普通)\s*', '', item_name(name))
    return ALIASES.get(key, key)


def alpha_suffix(index):
    if index < 26:
        return chr(97 + index)
    return alpha_suffix(index // 26 - 1) + chr(97 + index % 26)


def parse_number(raw):
    if raw in NUMBER:
        return NUMBER[raw]
    if '/' in raw:
        a, b = (float(value) for value in raw.split('/'))
        return a / b if b else 0
    return float(raw)


def compact_amount(raw, name):
    part = raw.replace('**', '').strip()
    for alias in sorted({name, match_name(name)}, key=len, reverse=True):
        if alias:
            part = part.replace(alias, ' ', 1)
    part = re.sub(r'的?用量(?:为|是)?|每份?需要|每份?需|需要|取|加入|^约|^大约', '', part)
    return part.strip(' :：，、;；。\t')[:120]


def amount_from(original, required, measured):
    for row in (measured, required):
        if not row:
            continue
        normalized = unicodedata.normalize('NFKC', row)
        # 括注中的重量可能只是换算，例如 1 个（约 50g）。以原方的主用量作为缩放基准。
        main_text = re.sub(r'\([^)]*\)', '', normalized)
        if QUANTITY.search(main_text):
            normalized = main_text
        candidates = list(QUANTITY.finditer(normalized))
        text = compact_amount(row, original)
        if RANGE.search(normalized) or RATIO.search(normalized) or len(candidates) > 1:
            return {'amount': 0, 'unit': '', 'amountHint': text or row[:120]}
        if len(candidates) == 1:
            found = candidates[0]
            if re.search(r'左右|可酌情|约半|少许|适量|少量', normalized):
                return {'amount': 0, 'unit': '', 'amountHint': text or row[:120]}
            return {'amount': parse_number(found['number']), 'unit': UNITS[found['unit'].lower()]}
        if qualitative := QUALITATIVE.search(normalized):
            return {'amount': 0, 'unit': '', 'amountHint': qualitative[0]}
    return {'amount': 0, 'unit': '', 'amountHint': '原方未注明用量'}


def amount_entries(lines):
    entries = list(list_entries(lines))
    header = []
    for line in lines:
        if not line.strip().startswith('|'):
            header = []
            continue
        cells = [clean(col) for col in line.strip().strip('|').split('|')]
        if len(cells) < 2:
            continue
        if re.search('原料|食材|材料', cells[0]):
            header = cells
            continue
        if not header or not any(re.search('用量|数量|份|重量|分量', col) for col in header[1:]):
            continue
        if not re.search('[\u3400-\u9fffA-Za-z]', cells[0]):
            continue
        # 配比表用第一列实际份量。若单位单列，仅连接原数量和该单位。
        if len(cells) >= 3 and header[-1] == '单位':
            entries.append(f'{cells[0]} {cells[1]} {cells[-1]}')
        else:
            entries.append(f'{cells[0]} {cells[1]}')
    return entries


def ingredients_from(required_lines, quantity_lines):
    required = [part.strip() for entry in list_entries(required_lines)
                for part in re.split(r'\s+\+\s+', entry)]
    amounts = amount_entries(quantity_lines)
    selected = []
    seen = set()
    for raw in required:
        # 表示人数的句子、子标题和工具都不进入食材；其他说明保留在原文。
        if re.search(r'^(?:单人|每份|按|假设|选用|可用|根据|食材(?:如下)?$|工具(?:如下)?$|[\d一二两三四五六七八九十]+\s*人份)', raw) or len(raw) > 82:
            continue
        name = item_name(raw)
        normalized = match_name(name)
        if not re.search('[\u3400-\u9fffA-Za-z]', name) or not (1 <= len(name) <= 30) or normalized in seen or name in {'材料', '原料', '主料', '辅料', '配料', '注', '调味料', '其他调味料', '原则', '准备食材'} or re.search(TOOLS, name) or name.endswith(('模具', '的锅', '容器', '水锅')) or re.search(r'厨房纸|锡箔纸|^汤匙$|其他调料|^必备$|打蛋器|空气炸锅|^炒锅$', name):
            continue
        seen.add(normalized)
        aliases = {alias for alias, canonical_name in ALIASES.items() if canonical_name == normalized}
        aliases.update((name, normalized))
        candidates = [row for row in amounts if any(alias and alias in row for alias in aliases)]
        measured = next((row for row in candidates if match_name(row) == normalized
                         or match_name(row.split('：', 1)[0]) == normalized), '')
        measured = measured or next((row for row in candidates if QUANTITY.search(row) or QUALITATIVE.search(row)), '')
        data = {
            'id': 'ingredient-' + alpha_suffix(len(selected)), 'name': name, 'kcalPer100g': 0,
            'group': 'seasoning' if re.search(SEASONING, name) else 'food',
            **amount_from(name, raw, measured)
        }
        if re.search('可选|可省略|非必需|任意选用', raw):
            data['optional'] = True
        selected.append(data)
    # 有些原方在原料清单省略水、油等辅料，仅在数量表中列出。
    for row in amounts:
        match = re.match(r'^([^：:，,、。；;0-9]{1,22}?)[：: ](?:约 )?([0-9半一二两三四五六七八九十])', row)
        if not match:
            continue
        name = item_name(match[1])
        normalized = match_name(name)
        if not name or normalized in seen or name in {'量', '水量', '油量', '用量', '比例', '基准', '注', '容量', '可选', '食材', '排骨和水'} or re.search(TOOLS, name):
            continue
        if re.search(r'^(?:(?:每|第|水温|锅温|份量|步骤|时间|切|腌|烤|炒|蒸|可用|如果|先|再|模具|直径|人员|可做)|[^\u3400-\u9fff])', name):
            continue
        if not QUANTITY.search(row):
            continue
        seen.add(normalized)
        selected.append({'id': 'ingredient-' + alpha_suffix(len(selected)), 'name': name, 'kcalPer100g': 0,
                         'group': 'seasoning' if re.search(SEASONING, name) else 'food',
                         **amount_from(name, '', row)})
    if not selected and amounts:
        # 部分原文只在用量一节逐项列材料。
        return ingredients_from(quantity_lines, [])
    return selected


def reference_step(line, ingredients):
    for item in reversed(ingredients):
        if not item['amount'] or 'amountHint' in item:
            continue
        name = re.escape(item['name'])
        expressed_units = [label for label, unit in UNITS.items() if unit == item['unit']]
        unit = '|'.join(map(re.escape, expressed_units))
        amount = str(int(item['amount'])) if int(item['amount']) == item['amount'] else str(item['amount'])
        expression = rf'(?<![\d.～~\-至到/]){amount}(?:\.0+)?\s*(?:{unit})(?![a-z])'
        ref = '{' + item['id'] + '}'
        line = re.sub(rf'{expression}\s*{name}|{name}\s*{expression}', lambda match: ref, line, flags=re.I)
    return line


def steps_from(lines, ingredients):
    result = []
    heading = ''
    for original in lines:
        value = clean(original)
        if not value or re.match(r'^\|[ -:|]+\|$|^---|^如果您遵循|^如果你遵循|^!\[|^https?://', value):
            continue
        if RECIPE_SECTIONS.match(value):
            heading = RECIPE_SECTIONS.sub('', value).strip()
            continue
        value = BULLET.sub('', value)
        value = value.lstrip('> ').strip()
        if not value or not re.search('[\u3400-\u9fffA-Za-z]', value):
            continue
        if value.startswith('|'):
            value = '；'.join(cell.strip() for cell in value.strip('|').split('|') if cell.strip())
        if len(value) < 5:
            continue
        label = heading if heading else f'步骤 {len(result) + 1}'
        result.append({'title': label[:42], 'instructions': reference_step(value, ingredients)})
    return result


def read_sections(content):
    sections = {}
    selected = 'intro'
    for line in content.splitlines():
        match = re.match(r'^##\s+(.+)', line)
        if match:
            label = match[1]
            if re.search(r'附加|参考|小贴士|小技巧|小提示|注意|资料|备注|提示', label):
                selected = 'notes'
            elif re.search(r'操作|步骤|烹饪|做法|制作|方法', label):
                selected = 'steps'
            elif re.search(r'计算|用量|分量|份量|配比|配方|比例', label):
                selected = 'quantity'
            elif re.search(r'原料|材料|食材|准备|工具', label):
                selected = 'ingredients'
            else:
                selected = 'other'
            continue
        sections.setdefault(selected, []).append(line)
    return sections


def parse_servings(lines):
    intro = ' '.join(lines)
    if match := re.search(r'(?:以\s*|适合\s*|按\s*|以下是\s*|约\s*|共\s*)?([1-8一二两三四五六七八])\s*(?:人份|人食用|人食量|人用|人份量|人的分量)', intro):
        return int(parse_number(match[1])), True
    return 1, False


def cuisine_of(name, intro):
    for pattern, label in (
        ('四川|川菜|川式|川味|重庆|巴蜀|成都|自贡|乐山', '川菜'),
        ('广东|粤式|粤菜|广式|广东|潮汕|港式|港澳|岭南|顺德|广州', '粤菜'),
        ('江浙|江南|杭州|苏式|苏州|杭帮|浙江|江苏|淮扬|沪菜|上海|无锡|绍兴|宁波|本帮', '江浙菜'),
        ('新疆|西北|陕西|陕式|西安|兰州|甘肃|山西', '西北菜'),
        ('韩国|韩式|韩餐|韩风|日式|日本|和风|日餐|寿喜', '日韩料理'),
    ):
        if re.search(pattern, name) or re.search(pattern, intro[:133]):
            return label
    return '家常菜'


def food_group(source, name, intro, steps):
    if source == 'drink':
        return 10, []
    if name in {'水煮鱼', '水煮牛肉', '水煮肉片', '白灼菜心', '水煮玉米', '话梅煮毛豆'}:
        return 12, []
    # 白灼虾原方仅加料酒并上盖焖熟。煎烤羊排原方先炖后用锅煎酥。
    if name in {'白灼虾', '煎烤羊排'}:
        return 8, []
    if name in {'猪皮冻', '芹菜拌茶树菇'}:
        return 6, []
    if re.search(SAVORY_BAKES, name) and re.search('烤箱|空气炸锅', steps):
        return 9, []
    if '鸡蛋羹' in name:
        return 7, []
    if source == 'soup' or re.search(r'粥$|羹$|汤$|疙瘩汤$|汤羹$', name):
        return 2, ['粥类' if '粥' in name else '汤类']
    if re.search(r'炒饭|盖饭|拌饭|焖饭|烩饭|蒸饭|米饭|饭团|饭$|米线卷|手抓饭|蛋包饭', name) and '米线卷' not in name:
        return 0, (['炒饭'] if '炒饭' in name else ['盖饭'] if '盖饭' in name else [])
    if re.search(r'面$|面条|拉面|粉丝$|米粉$|河粉|米线$|乌冬|意面|意大利面|通心粉|蕨根粉|螺蛳粉|猪肉粉|泡面|凉皮', name):
        return 1, (['拌面'] if re.search('拌|酱面|凉面|干|凉皮|油泼|炒', name) else ['汤面'] if re.search('汤|煮|拉面|乌冬|米线', name) else [])
    if re.search(r'(凉拌|凉菜|拍黄瓜|虎皮尖椒|乾隆白菜|皮蛋豆腐|糖拌|冷盘|口水鸡|捞汁|无骨鸡爪|口水鸡|夫妻肺片|沙拉|棒棒鸡|糖醋萝卜|腌萝卜)', name):
        return 6, []
    if re.search(r'^[自酱香五十慢红香蒸]*(?:卤|酱)(?:鸡|肉|猪|牛|鸭|蛋|肘|排|味|汁)', name):
        return 11, []
    if re.search(r'馒头|花卷|包子|烧麦|饺|春卷|糯米鸡|云吞|馄饨|煎饼|煎饼果子|肉饼|手抓饼|肉夹馍|锅贴|年糕|麻团|锅盔', name):
        return 5, ['面点']
    if re.search('蛋糕|曲奇|派$|面包|蛋挞|吐司|布朗尼|泡芙|司康|千层酥|饼干|戚风|可颂|欧包|苏打饼|烤布蕾', name) or (
        source == 'dessert' and '烤箱' in steps and not re.search('免烤|无需烤箱', intro)):
        return 9, []
    if source == 'dessert' or re.search('汤圆|甜品|冰粉|芋圆|奶冻|布丁', name):
        return 5, ['甜品']
    if re.search('火锅|煲$|砂锅|焖锅|冒菜|香锅|麻辣烫', name):
        return 4, []
    if re.search('蒸|桂花糯米藕|扣肉|豉汁排骨|冬瓜桑拿鸡|微波葱姜', name):
        return 7, []
    if re.search('炖|焖|红烧|酱烧|烧排|烧肉|烧鸡|烧鸭|油焖|酱牛|大盘鸡|杀猪菜|啤酒鸭|可乐鸡翅|柱候牛腩|老妈蹄花|烩酸菜', name):
        return 8, []
    if source in ('staple', 'breakfast') or re.search('炸|烤|煎虾|熏', name):
        return 5, []
    return 3, []


def tones_from(name, intro, ingredients):
    tones = []
    measured = '、'.join(item['name'] for item in ingredients)
    chili = '辣椒' in restrictions(measured)
    if chili or re.search('麻辣|香辣|酸辣|鲜辣|微辣|甜辣|辣味|辣香|辣劲', name + intro):
        tones.append('辣')
    else:
        tones.append('不辣')
    if re.search('酸甜|甜酸|糖醋|茄汁', name + intro):
        tones.append('酸甜')
    elif re.search('酸|鱼香|醋溜', name) or re.search('酸香|微酸|酸鲜|酸爽|醋香', intro):
        tones.append('酸')
    elif re.search('微甜|清甜|甜味|甜润|香甜|奶甜', intro):
        tones.append('甜')
    if re.search('麻辣|椒麻|麻香|藤椒|花椒香|麻味', name + intro):
        tones.append('麻')
    if re.search('清淡|清爽|清鲜|原汁原味|清香|清蒸|白灼', name + intro):
        tones.append('清淡')
    if re.search('浓郁|浓香|醇厚|鲜香|酱香|蒜香|奶香|焦香|咸香|香脆', intro):
        tones.append('浓香')
    return list(dict.fromkeys(tones))


def summary_from(name, intro):
    paragraphs = [clean(value) for value in intro if value.strip() and not re.match('#|预估|难度|参考', value)]
    source = next((value for value in paragraphs if len(value) >= 8), '')
    sentences = re.split(r'(?<=[。！？])', source)
    descriptive = [s for s in sentences if s and not re.search('富含|有助于|营养|功效|预计|耗时|新手|难度|大约需要|烹饪时间', s)]
    if descriptive:
        return ''.join(descriptive[:2])[:122]
    if source:
        return re.split('，|。', source, maxsplit=1)[0][:110] + '。'
    return name + '沿用 HowToCook 原方的原料搭配和火候。'


def prep_time(content):
    pattern = r'(?:(?:预计|估计|全程|耗时|用时|时长|整体|共计|约需|耗费|大约|总计)[^。；;\n，,]{0,14}?)(?<![\d.])([\d一二两三四五六七八九十半]+(?:\.\d+)?\s*(?:个?半?小时|分钟|天)(?:\s*\d+\s*分钟)?)'
    if match := re.search(pattern, content[:1500]):
        return '约 ' + match[1].strip()
    return '用时见各步骤'


def equipment(ingredient_lines, raw_steps, group):
    names = [name for name in list_entries(ingredient_lines) if re.match(TOOLS, name)]
    names += re.findall(TOOL_FROM_METHOD, raw_steps)
    if not names:
        names = [['锅', '锅', '汤锅', '炒锅', '锅', '锅', '拌碗', '蒸锅', '炖锅', '烤箱', '杯或壶', '汤锅', '汤锅'][group]]
    return [
        {'id': 'tool-' + alpha_suffix(index), 'name': name, 'amount': 1, 'unit': '件',
         'group': 'tools', 'scale': 'fixed'}
        for index, name in enumerate(dict.fromkeys(clean(name) for name in names if clean(name)))
    ]


def source_url(path, source):
    return REPO + quote(path.relative_to(source).as_posix())


def find_photo(path, content):
    candidates = []
    for label, raw in PHOTO_PATH.findall(content):
        raw = raw.strip(' <>"\'').replace('\\', '/')
        if re.match(r'^https?://|^//|^/', raw) or not re.search(r'\.(?:png|jpe?g|webp)$', raw, re.I):
            continue
        if re.search(r'作为版权|图示|原料|材料|步骤|过程|包装|二维码|火候|刀法|备料|模具|准备|示意|工具', label):
            continue
        image = path.parent / unquote(raw)
        if image.is_file():
            rank = 0 if re.search('成品|出锅|完成|装盘|盛盘', label + raw) else 1 if '预览图' in label else 2
            candidates.append((rank, image))
    if candidates:
        return sorted(candidates, key=lambda candidate: candidate[0])[0][1]


def render_photo(file, source, output):
    from PIL import Image, ImageOps
    detected = file.relative_to(source).as_posix().encode('utf-8')
    target = 'ext-htc-' + hashlib.sha256(detected).hexdigest()[:14] + '.jpg'
    with Image.open(file) as original:
        image = ImageOps.exif_transpose(original).convert('RGB')
        image.thumbnail((390, 310), Image.Resampling.LANCZOS)
        image.save(output / target, 'JPEG', quality=70, optimize=True)
    return '/assets/' + target


def adapt_seafood_handling(name, steps):
    if name == '水煮鱼':
        replacements = [
            ('室温自然解冻', '准备：冷冻巴沙鱼提前冷藏解冻，解冻后再切片。'),
            ('常温静置', '盖好后冷藏腌制约 30 分钟。'),
            ('水再次沸腾后', '鱼片重新煮沸后继续煮至鱼肉全熟，最厚处达到约 63°C 后盛盘。'),
        ]
    elif name == '香煎翘嘴鱼':
        replacements = [
            ('保鲜层进行腌制', '用原方的盐、料酒和姜末抹匀，盖好后冷藏腌制 6～12 小时。'),
            ('绳挂起晾晒', '取出鱼，擦干水分，放在干净的架子上并用盘接汁，在冰箱里冷藏至表面稍干。'),
        ]
    else:
        return False
    for step in steps:
        for phrase, replacement in replacements:
            if phrase in step['instructions']:
                if phrase == '水再次沸腾后':
                    step['instructions'] = step['instructions'].replace('水再次沸腾后即可盛盘。', replacement)
                else:
                    step['instructions'] = replacement
    return True


def convert(path, source, assets, excluded):
    content = path.read_text(encoding='utf-8-sig')
    title = re.search(r'^#\s+(.+)', content, re.M)
    if not title:
        return None, '没有标题'
    name = re.sub(r'(?:的做法|做法|食谱|菜谱)$', '', clean(title[1]).strip(' #'))
    if name in SAME_DISH:
        name = SAME_DISH[name]
    name = name.replace('（家庭版）', '').replace('（家常版）', '')
    name_key = canonical(name)
    if not name_key or name in IGNORE_DISHES or name in DUPLICATE_VARIANTS or name_key in excluded:
        return None, '重名或非成品菜'
    section = read_sections(content)
    intro_lines = section.get('intro', [])
    quantity_lines = section.get('quantity', [])
    ingredient_lines = section.get('ingredients', [])
    if selected_amounts := RECIPE_AMOUNTS.get(name):
        yield_lines = [f'- {entry}' for entry in selected_amounts]
        ingredients = ingredients_from(yield_lines, yield_lines)
    else:
        ingredients = ingredients_from(ingredient_lines, quantity_lines)
    steps = steps_from(section.get('steps', []), ingredients)
    if not ingredients or len(steps) < 2:
        return None, '原方步骤或食材不全'
    if name == '芝麻烧饼':
        by_name = {item['name']: item['id'] for item in ingredients}
        for index, item, phrase in SESAME_CAKE_STEP_AMOUNTS:
            steps[index]['instructions'] = steps[index]['instructions'].replace(phrase, '{' + by_name[item] + '}')
    seafood_adapted = adapt_seafood_handling(name, steps)
    intro = summary_from(name, intro_lines)
    if name == '香煎翘嘴鱼':
        intro = '翘嘴鱼先经冷藏腌制，再煎至外皮金黄，带有豆瓣酱与青椒的香气。'
    raw_steps = ' '.join(item['instructions'] for item in steps)
    upstream_category = path.relative_to(source).parts[1]
    group, subtypes = food_group(upstream_category, name, intro, raw_steps)
    image = '/assets/' + CATEGORIES[group][0]
    photo_credit = '分类示意图 · 点饼点酱'
    photo_source, photo_license = '', ''
    if photo := find_photo(path, content):
        try:
            image = render_photo(photo, source, assets)
            photo_credit = '原方配图 · HowToCook 贡献者 · Unlicense'
            photo_source = source_url(photo.resolve(), source)
            photo_license = LICENSE
        except (OSError, ValueError):
            pass
    servings, stated_servings = parse_servings(quantity_lines + intro_lines)
    detail = ' '.join([name, *list_entries(ingredient_lines), *list_entries(quantity_lines)])
    restricted = restrictions(detail)
    flavors = tones_from(name, intro, ingredients)
    url = source_url(path, source)
    notes = [line for line in list_entries(section.get('notes', [])) if not re.search('网站|参考|来源|github|Issue|Pull request|http', line, re.I)]
    if seafood_adapted:
        notes = [line for line in notes if not re.search('晾晒|常温|室温|自然解冻', line)]
    caution = '复合调料请核对包装配料；有忌口时按实际食材调整。'
    if not stated_servings:
        caution += '原方未标注实际人数，默认按原方一批显示。'
    food = {
        'id': name, 'name': DISPLAY_NAMES.get(name, name), 'group': group, 'type': GROUPS[group], 'subtypes': subtypes,
        'cuisine': cuisine_of(name, ' '.join(intro_lines)), 'tastes': flavors,
        'parts': [item['name'] for item in ingredients],
        'meals': ['午餐', '晚餐'] if group == 9 and re.search(SAVORY_BAKES, name) else CATEGORIES[group][1],
        'restricted': restricted, 'description': intro, 'image': image
    }
    sources = [{'label': 'HowToCook · Unlicense', 'url': LICENSE}]
    adaptation = '整理用料、份量说明、步骤和忌口标签。'
    if seafood_adapted:
        sources.append(SEAFOOD_REFERENCE)
        adaptation += '按食品安全指南整理相关解冻、腌制或煮制步骤。'
    recipe = {
        'id': name, 'description': intro, 'servings': servings, 'time': prep_time(content),
        'energyNote': '原方未提供可核验的每份热量。', 'caution': caution,
        'tip': notes[0][:240] if notes else '部分用量按原文以区间或适量给出，调整份量时请结合实际食材。',
        'tones': flavors, 'restricted': restricted, 'image': image, 'photoCredit': photo_credit,
        'photoSource': photo_source, 'photoLicense': photo_license, 'recipeSource': url, 'nutritionSource': '',
        'source': {'name': PROVENANCE_PREFIX, 'url': url, 'license': 'Unlicense', 'licenseUrl': LICENSE,
                   'revision': REVISION, 'adaptation': adaptation},
        'ingredients': ingredients, 'tools': equipment(ingredient_lines, raw_steps, group),
        'steps': steps, 'preparationSources': sources, 'shops': {'meituan': [], 'taobao': [], 'douyin': []}
    }
    excluded.add(name_key)
    return (food, recipe), None


def apply_review(food, recipe, review):
    # 固定原方在计算用量和步骤上有例外。按稳定菜品和备料 ID 复用已人工核对的内容。
    for field, value in review.items():
        if field == 'steps':
            for number, step in value.items():
                recipe['steps'][int(number) - 1] = step
        elif field == 'adaptationNote':
            recipe['source']['adaptation'] += value
        elif field == 'extraSources':
            recipe['preparationSources'].extend(value)
        else:
            recipe[field] = value
    food['parts'] = [item['name'] for item in recipe['ingredients']]
    food['restricted'] = recipe['restricted']


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source', type=Path, help='固定提交的归档解压目录')
    cli.add_argument('base', type=Path, help='仅含原 61 道随包菜品的种子 JSON')
    cli.add_argument('output', type=Path, help='输出的 HowToCook 目录 JSON')
    args = cli.parse_args()
    source = args.source.resolve()
    if source.name != 'HowToCook-' + REVISION or 'unencumbered' not in (source / 'LICENSE').read_text():
        cli.error('请使用对应提交的原始 HowToCook 归档')
    base = json.loads(args.base.read_text())
    reviewed = json.loads(REVIEWED_RECIPES.read_text(encoding='utf-8'))
    excluded = {canonical(name) for name in BASE_DUPLICATES} | {canonical(food['id']) for food in base['foods']}
    assets = args.output.parent / 'assets'
    assets.mkdir(parents=True, exist_ok=True)
    files = sorted((source / 'dishes').rglob('*.md'))
    foods, recipes, skipped = [], [], []
    for path in files:
        if path.relative_to(source).parts[1] in IGNORE_DIRS or path.name.lower() in ('readme.md', 'index.md'):
            continue
        record, reason = convert(path, source, assets, excluded)
        if not record:
            skipped.append((path.relative_to(source).as_posix(), reason))
            continue
        food, recipe = record
        if review := reviewed.pop(food['id'], None):
            apply_review(food, recipe, review)
        foods.append(food)
        recipes.append(recipe)
    if reviewed:
        cli.error(f'人工复核记录找不到对应菜谱：{", ".join(sorted(reviewed))}')
    def rows(records):
        return ',\n'.join('    ' + json.dumps(record, ensure_ascii=False, separators=(',', ':')) for record in records)

    args.output.write_text('{' + '\n  "foods": [\n' + rows(foods) + '\n  ],\n  "recipes": [\n' +
                           rows(recipes) + '\n  ]\n}\n', encoding='utf-8')
    print(f'整理 {len(foods)} 道菜，源图 {sum(bool(r["photoSource"]) for r in recipes)} 张')
    print('分类：', dict(Counter(food['type'] for food in foods)))
    for path, reason in skipped:
        print(reason, path)


if __name__ == '__main__':
    main()
