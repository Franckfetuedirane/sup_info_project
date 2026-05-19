"""
Django REST Framework serializers for the memes application.
"""
import json

from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Meme, TextBox, MemeShare, UserProfile


class UserSerializer(serializers.ModelSerializer):
    """Serializer for User model."""
    
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name']
        read_only_fields = ['id']


class TextBoxSerializer(serializers.ModelSerializer):
    """Serializer for TextBox model."""
    
    class Meta:
        model = TextBox
        fields = [
            'id',
            'text',
            'position_x',
            'position_y',
            'font_size',
            'font_color',
            'font_family',
            'text_stroke',
            'text_alignment',
            'created_at'
        ]
        read_only_fields = ['id', 'created_at']


class MemeShareSerializer(serializers.ModelSerializer):
    """Serializer for MemeShare model."""
    
    class Meta:
        model = MemeShare
        fields = ['id', 'platform', 'shared_at']
        read_only_fields = ['id', 'shared_at']


class MemeListSerializer(serializers.ModelSerializer):
    """Serializer for listing memes."""
    user = UserSerializer(read_only=True)
    text_boxes_count = serializers.SerializerMethodField()
    image_url = serializers.SerializerMethodField()
    base_image_url = serializers.SerializerMethodField()
    layers = serializers.SerializerMethodField()
    
    class Meta:
        model = Meme
        fields = [
            'id',
            'user',
            'original_image',
            'final_image',
            'image_url',
            'base_image_url',
            'layers',
            'title',
            'description',
            'created_at',
            'views',
            'downloads',
            'text_boxes_count'
        ]
        read_only_fields = ['id', 'created_at', 'views', 'downloads']
    
    def get_text_boxes_count(self, obj):
        """Get count of text boxes."""
        return obj.text_boxes.count()

    def get_image_url(self, obj):
        image = obj.final_image or obj.original_image
        return self._absolute_url(image.url) if image else ''

    def get_base_image_url(self, obj):
        return self._absolute_url(obj.original_image.url) if obj.original_image else ''

    def get_layers(self, obj):
        try:
            data = json.loads(obj.description or '{}')
        except json.JSONDecodeError:
            return []
        return data.get('layers', []) if isinstance(data, dict) else []

    def _absolute_url(self, url):
        request = self.context.get('request')
        return request.build_absolute_uri(url) if request else url


class MemeDetailSerializer(serializers.ModelSerializer):
    """Detailed serializer for memes including text boxes."""
    user = UserSerializer(read_only=True)
    text_boxes = TextBoxSerializer(many=True, read_only=True)
    shares = MemeShareSerializer(many=True, read_only=True)
    image_url = serializers.SerializerMethodField()
    base_image_url = serializers.SerializerMethodField()
    layers = serializers.SerializerMethodField()
    
    class Meta:
        model = Meme
        fields = [
            'id',
            'user',
            'original_image',
            'final_image',
            'image_url',
            'base_image_url',
            'layers',
            'title',
            'description',
            'created_at',
            'updated_at',
            'views',
            'downloads',
            'text_boxes',
            'shares'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'views', 'downloads']

    def get_image_url(self, obj):
        image = obj.final_image or obj.original_image
        return self._absolute_url(image.url) if image else ''

    def get_base_image_url(self, obj):
        return self._absolute_url(obj.original_image.url) if obj.original_image else ''

    def get_layers(self, obj):
        try:
            data = json.loads(obj.description or '{}')
        except json.JSONDecodeError:
            return []
        return data.get('layers', []) if isinstance(data, dict) else []

    def _absolute_url(self, url):
        request = self.context.get('request')
        return request.build_absolute_uri(url) if request else url


class MemeCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating memes."""
    
    class Meta:
        model = Meme
        fields = ['original_image', 'final_image', 'title', 'description']
    
    def create(self, validated_data):
        """Create a meme with the current user."""
        request = self.context.get('request')
        if request and getattr(request, 'user', None) and request.user.is_authenticated:
            validated_data['user'] = request.user
        return super().create(validated_data)


class UserProfileSerializer(serializers.ModelSerializer):
    """Serializer for UserProfile model."""
    user = UserSerializer(read_only=True)
    
    class Meta:
        model = UserProfile
        fields = [
            'id',
            'user',
            'avatar',
            'bio',
            'memes_created',
            'total_views',
            'total_downloads',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['id', 'memes_created', 'total_views', 'total_downloads', 'created_at', 'updated_at']
