from django.db.models import Q
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import Category, SoftwareItem
from .serializers import CategorySerializer, SoftwareItemSerializer


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    """分类视图集（只读）"""
    queryset = Category.objects.all()
    serializer_class = CategorySerializer


class SoftwareItemViewSet(viewsets.ModelViewSet):
    """软件项目视图集"""
    queryset = SoftwareItem.objects.filter(is_active=True).prefetch_related('categories')
    serializer_class = SoftwareItemSerializer
    lookup_field = 'id'

    def get_queryset(self):
        """过滤查询集"""
        queryset = super().get_queryset()

        # 按分类过滤（验证category参数）
        category = self.request.query_params.get('category', None)
        if category and category != 'all':
            # 验证category是否为有效ID（正整数）
            if category.isdigit() and int(category) > 0:
                queryset = queryset.filter(categories__id=int(category))
            else:
                # 无效的category参数，返回空结果
                return queryset.none()

        # 搜索（验证search参数）
        search = self.request.query_params.get('search', None)
        if search:
            # 限制搜索字符串长度，防止过长的搜索导致性能问题
            search = search.strip()[:200]
            if search:
                queryset = queryset.filter(
                    Q(name__icontains=search) |
                    Q(description__icontains=search) |
                    Q(full_description__icontains=search)
                )

        return queryset.distinct()

    @action(detail=False, methods=['get'])
    def categories(self, request):
        """获取所有分类"""
        categories = Category.objects.all()
        serializer = CategorySerializer(categories, many=True)
        return Response(serializer.data)

