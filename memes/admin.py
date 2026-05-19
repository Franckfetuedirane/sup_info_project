"""
Django admin configuration for memes application.
"""
from django.contrib import admin
from .models import Meme, TextBox, MemeShare, UserProfile


@admin.register(Meme)
class MemeAdmin(admin.ModelAdmin):
    """Admin interface for Meme model."""
    list_display = ['title', 'user', 'created_at', 'views', 'downloads']
    list_filter = ['created_at', 'updated_at', 'views', 'downloads']
    search_fields = ['title', 'description', 'user__username']
    readonly_fields = ['created_at', 'updated_at', 'views', 'downloads', 'original_image', 'final_image']
    fieldsets = (
        ('Information', {
            'fields': ('user', 'title', 'description')
        }),
        ('Images', {
            'fields': ('original_image', 'final_image')
        }),
        ('Statistics', {
            'fields': ('views', 'downloads', 'created_at', 'updated_at')
        }),
    )


@admin.register(TextBox)
class TextBoxAdmin(admin.ModelAdmin):
    """Admin interface for TextBox model."""
    list_display = ['meme', 'text', 'font_size', 'font_color', 'created_at']
    list_filter = ['font_family', 'text_stroke', 'created_at']
    search_fields = ['text', 'meme__title']
    fieldsets = (
        ('Content', {
            'fields': ('meme', 'text')
        }),
        ('Position', {
            'fields': ('position_x', 'position_y')
        }),
        ('Styling', {
            'fields': ('font_size', 'font_color', 'font_family', 'text_stroke', 'text_alignment')
        }),
    )


@admin.register(MemeShare)
class MemeShareAdmin(admin.ModelAdmin):
    """Admin interface for MemeShare model."""
    list_display = ['meme', 'platform', 'shared_at']
    list_filter = ['platform', 'shared_at']
    search_fields = ['meme__title', 'platform']
    readonly_fields = ['shared_at']


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    """Admin interface for UserProfile model."""
    list_display = ['user', 'memes_created', 'total_views', 'total_downloads']
    list_filter = ['created_at', 'updated_at']
    search_fields = ['user__username', 'bio']
    readonly_fields = ['memes_created', 'total_views', 'total_downloads', 'created_at', 'updated_at']
    fieldsets = (
        ('User Information', {
            'fields': ('user', 'avatar', 'bio')
        }),
        ('Statistics', {
            'fields': ('memes_created', 'total_views', 'total_downloads')
        }),
        ('Dates', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
