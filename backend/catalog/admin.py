from django.contrib import admin, messages
from django.contrib.admin.utils import quote, unquote
from django.core.exceptions import PermissionDenied, ValidationError
from django.http import Http404, HttpResponseNotAllowed
from django.shortcuts import redirect
from django.template.response import TemplateResponse
from django.urls import path, reverse

from .forms import CopyForm, DishForm
from .models import Content, Dish, Revision, SiteCopy
from .publishing import publish, restore, withdraw
from .recipe_preview import prepare_preview
from .views import catalog_image_url


admin.site.site_header = '点饼点酱管理后台'
admin.site.site_title = '点饼点酱'
admin.site.index_title = '菜谱与文案'


class ContentAdmin(admin.ModelAdmin):
    change_form_template = 'admin/catalog/change_form.html'
    actions = None
    list_display = ['title', 'publish_state', 'updated_at']
    search_fields = ['title']
    kind = None

    def get_queryset(self, request):
        return super().get_queryset(request).filter(kind=self.kind).select_related('published_revision')

    @admin.display(description='公开状态')
    def publish_state(self, obj):
        if obj.published_revision:
            payload = obj.published_revision.payload.copy()
            position = payload.pop('position', obj.position) if obj.kind == Content.Kind.DISH else obj.position
            return '已发布，有新草稿' if obj.draft != payload or obj.position != position else '已发布'
        return '草稿或已下架'

    def has_delete_permission(self, request, obj=None):
        return False

    def get_urls(self):
        prefix = f'{self.model._meta.app_label}_{self.model._meta.model_name}'
        return [
            path('<path:object_id>/preview/', self.admin_site.admin_view(self.preview), name=prefix + '_preview'),
            path('<path:object_id>/release/', self.admin_site.admin_view(self.release), name=prefix + '_release'),
        ] + super().get_urls()

    def _object(self, request, object_id):
        obj = self.get_object(request, unquote(object_id))
        if obj is None:
            raise Http404
        return obj

    def _name(self, action):
        return f'admin:{self.model._meta.app_label}_{self.model._meta.model_name}_{action}'

    def preview(self, request, object_id):
        obj = self._object(request, object_id)
        if not self.has_view_permission(request, obj):
            raise PermissionDenied
        can_change = self.has_change_permission(request, obj)
        food = obj.draft.get('food')
        draft_recipe = obj.draft.get('recipe')
        context = {
            **self.admin_site.each_context(request),
            'title': '预览与发布',
            'entry': obj,
            'food': food,
            'cover_url': catalog_image_url(request, food['image']) if food and food.get('image') else '',
            'recipe': prepare_preview(draft_recipe, request.GET.get('servings')) if draft_recipe else None,
            'serving_options': range(1, 9),
            'history': obj.revisions.all()[:20],
            'can_change': can_change,
            'release_url': reverse(self._name('release'), args=[quote(obj.pk)]),
            'edit_url': reverse(self._name('change'), args=[quote(obj.pk)]),
        }
        return TemplateResponse(request, 'admin/catalog/preview.html', context)

    def release(self, request, object_id):
        if request.method != 'POST':
            return HttpResponseNotAllowed(['POST'])
        obj = self._object(request, object_id)
        if not self.has_change_permission(request, obj):
            raise PermissionDenied
        actor = request.user.get_username()
        action = request.POST.get('action')
        try:
            if action == 'publish':
                publish(obj.pk, actor)
                messages.success(request, '草稿已发布。')
            elif action == 'withdraw':
                withdraw(obj.pk, actor)
                messages.success(request, '内容已下架。')
            elif action == 'restore':
                revision = request.POST.get('revision', '')
                if not revision.isascii() or not revision.isdigit() or len(revision) > 18:
                    raise ValidationError('版本标识无效。')
                restore(obj.pk, int(revision), actor)
                messages.success(request, '已恢复所选版本。')
            else:
                raise ValidationError('请选择有效操作。')
        except ValidationError as error:
            messages.error(request, ' '.join(error.messages))
        return redirect(self._name('preview'), object_id=quote(obj.pk))


@admin.register(Dish)
class DishAdmin(ContentAdmin):
    kind = Content.Kind.DISH
    form = DishForm
    list_filter = ['updated_at']
    fieldsets = [
        ('菜品信息', {'fields': ['title', 'position', 'food_type', 'subtypes', 'cuisine', 'tastes', 'meals',
                                'restrictions', 'parts', 'description', 'cover', 'cover_credit', 'nearby_shops']}),
        ('完整菜谱', {'fields': ['recipe_enabled', 'servings', 'time_value', 'energy_note',
                               'caution', 'tip', 'ingredients', 'tools', 'steps', 'platform_shops']}),
    ]


@admin.register(SiteCopy)
class SiteCopyAdmin(ContentAdmin):
    kind = Content.Kind.COPY
    form = CopyForm

    def has_add_permission(self, request):
        return False
