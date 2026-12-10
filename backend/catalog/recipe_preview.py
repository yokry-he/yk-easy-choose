import re
from decimal import Decimal, ROUND_HALF_UP


STEP_REFERENCE = re.compile(r'\{([a-z-]+)(?::(name|amount))?\}')


def prepare_preview(recipe, selection):
    """沿用小程序的份量换算和步骤引用规则，编辑器预览默认显示原配方。"""
    base = recipe['servings']
    servings = int(selection) if selection in '1 2 3 4 5 6 7 8'.split() else base

    def display_item(item):
        scale = {'fixed': 1, 'per-serving': servings}.get(item.get('scale'), Decimal(servings) / base)
        amount = Decimal(str(item['amount'])) * scale
        rounded = format(amount.quantize(Decimal('0.1'), rounding=ROUND_HALF_UP).normalize(), 'f')
        return {**item, 'amount_label': item.get('amountHint', f"{rounded} {item['unit']}")}

    ingredients = [display_item(item) for item in recipe['ingredients']]
    tools = [display_item(item) for item in recipe['tools']]
    by_id = {item['id']: item for item in ingredients + tools}

    def substitute(match):
        item = by_id[match[1]]
        name = item.get('stepName', item['name'])
        amount = item['amount_label']
        return {'name': name, 'amount': amount}.get(match[2], f'{name} {amount}')

    steps = []
    for step in recipe['steps']:
        text = step['instructions'] + ''.join(row['text'] for row in step.get('optionalInstructions', []))
        steps.append({**step, 'instructions': STEP_REFERENCE.sub(substitute, text)})
    return {**recipe, 'servings': servings, 'ingredients': ingredients, 'tools': tools, 'steps': steps}
