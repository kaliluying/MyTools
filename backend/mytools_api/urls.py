"""
URL configuration for mytools_api project.
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from .admin_views import admin_home

urlpatterns = [
    path('admin/home/', admin_home, name='admin_home'),
    path('admin/', admin.site.urls),
    path('api/', include('apps.software.urls')),
]

# Serve media files in development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

