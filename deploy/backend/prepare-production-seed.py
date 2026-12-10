"""把普通环境的首发公开目录整理成可导入的生产种子。"""

import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlsplit


def build_seed(published, starter, assets):
    foods = published['foods']
    recipes = published['recipes']
    starter_ids = {food['id'] for food in starter['foods']}
    if (len(foods) != 61 or len(recipes) != 61 or len(starter_ids) != 61 or
        {food['id'] for food in foods} != starter_ids or {recipe['id'] for recipe in recipes} != starter_ids):
        raise ValueError('普通环境的首发目录必须与随包的 61 个稳定标识一致。')
    image_by_id = {}
    for food in foods:
        image = urlsplit(food['image'])
        match = re.fullmatch(r'/static/assets/([a-z0-9_-]+\.(?:png|jpe?g))', image.path, re.I)
        if (image.scheme, image.netloc) != ('https', 'yokry.com') or not match or not (assets / match[1]).is_file():
            raise ValueError(f'首发菜品 {food["id"]} 使用了需要单独迁移的配图。')
        image_by_id[food['id']] = '/assets/' + match[1]
        food['image'] = image_by_id[food['id']]
    for recipe in recipes:
        recipe['image'] = image_by_id[recipe['id']]

    # 保留线上文案的运营设置，只将历史默认品牌字段与首发客户端对齐。
    ui_config = published['uiConfig']
    copy = ui_config.setdefault('text', {})
    for field in ('brand', 'sheetAbout'):
        copy[field] = starter['uiConfig']['text'][field]
    return {'schemaVersion': 1, 'foods': foods, 'recipes': recipes, 'uiConfig': ui_config}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('published', type=Path, help='普通环境公开目录 JSON')
    parser.add_argument('starter', type=Path, help='随包目录导出的 JSON')
    options = parser.parse_args()
    asset_root = Path(__file__).resolve().parents[2] / 'miniprogram' / 'assets'
    source = json.loads(options.published.read_text(encoding='utf-8'))
    if source.get('schemaVersion') != 1:
        parser.error('不支持的普通环境快照版本。')
    reference = json.loads(options.starter.read_text(encoding='utf-8'))
    print(json.dumps(build_seed(source, reference, asset_root), ensure_ascii=False))
