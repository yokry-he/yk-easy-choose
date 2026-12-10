import hashlib
import re
from copy import deepcopy
from pathlib import Path

from django.conf import settings
from django.db import DatabaseError, connection
from django.http import FileResponse, Http404, HttpResponseNotModified, JsonResponse
from django.shortcuts import redirect
from django.views.decorators.http import require_safe

from .models import Content, Revision


CATALOG_PAGE_SIZE = 36


def home(request):
    return redirect('admin:index')


@require_safe
def health(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
    except DatabaseError:
        return JsonResponse({'status': 'unavailable'}, status=503)
    return JsonResponse({'status': 'ok'})


def catalog_image_url(request, path):
    public = '/static' + path if path.startswith('/assets/') else path
    return request.build_absolute_uri(request.META.get('SCRIPT_NAME', '').rstrip('/') + public)


def catalog_version(request, revision_ids):
    origin = request.build_absolute_uri(request.META.get('SCRIPT_NAME', '').rstrip('/') + '/')
    return hashlib.sha256((origin + ':' + ','.join(map(str, revision_ids))).encode()).hexdigest()


@require_safe
def catalog(request):
    ui_config = {}
    foods, recipes, revision_ids = [], [], []
    published = Content.objects.filter(published_revision__isnull=False).select_related('published_revision').order_by()
    published = sorted(published, key=lambda item: (item.published_revision.payload.get('position', 1000), item.key))
    for item in published:
        revision = item.published_revision
        revision_ids.append(revision.pk)
        if item.kind == Content.Kind.COPY:
            ui_config = revision.payload
            continue
        food = deepcopy(revision.payload['food'])
        food['image'] = catalog_image_url(request, food['image'])
        foods.append(food)
        if revision.payload.get('recipe'):
            recipe = deepcopy(revision.payload['recipe'])
            recipe['image'] = food['image']
            recipes.append(recipe)
    version = catalog_version(request, revision_ids)
    tag = '"' + version + '"'
    if request.headers.get('If-None-Match') == tag:
        response = HttpResponseNotModified()
    else:
        response = JsonResponse({'schemaVersion': 1, 'version': version, 'foods': foods, 'recipes': recipes, 'uiConfig': ui_config},
                                json_dumps_params={'ensure_ascii': False})
    response['ETag'] = tag
    response['Cache-Control'] = 'public, max-age=20, must-revalidate'
    response['X-Catalog-Pagination'] = '1'
    return response


@require_safe
def catalog_page(request):
    positions = request.GET.get('positions')
    expected = request.GET.get('version')
    offset = request.GET.get('offset', '0')
    if positions is not None:
        if not expected or 'offset' in request.GET or not re.fullmatch(r'[0-9]{1,9}(?:,[0-9]{1,9}){0,35}', positions):
            return JsonResponse({'error': '无效的目录位置或缺少目录版本'}, status=400)
        indices = list(map(int, positions.split(',')))
        if indices != sorted(set(indices)):
            return JsonResponse({'error': '目录位置须递增且不可重复'}, status=400)
    else:
        if not re.fullmatch(r'[0-9]{1,9}', offset):
            return JsonResponse({'error': '无效的分页位置'}, status=400)
        offset = int(offset)

    # 与全量接口按同一发布顺序取快照。第一步只取索引，第二步按不可变发布记录读取本批菜品。
    published = Content.objects.filter(published_revision__isnull=False).order_by().values_list(
        'key', 'kind', 'published_revision_id', 'published_revision__payload__position')
    ordered = sorted(published, key=lambda item: (item[3] if item[3] is not None else 1000, item[0]))
    version = catalog_version(request, (item[2] for item in ordered))
    if expected and expected != version:
        return JsonResponse({'error': '目录版本已更新', 'version': version}, status=409)

    ids = [item[2] for item in ordered if item[1] == Content.Kind.DISH]
    total = len(ids)
    next_offset = None
    if positions is not None:
        if indices[-1] >= total:
            return JsonResponse({'error': '目录位置超出范围'}, status=400)
        batch_ids = [ids[index] for index in indices]
    else:
        batch_ids = ids[offset:offset + CATALOG_PAGE_SIZE]
        if offset + CATALOG_PAGE_SIZE < total:
            next_offset = offset + CATALOG_PAGE_SIZE

    payloads = dict(Revision.objects.filter(pk__in=batch_ids).values_list('pk', 'payload__food'))
    foods = [{**payloads[pk], 'image': catalog_image_url(request, payloads[pk]['image'])} for pk in batch_ids]
    response = JsonResponse({'schemaVersion': 1, 'version': version, 'foods': foods, 'total': total, 'nextOffset': next_offset},
                            json_dumps_params={'ensure_ascii': False})
    response['Cache-Control'] = 'public, max-age=20, must-revalidate'
    return response


@require_safe
def dish_photo(request, filename):
    if not re.fullmatch(r'[a-f0-9]{32}\.jpg', filename):
        raise Http404
    path = f'/media/dish/{filename}'
    public = Content.objects.filter(published_revision__payload__food__image=path).exists()
    if not public and not (request.user.is_authenticated and request.user.is_staff):
        raise Http404
    try:
        response = FileResponse((Path(settings.MEDIA_ROOT) / filename).open('rb'), content_type='image/jpeg')
    except FileNotFoundError as error:
        raise Http404 from error
    response['Cache-Control'] = 'public, max-age=300' if public else 'private, no-store'
    return response
