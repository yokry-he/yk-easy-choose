from os import environ
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from django.core.management.utils import get_random_secret_key

BASE_DIR = Path(__file__).resolve().parent.parent
DEPLOYED = environ.get('YK_DEPLOYED') == '1'
HTTPS = environ.get('YK_HTTPS') == '1'
FORCE_SCRIPT_NAME = environ.get('YK_PATH_PREFIX') or None


def secret(name):
    filename = environ.get(name + '_FILE')
    return Path(filename).read_text().strip() if filename else environ.get(name, '')


WECHAT_APP_ID = environ.get('YK_WECHAT_APP_ID', '')
WECHAT_APP_SECRET = secret('YK_WECHAT_APP_SECRET')

SECRET_KEY = secret('YK_SECRET_KEY')
if DEPLOYED and not SECRET_KEY:
    raise ImproperlyConfigured('请为部署环境配置 YK_SECRET_KEY_FILE')
SECRET_KEY = SECRET_KEY or get_random_secret_key()
DEBUG = not DEPLOYED and environ.get('YK_DEBUG') == '1'
ALLOWED_HOSTS = [host.strip() for host in environ.get('YK_ALLOWED_HOSTS', 'localhost,127.0.0.1,testserver').split(',') if host.strip()]
CSRF_TRUSTED_ORIGINS = [origin.strip() for origin in environ.get('YK_TRUSTED_ORIGINS', '').split(',') if origin.strip()]
ROOT_URLCONF = 'config.urls'
WSGI_APPLICATION = 'config.wsgi.application'
INSTALLED_APPS = [
    'django.contrib.admin', 'django.contrib.auth', 'django.contrib.contenttypes',
    'django.contrib.sessions', 'django.contrib.messages', 'django.contrib.staticfiles', 'catalog',
]
MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]
TEMPLATES = [{
    'BACKEND': 'django.template.backends.django.DjangoTemplates',
    'APP_DIRS': True,
    'OPTIONS': {'context_processors': [
        'django.template.context_processors.request',
        'django.contrib.auth.context_processors.auth',
        'django.contrib.messages.context_processors.messages',
    ]},
}]

def database_config(prefix, engine):
    if engine == 'sqlite' and not DEPLOYED and prefix == 'YK_DB':
        return {'ENGINE': 'django.db.backends.sqlite3', 'NAME': environ.get('YK_SQLITE_PATH', BASE_DIR / 'local.sqlite3')}
    drivers = {
        'mysql': ('mysql', 'mysql', '3306',
                  {'charset': 'utf8mb4', 'init_command': "SET sql_mode='STRICT_TRANS_TABLES'", 'connect_timeout': 5}),
        'postgresql': ('postgresql', 'postgres', '5432', {'connect_timeout': 5}),
    }
    if engine not in drivers:
        raise ImproperlyConfigured('数据库配置无效')
    driver, host, port, options = drivers[engine]
    return {
        'ENGINE': 'django.db.backends.' + driver,
        'NAME': environ.get(prefix + '_NAME', 'easy_choose'),
        'HOST': environ.get(prefix + '_HOST', host),
        'PORT': environ.get(prefix + '_PORT', port),
        'USER': environ.get(prefix + '_USER', 'easy_choose'),
        'PASSWORD': secret(prefix + '_PASSWORD'),
        'OPTIONS': options,
        'CONN_HEALTH_CHECKS': True,
    }


DATABASES = {'default': database_config('YK_DB', environ.get('YK_DB_ENGINE', 'sqlite'))}
if standby_engine := environ.get('YK_STANDBY_ENGINE'):
    DATABASES['standby'] = database_config('YK_STANDBY', standby_engine)
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
LANGUAGE_CODE = 'zh-hans'
TIME_ZONE = 'Asia/Shanghai'
USE_TZ = True
STATIC_URL = f'{FORCE_SCRIPT_NAME or ""}/static/'
STATIC_ROOT = Path(environ.get('YK_STATIC_ROOT', BASE_DIR / 'static-built'))
ASSET_ROOT = Path(environ.get('YK_ASSET_ROOT', BASE_DIR.parent / 'miniprogram' / 'assets'))
STATICFILES_DIRS = [('assets', ASSET_ROOT)]
# 本地开发从目录素材加载，镜像构建时已把它们合入 /app/assets。
CATALOG_ASSET_ROOT = BASE_DIR.parent / 'data' / 'catalog' / 'assets'
if CATALOG_ASSET_ROOT.is_dir():
    STATICFILES_DIRS.append(('assets', CATALOG_ASSET_ROOT))
APP_MEDIA_ASSET_ROOT = BASE_DIR.parent / 'data' / 'app-media' / 'assets'
if APP_MEDIA_ASSET_ROOT.is_dir():
    STATICFILES_DIRS.append(('assets', APP_MEDIA_ASSET_ROOT))
MEDIA_ROOT = Path(environ.get('YK_MEDIA_ROOT', BASE_DIR / 'uploads'))
DATA_UPLOAD_MAX_MEMORY_SIZE = 2 * 1024 * 1024
FILE_UPLOAD_PERMISSIONS = 0o640
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', 'OPTIONS': {'min_length': 12}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]
SESSION_COOKIE_SECURE = HTTPS
CSRF_COOKIE_SECURE = HTTPS
if FORCE_SCRIPT_NAME:
    # 同一个域名挂载两套后台时，各自使用独立登录和 CSRF Cookie。
    SESSION_COOKIE_NAME = 'yk_prod_sessionid'
    CSRF_COOKIE_NAME = 'yk_prod_csrftoken'
    SESSION_COOKIE_PATH = CSRF_COOKIE_PATH = f'{FORCE_SCRIPT_NAME}/'
if HTTPS:
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_SSL_REDIRECT = True
    SECURE_REDIRECT_EXEMPT = [r'^healthz/$']
    SECURE_HSTS_SECONDS = 86400
