import json
import sys
from pathlib import Path

from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from catalog.models import Content
from catalog.publishing import publish
from catalog.validation import validate_content


class Command(BaseCommand):
    help = '导入原型菜品和文案。已有内容保留管理员的编辑与发布状态。'

    def add_arguments(self, parser):
        parser.add_argument('source', help='种子 JSON 文件路径，或用 - 从标准输入读取')

    @transaction.atomic
    def handle(self, source, **options):
        try:
            payload = json.load(sys.stdin) if source == '-' else json.loads(Path(source).read_text())
            self._import(payload)
        except (ValueError, OSError, KeyError, TypeError, ValidationError) as error:
            raise CommandError(f'种子导入失败：{error}') from error

    def _import(self, payload):
        if payload.get('schemaVersion') != 1:
            raise ValueError('不支持的种子版本')
        recipe_list = payload['recipes']
        recipes = {recipe['id']: recipe for recipe in recipe_list}
        foods = payload['foods']
        if len(recipes) != len(recipe_list) or len({food['id'] for food in foods}) != len(foods):
            raise ValueError('种子中存在重复标识')
        if set(recipes) - {food['id'] for food in foods}:
            raise ValueError('存在没有对应菜品的菜谱')
        created = 0
        for position, food in enumerate(foods):
            draft = {'food': food, 'recipe': recipes.get(food['id'])}
            validate_content(Content.Kind.DISH, food['id'], draft)
            content, added = Content.objects.get_or_create(key=food['id'], defaults={
                'kind': Content.Kind.DISH, 'title': food['name'], 'position': position, 'draft': draft,
            })
            if added:
                publish(content.pk, '初始化导入')
                created += 1
        validate_content(Content.Kind.COPY, 'ui', payload['uiConfig'])
        copy, added = Content.objects.get_or_create(key='ui', defaults={
            'kind': Content.Kind.COPY, 'title': '应用文案', 'draft': payload['uiConfig'],
        })
        if added:
            publish(copy.pk, '初始化导入')
        self.stdout.write(f'已新增并发布 {created} 道菜，输入包含 {len(foods)} 道菜、{len(recipes)} 份完整菜谱。')
