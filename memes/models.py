"""
Models for the memes application.
"""
from django.db import models
from django.contrib.auth.models import User
from django.core.validators import MinValueValidator, MaxValueValidator
from django.utils import timezone
import os


def meme_image_path(instance, filename):
    """Generate file path for meme images."""
    ext = os.path.splitext(filename)[1]
    stamp = instance.created_at or timezone.now()
    filename = f"meme_{instance.id or 'new'}_{stamp.timestamp()}{ext}"
    return f"original/{filename}"


def final_image_path(instance, filename):
    """Generate file path for final rendered memes."""
    ext = os.path.splitext(filename)[1]
    stamp = instance.updated_at or timezone.now()
    filename = f"final_{instance.id or 'new'}_{stamp.timestamp()}{ext}"
    return f"final/{filename}"


class Meme(models.Model):
    """
    Model representing a meme.
    """
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='memes')
    original_image = models.ImageField(upload_to=meme_image_path)
    final_image = models.ImageField(upload_to=final_image_path, null=True, blank=True)
    title = models.CharField(max_length=200, default="Mon Mème")
    description = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    views = models.IntegerField(default=0, validators=[MinValueValidator(0)])
    downloads = models.IntegerField(default=0, validators=[MinValueValidator(0)])
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['-created_at']),
            models.Index(fields=['-views']),
            models.Index(fields=['-downloads']),
        ]
    
    def __str__(self):
        return f"{self.title} by {self.user.username}"
    
    def get_text_boxes(self):
        """Get all text boxes for this meme."""
        return self.text_boxes.all()
    
    def increment_views(self):
        """Increment view counter."""
        self.views += 1
        self.save(update_fields=['views'])
    
    def increment_downloads(self):
        """Increment download counter."""
        self.downloads += 1
        self.save(update_fields=['downloads'])


class TextBox(models.Model):
    """
    Model representing a text box on a meme.
    """
    FONT_CHOICES = [
        ('arial', 'Arial'),
        ('verdana', 'Verdana'),
        ('times', 'Times New Roman'),
        ('courier', 'Courier New'),
        ('impact', 'Impact'),
        ('comic-sans', 'Comic Sans MS'),
    ]
    
    ALIGNMENT_CHOICES = [
        ('left', 'Gauche'),
        ('center', 'Centré'),
        ('right', 'Droite'),
    ]
    
    meme = models.ForeignKey(Meme, on_delete=models.CASCADE, related_name='text_boxes')
    text = models.CharField(max_length=1000)
    position_x = models.IntegerField(default=0, validators=[MinValueValidator(0)])
    position_y = models.IntegerField(default=0, validators=[MinValueValidator(0)])
    font_size = models.IntegerField(
        default=40,
        validators=[MinValueValidator(10), MaxValueValidator(100)]
    )
    font_color = models.CharField(max_length=7, default='#FFFFFF')  # Hex color
    font_family = models.CharField(
        max_length=20,
        choices=FONT_CHOICES,
        default='impact'
    )
    text_stroke = models.BooleanField(default=True)
    text_alignment = models.CharField(
        max_length=10,
        choices=ALIGNMENT_CHOICES,
        default='center'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['created_at']
    
    def __str__(self):
        return f"Text on {self.meme.title}: {self.text[:30]}"


class MemeShare(models.Model):
    """
    Model to track meme shares on social media.
    """
    PLATFORM_CHOICES = [
        ('twitter', 'Twitter'),
        ('facebook', 'Facebook'),
        ('instagram', 'Instagram'),
        ('reddit', 'Reddit'),
        ('whatsapp', 'WhatsApp'),
        ('email', 'Email'),
    ]
    
    meme = models.ForeignKey(Meme, on_delete=models.CASCADE, related_name='shares')
    platform = models.CharField(max_length=20, choices=PLATFORM_CHOICES)
    shared_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-shared_at']
        unique_together = ('meme', 'platform', 'shared_at')
    
    def __str__(self):
        return f"{self.meme.title} shared on {self.platform}"


class UserProfile(models.Model):
    """
    Extended user profile model.
    """
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    avatar = models.ImageField(upload_to='avatars/', null=True, blank=True)
    bio = models.TextField(max_length=500, blank=True, default="")
    memes_created = models.IntegerField(default=0, validators=[MinValueValidator(0)])
    total_views = models.IntegerField(default=0, validators=[MinValueValidator(0)])
    total_downloads = models.IntegerField(default=0, validators=[MinValueValidator(0)])
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    def __str__(self):
        return f"Profile of {self.user.username}"
    
    def update_statistics(self):
        """Update user statistics from their memes."""
        memes = self.user.memes.all()
        self.memes_created = memes.count()
        self.total_views = sum(m.views for m in memes)
        self.total_downloads = sum(m.downloads for m in memes)
        self.save()
