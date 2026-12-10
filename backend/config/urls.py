from django.contrib import admin
from django.urls import path

from catalog import views

urlpatterns = [
    path('', views.home, name='home'),
    path('admin/', admin.site.urls),
    path('healthz/', views.health, name='health'),
    path('api/v1/catalog/', views.catalog, name='catalog'),
    path('api/v1/catalog/page/', views.catalog_page, name='catalog-page'),
    path('media/dish/<str:filename>', views.dish_photo, name='dish-photo'),
]
