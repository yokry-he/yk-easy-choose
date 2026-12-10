import io
import json
from uuid import uuid4

from PIL import Image, ImageOps
from django import forms
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage

from .models import Content, Dish, SiteCopy
from .validation import CUISINES, EXTRA_TYPES, MEALS, PLATFORMS, RESTRICTIONS, TASTES, TYPES, validate_content


class PrettyJSON(forms.Textarea):
    def format_value(self, value):
        if isinstance(value, (dict, list)):
            return json.dumps(value, ensure_ascii=False, indent=2)
        if isinstance(value, str):
            try:
                return json.dumps(json.loads(value), ensure_ascii=False, indent=2)
            except ValueError:
                pass
        return super().format_value(value)


def choices(values):
    return [(value, value) for value in values]


class DishForm(forms.ModelForm):
    food_type = forms.ChoiceField(label='主分类', choices=choices(TYPES))
    subtypes = forms.MultipleChoiceField(label='细分类', choices=choices(EXTRA_TYPES),
                                        widget=forms.CheckboxSelectMultiple, required=False)
    cuisine = forms.ChoiceField(label='菜系', choices=choices(CUISINES))
    tastes = forms.MultipleChoiceField(label='口味', choices=choices(TASTES), widget=forms.CheckboxSelectMultiple)
    meals = forms.MultipleChoiceField(label='适合时段', choices=choices(MEALS), widget=forms.CheckboxSelectMultiple)
    restrictions = forms.MultipleChoiceField(label='涉及忌口', choices=choices(RESTRICTIONS),
                                             widget=forms.CheckboxSelectMultiple, required=False)
    parts = forms.CharField(label='主要配料', help_text='用顿号分隔，例如番茄、鸡蛋。')
    description = forms.CharField(label='简介', widget=forms.Textarea(attrs={'rows': 2}), max_length=360)
    cover = forms.ImageField(label='上传配图', required=False, help_text='支持 JPEG、PNG 和 WebP，最大 6 MB。')
    cover_credit = forms.CharField(label='图片署名', required=False, max_length=160)
    nearby_shops = forms.JSONField(label='附近商家示例', required=False, widget=PrettyJSON(attrs={'rows': 4}),
                                   help_text='列表中每项填写 name 和 distance。留空时小程序显示暂无数据。')
    recipe_enabled = forms.BooleanField(label='录入完整菜谱', required=False)
    servings = forms.IntegerField(label='基准人份', min_value=1, max_value=8, required=False)
    time_value = forms.CharField(label='预计用时', required=False, max_length=60)
    energy_note = forms.CharField(label='热量估算口径', required=False, max_length=240)
    caution = forms.CharField(label='注意事项', required=False, widget=forms.Textarea(attrs={'rows': 2}))
    tip = forms.CharField(label='小技巧', required=False, widget=forms.Textarea(attrs={'rows': 2}))
    ingredients = forms.JSONField(
        label='食材和调料', required=False, widget=PrettyJSON(attrs={'rows': 12}),
        help_text='每项填写 id、name、amount、unit、group 和 kcalPer100g。group 选 food 或 seasoning。',
    )
    tools = forms.JSONField(label='厨具', required=False, widget=PrettyJSON(attrs={'rows': 6}),
                            help_text='每项填写 id、name、amount、unit、group 和 scale。常用厨具用 tools、fixed。')
    steps = forms.JSONField(label='做法步骤', required=False, widget=PrettyJSON(attrs={'rows': 9}),
                            help_text='每项填写 title 和 instructions。通过 {食材ID} 引用实际用量。')
    platform_shops = forms.JSONField(label='外卖平台示例', required=False, widget=PrettyJSON(attrs={'rows': 5}),
                                     help_text='meituan、taobao、douyin 各填一个列表。每项填写 name、price 和 minutes。')

    class Meta:
        model = Dish
        fields = ['title', 'position']

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._cover_name = None
        draft = self.instance.draft or {}
        food, recipe = draft.get('food', {}), draft.get('recipe') or {}
        self.initial.update(
            food_type=food.get('type', TYPES[0]), subtypes=food.get('subtypes', []), cuisine=food.get('cuisine', CUISINES[0]),
            tastes=food.get('tastes', []), meals=food.get('meals', ['午餐', '晚餐']),
            restrictions=food.get('restricted', []), parts='、'.join(food.get('parts', [])),
            description=food.get('description', ''), cover_credit=recipe.get('photoCredit', ''),
            nearby_shops=food.get('nearbyShops', []),
            recipe_enabled=bool(recipe), servings=recipe.get('servings', 2), time_value=recipe.get('time', ''),
            energy_note=recipe.get('energyNote', ''), caution=recipe.get('caution', ''), tip=recipe.get('tip', ''),
            ingredients=recipe.get('ingredients', []), tools=recipe.get('tools', []), steps=recipe.get('steps', []),
            platform_shops=recipe.get('shops', {platform: [] for platform in PLATFORMS}),
        )

    def clean_cover(self):
        cover = self.cleaned_data.get('cover')
        if cover:
            if cover.size > 6 * 1024 * 1024 or cover.image.width * cover.image.height > 16_000_000:
                raise ValidationError('请上传不超过 6 MB、1600 万像素的图片。')
            if cover.image.format not in ('JPEG', 'PNG', 'WEBP'):
                raise ValidationError('请选择 JPEG、PNG 或 WebP 图片。')
        return cover

    def clean(self):
        data = super().clean()
        if self.errors:
            return data
        key = self.instance.pk or data['title']
        if not self.instance.pk and Content.objects.filter(pk=key).exists():
            self.add_error('title', '此菜名已存在，请在菜品库中编辑。')
            return data
        old = self.instance.draft or {}
        food = old.get('food', {}).copy()
        image = food.get('image', '')
        if data.get('cover'):
            self._cover_name = uuid4().hex + '.jpg'
            image = '/media/dish/' + self._cover_name
        food.update(
            id=key, name=data['title'], group=TYPES.index(data['food_type']), type=data['food_type'],
            subtypes=[value for value in data['subtypes'] if value != data['food_type']],
            cuisine=data['cuisine'], tastes=data['tastes'], meals=data['meals'],
            parts=[part.strip() for part in data['parts'].split('、') if part.strip()],
            restricted=data['restrictions'], description=data['description'], image=image,
        )
        if 'nearby_shops' in self.data:
            food['nearbyShops'] = [] if data['nearby_shops'] is None else data['nearby_shops']
        recipe = None
        if data['recipe_enabled']:
            recipe = dict(old.get('recipe') or {})
            recipe.update(
                id=key, description=food['description'], image=image, restricted=food['restricted'], tones=food['tastes'],
                servings=data['servings'], time=data['time_value'], energyNote=data['energy_note'],
                caution=data['caution'], tip=data['tip'], ingredients=data['ingredients'],
                tools=data['tools'], steps=data['steps'], photoCredit=data['cover_credit'] or '项目配图',
            )
            for name in ('photoSource', 'photoLicense', 'recipeSource', 'nutritionSource'):
                recipe.setdefault(name, '')
            if data.get('cover'):
                recipe.update(photoSource='', photoLicense='')
            recipe.setdefault('preparationSources', [])
            recipe.setdefault('shops', {platform: [] for platform in PLATFORMS})
            if 'platform_shops' in self.data:
                submitted = data['platform_shops']
                recipe['shops'] = {platform: [] for platform in PLATFORMS} if submitted is None else submitted
        self.cleaned_draft = {'food': food, 'recipe': recipe}
        validate_content(Content.Kind.DISH, key, self.cleaned_draft)
        return data

    def save(self, commit=True):
        instance = super().save(commit=False)
        instance.kind = Content.Kind.DISH
        instance.key = instance.pk or self.cleaned_data['title']
        cover = self.cleaned_data.get('cover')
        if cover:
            cover.seek(0)
            with Image.open(cover) as image:
                image = ImageOps.exif_transpose(image).convert('RGB')
                image.thumbnail((1600, 1600), Image.Resampling.LANCZOS)
                buffer = io.BytesIO()
                image.save(buffer, format='JPEG', quality=85, optimize=True)
            stored = default_storage.save(self._cover_name, ContentFile(buffer.getvalue()))
            path = '/media/dish/' + stored
            self.cleaned_draft['food']['image'] = path
            if self.cleaned_draft['recipe']:
                self.cleaned_draft['recipe']['image'] = path
        instance.draft = self.cleaned_draft
        if commit:
            instance.save()
        return instance


class CopyForm(forms.ModelForm):
    class Meta:
        model = SiteCopy
        fields = ['draft']
        widgets = {'draft': PrettyJSON(attrs={'rows': 24})}
        help_texts = {'draft': 'text 是页面文案，tastes 是口味名称，types 是食物类型名称。'}

    def clean_draft(self):
        payload = self.cleaned_data['draft']
        validate_content(Content.Kind.COPY, 'ui', payload)
        return payload
