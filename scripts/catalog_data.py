"""组合随包菜谱和审阅过的扩展资料，供预览和后台共用。"""
import json
import subprocess
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG_DIR = ROOT / 'data/catalog'
APP_MEDIA_DIR = ROOT / 'data/app-media'
CATALOG_ASSETS = CATALOG_DIR / 'assets'
ASSET_DIRS = (ROOT / 'miniprogram/assets', APP_MEDIA_DIR / 'assets', CATALOG_ASSETS)
COVER_PATH = CATALOG_DIR / 'cover-overrides.json'
COVER_FIELDS = ('photoCredit', 'photoSource', 'photoLicense')


def read_starter(compiled):
    payload = subprocess.check_output([
        'node', '-e', '''
const { foods, extraTypes } = require('./catalog.js')
const { recipes } = require('./recipes.js')
const { resolveUiConfig } = require('./ui-copy.js')
const { readFileSync } = require('node:fs')
const uiConfig = resolveUiConfig(JSON.parse(readFileSync(process.argv[1], 'utf8')))
const classified = foods.map(food => ({ ...food, subtypes: food.subtypes ?? extraTypes
  .filter(type => type.dishes.includes(food.id)).map(type => type.value) }))
process.stdout.write(JSON.stringify({ schemaVersion: 1, foods: classified, recipes, uiConfig }))
''', str(ROOT / 'preview/ui-config.json')
    ], cwd=compiled)
    return json.loads(payload)


def dish_name_key(name):
    normalized = unicodedata.normalize('NFKC', name).casefold()
    for alias, common_name in (('西红柿', '番茄'), ('马铃薯', '土豆'), ('炒鸡蛋', '炒蛋')):
        normalized = normalized.replace(alias, common_name)
    return ''.join(char for char in normalized if char.isalnum())


def load_catalog(compiled, starter_only=False):
    catalog = read_starter(compiled)
    if starter_only:
        return catalog

    covers = json.loads(COVER_PATH.read_text(encoding='utf-8')) if COVER_PATH.is_file() else {}
    applied_covers = set()
    ids = {food['id'] for food in catalog['foods']}
    names = {dish_name_key(food['name']) for food in catalog['foods']}
    for path in sorted(CATALOG_DIR.glob('*.json')):
        data = json.loads(path.read_text(encoding='utf-8'))
        if 'foods' not in data or 'recipes' not in data:
            continue
        recipes = {recipe['id']: recipe for recipe in data['recipes']}
        foods = data['foods']
        if len(recipes) != len(data['recipes']) or set(recipes) != {food['id'] for food in foods}:
            raise ValueError(f'{path.name} 的菜品和菜谱未一一对应')
        for food in foods:
            dish_id = food['id']
            key = dish_name_key(food['name'])
            if dish_id in ids or key in names:
                raise ValueError(f'{path.name} 包含重复菜品：{food["name"]}（{dish_id}）')
            ids.add(dish_id)
            names.add(key)
            recipe = recipes[dish_id]
            if dish_id in covers:
                # 成品图独立于上游导入。重新整理步骤或配料时仍保留已核对的配图。
                cover = covers[dish_id]
                if not cover['photoCredit'].strip():
                    raise ValueError(f'{food["name"]} 的覆盖配图缺少署名或生成说明')
                food['image'] = recipe['image'] = cover['image']
                for field in COVER_FIELDS:
                    recipe[field] = cover[field]
                applied_covers.add(dish_id)
            filename = Path(food['image']).name
            if (food['image'] != f'/assets/{filename}' or recipe['image'] != food['image'] or
                    not any((directory / filename).is_file() for directory in ASSET_DIRS)):
                raise ValueError(f'{food["name"]} 的配图缺失：{food["image"]}')
            catalog['foods'].append(food)
            catalog['recipes'].append(recipe)
    if missing := covers.keys() - applied_covers:
        raise ValueError(f'配图覆盖表存在无法对应到扩展目录的菜品：{", ".join(sorted(missing))}')
    return catalog


def dump_catalog(catalog):
    return json.dumps(catalog, ensure_ascii=False, separators=(',', ':'))
