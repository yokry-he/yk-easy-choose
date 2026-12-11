from django.contrib import admin
from django.urls import path

from catalog import views

from . import wechat_account

urlpatterns = [
    path('', views.home, name='home'),
    path('admin/', admin.site.urls),
    path('healthz/', views.health, name='health'),
    path('api/v1/auth/wechat/', wechat_account.login, name='wechat-login'),
    path('api/v1/auth/session/', wechat_account.status, name='wechat-session'),
    path('api/v1/auth/profile/', wechat_account.update_profile, name='wechat-profile'),
    path('api/v1/auth/logout/', wechat_account.logout, name='wechat-logout'),
    path('api/v1/catalog/', views.catalog, name='catalog'),
    path('api/v1/catalog/page/', views.catalog_page, name='catalog-page'),
    path('media/dish/<str:filename>', views.dish_photo, name='dish-photo'),
]
