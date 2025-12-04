from django.db import models
from django.core.validators import URLValidator


class Category(models.Model):
    """软件分类模型"""
    id = models.CharField(max_length=50, primary_key=True, verbose_name='分类ID')
    name = models.CharField(max_length=100, verbose_name='分类名称')
    icon = models.CharField(max_length=10, verbose_name='分类图标')

    class Meta:
        verbose_name = '软件分类'
        verbose_name_plural = '软件分类'
        ordering = ['id']

    def __str__(self):
        return self.name


class SoftwareItem(models.Model):
    """软件项目模型"""
    id = models.CharField(max_length=100, primary_key=True, verbose_name='软件ID')
    name = models.CharField(max_length=200, verbose_name='软件名称')
    icon = models.CharField(max_length=500, verbose_name='图标路径', help_text='可以是emoji或图片URL')
    description = models.CharField(max_length=500, verbose_name='简短描述')
    full_description = models.TextField(verbose_name='完整描述')
    categories = models.ManyToManyField(Category, related_name='software_items', verbose_name='分类')
    links = models.JSONField(default=list, verbose_name='下载链接', help_text='链接列表，格式：[{"label": "标签", "url": "链接地址"}]')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='创建时间')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='更新时间')
    is_active = models.BooleanField(default=True, verbose_name='是否启用')

    class Meta:
        verbose_name = '软件项目'
        verbose_name_plural = '软件项目'
        ordering = ['name']

    def __str__(self):
        return self.name

