"""
URL configuration for memes application.
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    MemeViewSet,
    UserProfileViewSet,
    csrf,
    current_user,
    register,
    login_view,
    logout_view,
)

# Create a router and register viewsets
router = DefaultRouter()
router.register(r'memes', MemeViewSet, basename='meme')
router.register(r'profiles', UserProfileViewSet, basename='profile')

# URL patterns
urlpatterns = [
    path('auth/csrf/', csrf, name='auth-csrf'),
    path('auth/me/', current_user, name='auth-me'),
    path('auth/register/', register, name='auth-register'),
    path('auth/login/', login_view, name='auth-login'),
    path('auth/logout/', logout_view, name='auth-logout'),
    path('', include(router.urls)),
]
