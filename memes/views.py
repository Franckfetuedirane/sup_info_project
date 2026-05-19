"""
Django REST Framework views for the memes application.
"""
import json

from rest_framework import viewsets, status
from rest_framework.permissions import BasePermission, IsAuthenticatedOrReadOnly, IsAuthenticated
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from django.shortcuts import get_object_or_404
from django.db.models import Q
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.views.decorators.csrf import ensure_csrf_cookie
from PIL import Image, ImageDraw, ImageFont
import io
from django.core.files.base import ContentFile
from django.conf import settings
import os

from .models import Meme, TextBox, MemeShare, UserProfile
from .serializers import (
    MemeListSerializer,
    MemeDetailSerializer,
    MemeCreateSerializer,
    TextBoxSerializer,
    MemeShareSerializer,
    UserProfileSerializer
)


class IsOwnerOrReadOnly(BasePermission):
    """Only the meme owner can change an existing meme."""

    def has_object_permission(self, request, view, obj):
        return getattr(obj, 'user_id', None) == getattr(request.user, 'id', None)


class MemeViewSet(viewsets.ModelViewSet):
    """
    ViewSet for Meme model.
    Provides CRUD operations and custom actions for meme management.
    """
    queryset = Meme.objects.all()
    permission_classes = [IsAuthenticatedOrReadOnly, IsOwnerOrReadOnly]
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get_permissions(self):
        """Require login for the personal gallery and meme mutations."""
        protected_actions = {
            'list',
            'create',
            'retrieve',
            'update',
            'partial_update',
            'destroy',
            'add_text',
            'delete_text',
            'update_text',
            'render_meme',
            'download',
            'share',
        }
        if self.action in protected_actions:
            return [IsAuthenticated(), IsOwnerOrReadOnly()]
        return [permission() for permission in self.permission_classes]

    def _frontend_payload(self, request):
        """Map the React editor payload to the existing Django model fields."""
        data = request.data.copy()
        if request.FILES.get('base_image'):
            data['original_image'] = request.FILES['base_image']
        elif request.FILES.get('image'):
            data['original_image'] = request.FILES['image']

        if request.FILES.get('image'):
            data['final_image'] = request.FILES['image']

        layers = request.data.get('layers', '[]')
        try:
            parsed_layers = json.loads(layers) if isinstance(layers, str) else layers
        except json.JSONDecodeError:
            parsed_layers = []
        data['description'] = json.dumps({'layers': parsed_layers})
        return data
    
    def get_serializer_class(self):
        """Return appropriate serializer based on action."""
        if self.action in ['list']:
            return MemeListSerializer
        elif self.action in ['create']:
            return MemeCreateSerializer
        else:
            return MemeDetailSerializer
    
    def get_queryset(self):
        """
        Filter memes based on query parameters.
        """
        queryset = Meme.objects.select_related('user')

        if self.action == 'list':
            queryset = queryset.filter(user=self.request.user)
        
        # Search by title or description
        search = self.request.query_params.get('search', '')
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search) | Q(description__icontains=search)
            )
        
        # Filter by sorting
        sort = self.request.query_params.get('sort', '-created_at')
        if sort in ['-created_at', '-views', '-downloads', 'created_at']:
            queryset = queryset.order_by(sort)
        
        # Filter by user
        user_id = self.request.query_params.get('user_id')
        if user_id:
            queryset = queryset.filter(user_id=user_id)
        
        return queryset
    
    def perform_create(self, serializer):
        """Save meme with the authenticated user as owner."""
        meme = serializer.save(user=self.request.user)
        profile, created = UserProfile.objects.get_or_create(user=self.request.user)
        profile.update_statistics()
        return meme

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=self._frontend_payload(request))
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        detail = MemeDetailSerializer(serializer.instance, context={'request': request})
        return Response(detail.data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        data = self._frontend_payload(request)
        if not data.get('original_image'):
            data.pop('original_image', None)
        serializer = MemeCreateSerializer(instance, data=data, partial=partial, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        detail = MemeDetailSerializer(serializer.instance, context={'request': request})
        return Response(detail.data)
    
    @action(detail=False, methods=['post'], parser_classes=(MultiPartParser, FormParser))
    def upload_image(self, request):
        """
        Upload an image for a new meme.
        Returns: image URL and temporary meme data
        """
        if 'image' not in request.FILES:
            return Response(
                {'error': 'No image file provided'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        image_file = request.FILES['image']
        
        # Validate file extension
        ext = os.path.splitext(image_file.name)[1].lower()
        allowed_extensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp']
        if ext not in allowed_extensions:
            return Response(
                {'error': f'File type not allowed. Allowed types: {allowed_extensions}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Validate file size (10MB max)
        if image_file.size > 10 * 1024 * 1024:
            return Response(
                {'error': 'File size exceeds 10MB limit'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        try:
            # Verify image
            img = Image.open(image_file)
            img.verify()
            
            return Response({
                'success': True,
                'message': 'Image uploaded successfully',
                'filename': image_file.name,
                'size': image_file.size,
                'url': request.build_absolute_uri(f'/media/temp/{image_file.name}')
            }, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {'error': f'Invalid image file: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    @action(detail=True, methods=['post'], parser_classes=(MultiPartParser, FormParser))
    def add_text(self, request, pk=None):
        """
        Add a text box to a meme.
        Expected POST data:
        - text: str
        - position_x: int
        - position_y: int
        - font_size: int
        - font_color: str (hex color)
        - font_family: str
        - text_stroke: bool
        - text_alignment: str
        """
        meme = self.get_object()
        
        serializer = TextBoxSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(meme=meme)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['delete'])
    def delete_text(self, request, pk=None):
        """
        Delete a text box from a meme.
        Expected: text_id in query params
        """
        meme = self.get_object()
        text_id = request.query_params.get('text_id')
        
        if not text_id:
            return Response(
                {'error': 'text_id parameter required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        text_box = get_object_or_404(TextBox, id=text_id, meme=meme)
        text_box.delete()
        
        return Response(
            {'success': True, 'message': 'Text box deleted'},
            status=status.HTTP_204_NO_CONTENT
        )
    
    @action(detail=True, methods=['put'])
    def update_text(self, request, pk=None):
        """
        Update a text box.
        Expected: text_id in query params
        """
        meme = self.get_object()
        text_id = request.query_params.get('text_id')
        
        if not text_id:
            return Response(
                {'error': 'text_id parameter required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        text_box = get_object_or_404(TextBox, id=text_id, meme=meme)
        serializer = TextBoxSerializer(text_box, data=request.data, partial=True)
        
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['post'])
    def render_meme(self, request, pk=None):
        """
        Render the final meme image with all text boxes.
        """
        meme = self.get_object()
        
        try:
            # Open original image
            img = Image.open(meme.original_image.path)
            img = img.convert('RGBA')
            draw = ImageDraw.Draw(img)
            
            # Get all text boxes
            text_boxes = meme.text_boxes.all()
            
            for text_box in text_boxes:
                # Load font
                try:
                    font_path = self._get_font_path(text_box.font_family)
                    font = ImageFont.truetype(font_path, text_box.font_size)
                except:
                    font = ImageFont.load_default()
                
                # Parse color
                try:
                    color = self._hex_to_rgb(text_box.font_color)
                except:
                    color = (255, 255, 255)
                
                # Draw text with stroke if needed
                if text_box.text_stroke:
                    stroke_color = (0, 0, 0)
                    for adj_x in [-2, -1, 0, 1, 2]:
                        for adj_y in [-2, -1, 0, 1, 2]:
                            if adj_x != 0 or adj_y != 0:
                                draw.text(
                                    (text_box.position_x + adj_x, text_box.position_y + adj_y),
                                    text_box.text,
                                    font=font,
                                    fill=stroke_color,
                                    anchor="mm"
                                )
                
                # Draw main text
                draw.text(
                    (text_box.position_x, text_box.position_y),
                    text_box.text,
                    font=font,
                    fill=color,
                    anchor="mm"
                )
            
            # Save final image
            final_image_io = io.BytesIO()
            img.save(final_image_io, format='PNG')
            final_image_io.seek(0)
            
            # Save to meme object
            filename = f'final_meme_{meme.id}.png'
            meme.final_image.save(
                filename,
                ContentFile(final_image_io.getvalue()),
                save=True
            )
            
            return Response({
                'success': True,
                'message': 'Meme rendered successfully',
                'final_image': request.build_absolute_uri(meme.final_image.url)
            }, status=status.HTTP_200_OK)
        
        except Exception as e:
            return Response(
                {'error': f'Failed to render meme: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )
    
    @action(detail=True, methods=['post'])
    def view(self, request, pk=None):
        """Record a view of the meme."""
        meme = self.get_object()
        meme.increment_views()
        
        return Response({
            'success': True,
            'views': meme.views
        }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['post'])
    def download(self, request, pk=None):
        """Record a download of the meme."""
        meme = self.get_object()
        meme.increment_downloads()
        
        # Record the share event
        platform = request.data.get('platform', 'direct')
        if platform:
            MemeShare.objects.get_or_create(
                meme=meme,
                platform=platform
            )
        
        return Response({
            'success': True,
            'downloads': meme.downloads,
            'download_url': request.build_absolute_uri(meme.final_image.url if meme.final_image else meme.original_image.url)
        }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['post'])
    def share(self, request, pk=None):
        """Record a share of the meme on social media."""
        meme = self.get_object()
        
        platform = request.data.get('platform')
        if not platform:
            return Response(
                {'error': 'platform parameter required'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        share, created = MemeShare.objects.get_or_create(
            meme=meme,
            platform=platform
        )
        
        serializer = MemeShareSerializer(share)
        return Response(serializer.data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)
    
    @action(detail=False, methods=['get'])
    def popular(self, request):
        """Get most popular memes (by views)."""
        memes = Meme.objects.order_by('-views')[:12]
        serializer = MemeListSerializer(memes, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def recent(self, request):
        """Get most recent memes."""
        memes = Meme.objects.order_by('-created_at')[:12]
        serializer = MemeListSerializer(memes, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def trending(self, request):
        """Get trending memes (by downloads)."""
        memes = Meme.objects.order_by('-downloads')[:12]
        serializer = MemeListSerializer(memes, many=True)
        return Response(serializer.data)
    
    @staticmethod
    def _get_font_path(font_family):
        """Get system font path based on font family."""
        font_paths = {
            'arial': 'C:\\Windows\\Fonts\\arial.ttf',
            'verdana': 'C:\\Windows\\Fonts\\verdana.ttf',
            'times': 'C:\\Windows\\Fonts\\times.ttf',
            'courier': 'C:\\Windows\\Fonts\\cour.ttf',
            'impact': 'C:\\Windows\\Fonts\\impact.ttf',
            'comic-sans': 'C:\\Windows\\Fonts\\comic.ttf',
        }
        return font_paths.get(font_family, 'C:\\Windows\\Fonts\\arial.ttf')
    
    @staticmethod
    def _hex_to_rgb(hex_color):
        """Convert hex color to RGB tuple."""
        hex_color = hex_color.lstrip('#')
        return tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))


class UserProfileViewSet(viewsets.ModelViewSet):
    """
    ViewSet for UserProfile model.
    """
    queryset = UserProfile.objects.all()
    serializer_class = UserProfileSerializer
    permission_classes = [IsAuthenticated]
    
    @action(detail=False, methods=['get'])
    def me(self, request):
        """Get current user's profile."""
        profile, created = UserProfile.objects.get_or_create(user=request.user)
        serializer = self.get_serializer(profile)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """Get current user's statistics."""
        profile, created = UserProfile.objects.get_or_create(user=request.user)
        profile.update_statistics()
        serializer = self.get_serializer(profile)
        return Response(serializer.data)


@api_view(['GET'])
@permission_classes([])
@ensure_csrf_cookie
def csrf(request):
    """Set a CSRF cookie for session based authentication."""
    return Response({'detail': 'CSRF cookie set'})


@api_view(['GET'])
@permission_classes([])
def current_user(request):
    """Return the current session user."""
    return Response(_auth_payload(request.user))


def _auth_payload(user):
    """Build the small auth payload consumed by the React navbar."""
    if not user.is_authenticated:
        return {'authenticated': False, 'user': None}
    return {
        'authenticated': True,
        'user': {
            'id': user.id,
            'username': user.username,
            'email': user.email,
        },
    }


@api_view(['POST'])
@permission_classes([])
def register(request):
    """Create a basic user account and open a session."""
    username = (request.data.get('username') or '').strip()
    password = request.data.get('password') or ''
    if not username or not password:
        return Response({'error': 'Username and password are required'}, status=status.HTTP_400_BAD_REQUEST)
    if User.objects.filter(username=username).exists():
        return Response({'error': 'This username is already used'}, status=status.HTTP_400_BAD_REQUEST)
    user = User.objects.create_user(username=username, password=password, email=request.data.get('email', ''))
    UserProfile.objects.get_or_create(user=user)
    login(request, user)
    return Response(_auth_payload(user))


@api_view(['POST'])
@permission_classes([])
def login_view(request):
    """Open a session for an existing user."""
    username = (request.data.get('username') or '').strip()
    password = request.data.get('password') or ''
    user = authenticate(request, username=username, password=password)
    if user is None:
        return Response({'error': 'Invalid username or password'}, status=status.HTTP_400_BAD_REQUEST)
    login(request, user)
    return Response(_auth_payload(user))


@api_view(['POST'])
def logout_view(request):
    """Close the current session."""
    logout(request)
    return Response({'authenticated': False, 'user': None})
