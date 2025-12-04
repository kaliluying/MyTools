from django.contrib import admin
from django import forms
from .models import Category, SoftwareItem
import json


class SoftwareItemAdminForm(forms.ModelForm):
    """软件项目表单，美化链接字段显示"""
    class Meta:
        model = SoftwareItem
        fields = '__all__'
        widgets = {
            'links': forms.Textarea(attrs={'rows': 10, 'cols': 80}),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance and self.instance.pk and self.instance.links:
            # 将 JSON 格式化为可读的字符串
            self.initial['links'] = json.dumps(self.instance.links, ensure_ascii=False, indent=2)

    def clean_links(self):
        """验证并解析链接 JSON 数据"""
        links = self.cleaned_data.get('links')
        if isinstance(links, str):
            try:
                links = json.loads(links)
            except json.JSONDecodeError:
                raise forms.ValidationError("链接格式不正确，请输入有效的 JSON 格式")
        if not isinstance(links, list):
            raise forms.ValidationError("链接必须是列表格式")
        for link in links:
            if not isinstance(link, dict) or 'label' not in link or 'url' not in link:
                raise forms.ValidationError("每个链接必须包含 'label' 和 'url' 字段")
        return links


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    """分类管理"""
    list_display = ('id', 'name', 'icon')
    search_fields = ('name',)
    list_filter = ('id',)


@admin.register(SoftwareItem)
class SoftwareItemAdmin(admin.ModelAdmin):
    """软件项目管理"""
    form = SoftwareItemAdminForm
    list_display = ('id', 'name', 'description', 'is_active', 'created_at')
    list_filter = ('is_active', 'created_at', 'categories')
    search_fields = ('name', 'description', 'full_description')
    filter_horizontal = ('categories',)
    fieldsets = (
        ('基本信息', {
            'fields': ('id', 'name', 'icon', 'description', 'full_description', 'is_active')
        }),
        ('分类', {
            'fields': ('categories',)
        }),
        ('下载链接', {
            'fields': ('links',),
            'description': '链接格式：JSON 数组，例如：[{"label": "官方网站", "url": "https://example.com"}]'
        }),
    )
    readonly_fields = ('created_at', 'updated_at')

