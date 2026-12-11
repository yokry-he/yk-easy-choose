import json
from base64 import b64encode
from hashlib import sha256
from io import BytesIO
import re
from unicodedata import category
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from PIL import Image, ImageOps
from django.conf import settings
from django.contrib.sessions.backends.db import SessionStore
from django.core.exceptions import RequestDataTooBig
from django.http import HttpResponse, JsonResponse
from django.http.multipartparser import MultiPartParserError
from django.views.decorators.cache import cache_control
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from catalog.models import WechatProfile


LOGIN_ENDPOINT = 'https://api.weixin.qq.com/sns/jscode2session'
CODE_PATTERN = re.compile(r'[A-Za-z0-9_-]{1,128}')
TOKEN_PATTERN = re.compile(r'[a-z0-9]{32}')
SESSION_LIFETIME = 7 * 24 * 60 * 60
MAX_AVATAR_BYTES = 1024 * 1024
AVATAR_SIZE = (192, 192)


def error(status, code):
    return JsonResponse({'error': code}, status=status)


def profile_key(appid, openid):
    return sha256((appid + '\0' + openid).encode()).hexdigest()


def profile_data(profile):
    avatar = profile.avatar if profile else None
    return {
        'nickname': profile.nickname if profile else '',
        'avatar': 'data:image/jpeg;base64,' + b64encode(avatar).decode('ascii') if avatar else '',
    }


def normalize_avatar(upload):
    if upload.size > MAX_AVATAR_BYTES:
        raise ValueError('头像文件过大')
    with Image.open(upload) as source:
        if source.format not in ('JPEG', 'PNG', 'WEBP') or max(source.size) > 4096:
            raise ValueError('头像格式或尺寸不受支持')
        image = ImageOps.fit(ImageOps.exif_transpose(source).convert('RGB'), AVATAR_SIZE, Image.Resampling.LANCZOS)
        output = BytesIO()
        image.save(output, 'JPEG', quality=82, optimize=True)
        return output.getvalue()


def exchange_login_code(code):
    query = urlencode({
        'appid': settings.WECHAT_APP_ID,
        'secret': settings.WECHAT_APP_SECRET,
        'js_code': code,
        'grant_type': 'authorization_code',
    })
    req = Request(f'{LOGIN_ENDPOINT}?{query}', headers={'Accept': 'application/json'})
    with urlopen(req, timeout=5) as response:
        result = json.loads(response.read(16 * 1024))
    if not isinstance(result, dict):
        raise ValueError('微信登录响应格式无效')
    return result


def mini_program_session(request):
    scheme, _, token = request.headers.get('Authorization', '').partition(' ')
    if scheme.lower() != 'bearer' or not TOKEN_PATTERN.fullmatch(token):
        return None
    session = SessionStore(session_key=token)
    if session.get('wechat_app_id') == settings.WECHAT_APP_ID and session.get('wechat_openid'):
        return session
    return None


# 小程序接口使用独立的 Bearer 会话，避免依赖管理后台的 Cookie 和 CSRF 凭证。
@csrf_exempt
@cache_control(no_store=True)
@require_POST
def login(request):
    if request.content_type != 'application/json':
        return error(415, 'invalid_content_type')
    try:
        raw = request.body
        if len(raw) > 1024:
            return error(400, 'invalid_code')
        payload = json.loads(raw)
    except (RequestDataTooBig, ValueError):
        return error(400, 'invalid_code')
    code = payload.get('code') if isinstance(payload, dict) and set(payload) == {'code'} else None
    if not isinstance(code, str) or not CODE_PATTERN.fullmatch(code):
        return error(400, 'invalid_code')
    if not settings.WECHAT_APP_ID or not settings.WECHAT_APP_SECRET:
        return error(503, 'wechat_login_unavailable')

    try:
        result = exchange_login_code(code)
    except (OSError, ValueError):
        return error(502, 'wechat_login_failed')
    result_code = result.get('errcode', 0)
    if result_code in (40029, 40163):
        return error(401, 'invalid_code')
    if result_code == 45011:
        return error(429, 'wechat_login_rate_limited')
    openid = result.get('openid')
    if result_code != 0 or not isinstance(openid, str) or not CODE_PATTERN.fullmatch(openid):
        return error(502, 'wechat_login_failed')

    # 只保存会话识别必需的 OpenID。微信 session_key、登录 code 和密钥都不下发。
    session = SessionStore()
    session.update({'wechat_app_id': settings.WECHAT_APP_ID, 'wechat_openid': openid})
    session.set_expiry(SESSION_LIFETIME)
    profile, created = WechatProfile.objects.get_or_create(
        subject_key=profile_key(settings.WECHAT_APP_ID, openid)
    )
    session.create()
    return JsonResponse({'token': session.session_key, 'profile': profile_data(profile), 'newUser': created})


@cache_control(no_store=True)
@require_GET
def status(request):
    session = mini_program_session(request)
    if session is None:
        return error(401, 'invalid_session')
    profile = WechatProfile.objects.filter(
        pk=profile_key(session['wechat_app_id'], session['wechat_openid'])
    ).first()
    return JsonResponse({'authenticated': True, 'profile': profile_data(profile)})


@csrf_exempt
@cache_control(no_store=True)
@require_POST
def update_profile(request):
    session = mini_program_session(request)
    if session is None:
        return error(401, 'invalid_session')
    upload = None
    try:
        if request.content_type == 'application/json':
            raw = request.body
            payload = json.loads(raw) if len(raw) <= 1024 else None
            if not isinstance(payload, dict) or set(payload) != {'nickname'}:
                return error(400, 'invalid_profile')
            nickname = payload['nickname']
        elif request.content_type == 'multipart/form-data':
            if set(request.POST) != {'nickname'} or set(request.FILES) != {'avatar'} or len(request.FILES.getlist('avatar')) != 1:
                return error(400, 'invalid_profile')
            nickname = request.POST['nickname']
            upload = request.FILES['avatar']
        else:
            return error(415, 'invalid_content_type')
    except (RequestDataTooBig, MultiPartParserError, ValueError):
        return error(400, 'invalid_profile')
    nickname = nickname.strip() if isinstance(nickname, str) else ''
    if not 1 <= len(nickname) <= 32 or any(category(char) in ('Cc', 'Cs') for char in nickname):
        return error(400, 'invalid_nickname')

    values = {'nickname': nickname}
    if upload is not None:
        try:
            values['avatar'] = normalize_avatar(upload)
        except (OSError, Image.DecompressionBombError, ValueError):
            return error(400, 'invalid_avatar')
    # 只更新提交的字段，改昵称不会覆盖另一次请求保存的头像。
    profile, _ = WechatProfile.objects.update_or_create(
        subject_key=profile_key(session['wechat_app_id'], session['wechat_openid']), defaults=values
    )
    return JsonResponse({'profile': profile_data(profile)})


@csrf_exempt
@cache_control(no_store=True)
@require_POST
def logout(request):
    session = mini_program_session(request)
    if session is not None:
        session.delete()
    return HttpResponse(status=204)
