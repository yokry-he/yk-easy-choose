import io
import json
from tempfile import TemporaryDirectory

from PIL import Image
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.exceptions import ValidationError
from django.test import TestCase, override_settings
from django.urls import reverse

from .models import Content
from .publishing import publish, restore, withdraw


def dish_content(title):
    return {'food': {
        'name': title, 'id': '青菜饭', 'group': 0, 'type': '饭类',
        'cuisine': '家常菜', 'tastes': ['不辣'], 'meals': ['晚餐'],
        'parts': ['青菜'], 'restricted': [], 'description': '青菜和米饭搭配。', 'image': '/assets/dish-rice-09.jpg',
    }, 'recipe': None}


class CatalogPublishingTest(TestCase):
    def create_dish(self):
        return Content.objects.create(kind=Content.Kind.DISH, key='青菜饭', title='青菜饭', draft=dish_content('青菜饭'))

    def test_new_main_category_does_not_change_old_category_indices(self):
        for index, category in [(0, '饭类'), (6, '凉菜'), (7, '蒸菜'), (8, '炖焖'), (9, '烘焙'), (10, '饮品'), (11, '卤味'), (12, '煮烫')]:
            payload = dish_content('测试菜')
            key = payload['food']['id'] = category
            payload['food'].update(group=index, type=category)
            if category == '烘焙':
                payload['food']['cuisine'] = '欧陆料理'
            dish = Content.objects.create(kind=Content.Kind.DISH, key=key, title=key, draft=payload)
            publish(dish.pk, '编辑员')
        categories = {food['type']: food['group'] for food in self.client.get('/api/v1/catalog/').json()['foods']}
        self.assertEqual(categories, {'饭类': 0, '凉菜': 6, '蒸菜': 7, '炖焖': 8, '烘焙': 9, '饮品': 10, '卤味': 11, '煮烫': 12})

    def test_public_catalog_returns_only_current_release_and_can_restore(self):
        dish = self.create_dish()
        initial = self.client.get('/api/v1/catalog/')
        self.assertEqual(initial.json()['foods'], [])
        first = publish(dish.pk, '编辑员')
        initial = self.client.get('/api/v1/catalog/')
        self.assertEqual(initial.json()['foods'][0]['name'], '青菜饭')
        self.assertEqual(self.client.get('/api/v1/catalog/', headers={'if-none-match': initial.headers['ETag']}).status_code, 304)

        Content.objects.filter(pk=dish.pk).update(draft=dish_content('青菜盖饭'))
        self.assertEqual(self.client.get('/api/v1/catalog/').json()['foods'][0]['name'], '青菜饭')
        publish(dish.pk, '编辑员')
        self.assertEqual(self.client.get('/api/v1/catalog/').json()['foods'][0]['name'], '青菜盖饭')
        restore(dish.pk, first.pk, '编辑员')
        self.assertEqual(self.client.get('/api/v1/catalog/').json()['foods'][0]['name'], '青菜饭')
        withdraw(dish.pk, '编辑员')
        self.assertEqual(self.client.get('/api/v1/catalog/').json()['foods'], [])

    def test_mounted_catalog_uses_its_own_image_urls_and_etag(self):
        dish = self.create_dish()
        publish(dish.pk, '编辑员')
        normal = self.client.get('/api/v1/catalog/', secure=True)
        mounted = self.client.get('/api/v1/catalog/', secure=True, SCRIPT_NAME='/prod',
                                  headers={'if-none-match': normal.headers['ETag']})
        self.assertEqual(mounted.status_code, 200)
        self.assertNotEqual(mounted.headers['ETag'], normal.headers['ETag'])
        self.assertEqual(mounted.json()['foods'][0]['image'], 'https://testserver/prod/static/assets/dish-rice-09.jpg')
        self.assertEqual(normal.json()['foods'][0]['image'], 'https://testserver/static/assets/dish-rice-09.jpg')

    def test_catalog_page_reads_ordered_published_foods_from_the_requested_version(self):
        for position in range(38):
            name = f'青菜饭{position}'
            payload = dish_content(name)
            payload['food']['id'] = name
            dish = Content.objects.create(kind=Content.Kind.DISH, key=name, title=name, draft=payload, position=37 - position)
            publish(dish.pk, '编辑员')
        draft = self.create_dish()
        snapshot = self.client.get('/api/v1/catalog/', secure=True, SCRIPT_NAME='/prod')
        self.assertEqual(snapshot.headers.get('X-Catalog-Pagination'), '1')
        full = snapshot.json()
        url = '/api/v1/catalog/page/'
        first = self.client.get(url, secure=True, SCRIPT_NAME='/prod').json()
        self.assertEqual(first, {'schemaVersion': 1, 'version': full['version'], 'foods': full['foods'][:36],
                                'total': 38, 'nextOffset': 36})
        last = self.client.get(url, {'offset': 36, 'version': full['version']}, secure=True, SCRIPT_NAME='/prod').json()
        self.assertEqual(last['foods'], full['foods'][36:])
        self.assertIsNone(last['nextOffset'])
        filtered = self.client.get(url, {'positions': '3,37', 'version': full['version']}, secure=True, SCRIPT_NAME='/prod').json()
        self.assertEqual(filtered['foods'], [full['foods'][3], full['foods'][37]])
        for query in ({'positions': '3,3', 'version': full['version']}, {'positions': '38', 'version': full['version']},
                      {'offset': '-1'}, {'positions': '1', 'offset': 0},
                      {'positions': '1'}, {'positions': ','.join(map(str, range(37))), 'version': full['version']}):
            self.assertEqual(self.client.get(url, query, secure=True, SCRIPT_NAME='/prod').status_code, 400)
        publish(draft.pk, '编辑员')
        stale = self.client.get(url, {'positions': '3,37', 'version': full['version']}, secure=True, SCRIPT_NAME='/prod')
        self.assertEqual(stale.status_code, 409)
        self.assertNotEqual(stale.json()['version'], full['version'])

    def test_nearby_shops_must_be_valid_before_replacing_public_catalog(self):
        dish = self.create_dish()
        dish.draft['food']['nearbyShops'] = [{'name': '附近示例', 'distance': '300 米'}]
        dish.save(update_fields=['draft'])
        publish(dish.pk, '编辑员')
        expected = self.client.get('/api/v1/catalog/').json()
        self.assertEqual(expected['foods'][0]['nearbyShops'], dish.draft['food']['nearbyShops'])
        dish.draft['food']['nearbyShops'][0]['distance'] = 300
        dish.save(update_fields=['draft'])
        with self.assertRaises(ValidationError):
            publish(dish.pk, '编辑员')
        self.assertEqual(self.client.get('/api/v1/catalog/').json(), expected)

    def test_site_copy_stays_private_until_published(self):
        copy = Content.objects.create(kind=Content.Kind.COPY, key='ui', title='应用文案',
                                      draft={'text': {'homeTitle': '今晚吃什么'}, 'types': {}, 'tastes': {}})
        self.assertEqual(self.client.get('/api/v1/catalog/').json()['uiConfig'], {})
        publish(copy.pk, '编辑员')
        self.assertEqual(self.client.get('/api/v1/catalog/').json()['uiConfig']['text']['homeTitle'], '今晚吃什么')
        self.assertEqual(self.client.get('/admin/').status_code, 302)

    def test_admin_upload_preview_and_publish_a_new_recipe(self):
        self.client.force_login(get_user_model().objects.create_superuser('catalog-editor'))
        cover = io.BytesIO()
        Image.new('RGB', (32, 32), 'green').save(cover, 'PNG')
        add_url = reverse('admin:catalog_dish_add')
        self.assertEqual(self.client.get(add_url).status_code, 200)
        with TemporaryDirectory() as media_root, override_settings(MEDIA_ROOT=media_root):
            result = self.client.post(add_url, {
                'title': '蘑菇饭', 'position': 90, 'food_type': '饭类', 'subtypes': ['盖饭'], 'cuisine': '家常菜',
                'tastes': ['不辣'], 'meals': ['晚餐'], 'parts': '蘑菇', 'description': '一份蘑菇饭。',
                'cover': SimpleUploadedFile('test.png', cover.getvalue(), content_type='image/png'),
                'recipe_enabled': 'on', 'servings': 2, 'time_value': '20 分钟',
                'energy_note': '按蘑菇用量估算', 'caution': '炒熟蘑菇。', 'tip': '沥干蘑菇。',
                'ingredients': json.dumps([
                    {'id': 'mushroom', 'name': '蘑菇', 'amount': 100, 'unit': '克', 'group': 'food', 'kcalPer100g': 22},
                ]),
                'tools': json.dumps([
                    {'id': 'pan', 'name': '炒锅', 'amount': 1, 'unit': '口', 'group': 'tools', 'scale': 'fixed'},
                ]),
                'steps': json.dumps([{'title': '炒制', 'instructions': '将{mushroom}炒熟。'}]),
                'nearby_shops': json.dumps([{'name': '附近示例', 'distance': '300 米'}]),
                'platform_shops': json.dumps({'meituan': [{'name': '平台示例', 'price': 10, 'minutes': 12}], 'taobao': [], 'douyin': []}),
            })
            if result.status_code != 302:
                self.fail(str(result.context['adminform'].form.errors))
            dish = Content.objects.get(pk='蘑菇饭')
            photo = dish.draft['food']['image']
            self.client.logout()
            self.assertEqual(self.client.get(photo).status_code, 404)
            self.assertEqual(self.client.get('/api/v1/catalog/').json()['foods'], [])
            self.client.force_login(get_user_model().objects.get(username='catalog-editor'))
            self.assertContains(self.client.get(reverse('admin:catalog_dish_preview', args=[dish.pk]), {'servings': 4}),
                                '将蘑菇 200 克炒熟。')
            release_url = reverse('admin:catalog_dish_release', args=[dish.pk])
            self.assertEqual(self.client.get(release_url).status_code, 405)
            self.assertEqual(self.client.post(release_url, {'action': 'publish'}).status_code, 302)
            self.client.logout()
            self.assertEqual(self.client.get(photo).headers['Content-Type'], 'image/jpeg')
            snapshot = self.client.get('/api/v1/catalog/').json()
            self.assertEqual(snapshot['recipes'][0]['id'], dish.pk)
            self.assertEqual(snapshot['foods'][0]['subtypes'], ['盖饭'])
            self.assertEqual(snapshot['foods'][0]['nearbyShops'][0]['name'], '附近示例')
            self.assertEqual(snapshot['recipes'][0]['shops']['meituan'][0]['name'], '平台示例')
