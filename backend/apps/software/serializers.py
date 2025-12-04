from rest_framework import serializers
from .models import Category, SoftwareItem


class CategorySerializer(serializers.ModelSerializer):
    """分类序列化器"""
    class Meta:
        model = Category
        fields = ['id', 'name', 'icon']


class SoftwareItemSerializer(serializers.ModelSerializer):
    """软件项目序列化器"""
    category = serializers.SerializerMethodField()
    fullDescription = serializers.CharField(source='full_description', read_only=True)

    class Meta:
        model = SoftwareItem
        fields = ['id', 'name', 'icon', 'description', 'fullDescription', 'category', 'links']
        read_only_fields = ['id']

    def get_category(self, obj):
        """获取分类ID列表"""
        return [cat.id for cat in obj.categories.all()]

    def to_internal_value(self, data):
        """处理输入数据，将fullDescription转换为full_description"""
        if 'fullDescription' in data:
            data['full_description'] = data.pop('fullDescription')
        return super().to_internal_value(data)

    def validate_links(self, value):
        """验证链接数据格式"""
        if not isinstance(value, list):
            raise serializers.ValidationError("链接必须是列表格式")
        for link in value:
            if not isinstance(link, dict):
                raise serializers.ValidationError("每个链接必须是字典格式")
            if 'label' not in link or 'url' not in link:
                raise serializers.ValidationError("链接必须包含 'label' 和 'url' 字段")
        return value

    def create(self, validated_data):
        """创建软件项目"""
        categories_data = self.initial_data.get('category', [])
        
        software = SoftwareItem.objects.create(**validated_data)
        
        # 添加分类
        for cat_id in categories_data:
            try:
                category = Category.objects.get(id=cat_id)
                software.categories.add(category)
            except Category.DoesNotExist:
                pass
        
        return software

    def update(self, instance, validated_data):
        """更新软件项目"""
        categories_data = self.initial_data.get('category', None)
        
        # 更新基本字段
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        
        # 更新分类
        if categories_data is not None:
            instance.categories.clear()
            for cat_id in categories_data:
                try:
                    category = Category.objects.get(id=cat_id)
                    instance.categories.add(category)
                except Category.DoesNotExist:
                    pass
        
        return instance

