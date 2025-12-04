from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CategoryViewSet, SoftwareItemViewSet

router = DefaultRouter()
router.register(r'categories', CategoryViewSet, basename='category')
router.register(r'software', SoftwareItemViewSet, basename='software')

urlpatterns = [
    path('', include(router.urls)),
]

