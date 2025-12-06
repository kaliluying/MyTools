"""
自定义Admin首页视图
"""
from django.contrib.admin.views.decorators import staff_member_required
from django.shortcuts import render
from django.utils import timezone
from datetime import timedelta
from apps.software.models import SoftwareItem, Category
from django.contrib.auth.models import User


@staff_member_required
def admin_home(request):
    """自定义Admin首页"""
    # 统计数据
    total_software = SoftwareItem.objects.count()
    active_software = SoftwareItem.objects.filter(is_active=True).count()
    total_categories = Category.objects.count()
    total_users = User.objects.count()
    
    # 最近7天创建的软件
    seven_days_ago = timezone.now() - timedelta(days=7)
    recent_software = SoftwareItem.objects.filter(created_at__gte=seven_days_ago).count()
    
    # 最近添加的软件列表
    latest_software = SoftwareItem.objects.order_by('-created_at')[:5]
    
    # 按分类统计
    category_stats = []
    for category in Category.objects.all():
        count = category.software_items.filter(is_active=True).count()
        if count > 0:
            category_stats.append({
                'name': category.name,
                'icon': category.icon,
                'count': count
            })
    
    # 按状态统计
    inactive_software = total_software - active_software
    
    context = {
        'total_software': total_software,
        'active_software': active_software,
        'inactive_software': inactive_software,
        'total_categories': total_categories,
        'total_users': total_users,
        'recent_software': recent_software,
        'latest_software': latest_software,
        'category_stats': category_stats[:6],  # 只显示前6个分类
    }
    
    return render(request, 'admin/home.html', context)

