"""
App configuration for memes application.
"""
from django.apps import AppConfig


class MemesConfig(AppConfig):
    """Configuration class for memes app."""
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'memes'
    verbose_name = 'Mèmes'
    
    def ready(self):
        """Import signals when app is ready."""
        import memes.signals
