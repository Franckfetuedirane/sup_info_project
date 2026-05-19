# MèmeGen - Générateur de Mèmes

Une application web complète pour créer, partager et découvrir des mèmes hilarants!

## 🚀 Démarrage Rapide

### Prérequis

- Python 3.8+
- pip (gestionnaire de paquets Python)
- Virtual environment recommandé

### Installation sur Windows (PowerShell)

```powershell
# 1) Créer un environnement virtuel
python -m venv venv

# 2) Activer l'environnement virtuel
.\venv\Scripts\Activate

# 3) Installer les dépendances
pip install -r requirements.txt

# 4) Créer les migrations
python manage.py makemigrations

# 5) Appliquer les migrations
python manage.py migrate

# 6) Créer un super utilisateur (optionnel)
python manage.py createsuperuser

# 7) Lancer le serveur
python manage.py runserver
```

### Installation sur macOS/Linux

```bash
cd e:\sup_info_project

# 1) Créer un environnement virtuel
python3 -m venv venv

# 2) Activer l'environnement virtuel
source venv/bin/activate

# 3) Installer les dépendances
pip install -r requirements.txt

# 4) Créer les migrations
python manage.py makemigrations

# 5) Appliquer les migrations
python manage.py migrate

# 6) Créer un super utilisateur (optionnel)
python manage.py createsuperuser

# 7) Lancer le serveur
python manage.py runserver
```

## 📖 Accès à l'Application

Une fois le serveur lancé, accédez à:

- **Page principale**: http://localhost:8000/
- **Éditeur de mèmes**: http://localhost:8000/editor/
- **Galerie**: http://localhost:8000/gallery/
- **Admin Django**: http://localhost:8000/admin/

## 🎨 Fonctionnalités

### Page d'Accueil

- Vue d'ensemble de l'application
- Galerie des mèmes populaires
- Statistiques globales
- Appels à action pour créer un mème

### Éditeur de Mèmes

- **Upload d'image**: Téléchargez n'importe quel format d'image
- **Ajout de texte**: Ajoutez du texte avec:
  - Taille de police personnalisable (10-100px)
  - Couleur du texte (sélecteur de couleur)
  - Polices de caractères variées
  - Contour optionnel pour meilleure lisibilité
- **Aperçu en temps réel**: Visualisez les modifications immédiatement
- **Actions**:
  - Générer: Crée le mème final avec tous les textes
  - Télécharger: Exporte l'image en PNG
  - Partager: Partage sur Twitter, Facebook, Instagram, Reddit, WhatsApp
  - Réinitialiser: Efface tout et recommence

### Galerie

- **Recherche**: Trouvez des mèmes par titre ou description
- **Filtrage**:
  - Les plus récents
  - Les plus populaires (par vues)
  - Les plus téléchargés
- **Pagination**: Navigation facile entre les pages (12 mèmes par page)
- **Détails du mème**:
  - Nombre de vues et téléchargements
  - Créateur du mème
  - Actions de téléchargement et partage

## 🔌 API REST Endpoints

### Mèmes

| Méthode | Endpoint                       | Description                   |
| ------- | ------------------------------ | ----------------------------- |
| GET     | `/api/memes/`                  | Lister tous les mèmes         |
| POST    | `/api/memes/`                  | Créer un mème                 |
| GET     | `/api/memes/{id}/`             | Détails d'un mème             |
| PUT     | `/api/memes/{id}/`             | Mettre à jour un mème         |
| DELETE  | `/api/memes/{id}/`             | Supprimer un mème             |
| POST    | `/api/memes/upload_image/`     | Télécharger une image         |
| POST    | `/api/memes/{id}/add_text/`    | Ajouter du texte              |
| POST    | `/api/memes/{id}/render_meme/` | Générer l'image finale        |
| POST    | `/api/memes/{id}/share/`       | Enregistrer un partage        |
| POST    | `/api/memes/{id}/download/`    | Enregistrer un téléchargement |
| POST    | `/api/memes/{id}/view/`        | Enregistrer une vue           |
| DELETE  | `/api/memes/{id}/delete_text/` | Supprimer un texte            |
| PUT     | `/api/memes/{id}/update_text/` | Modifier un texte             |
| GET     | `/api/memes/popular/`          | Mèmes populaires              |
| GET     | `/api/memes/recent/`           | Mèmes récents                 |
| GET     | `/api/memes/trending/`         | Mèmes tendances               |

### Profils

| Méthode | Endpoint               | Description               |
| ------- | ---------------------- | ------------------------- |
| GET     | `/api/profiles/me/`    | Profil utilisateur actuel |
| GET     | `/api/profiles/stats/` | Statistiques utilisateur  |

## 📊 Modèles de Données

### Meme

- `user` (ForeignKey: User)
- `original_image` (ImageField)
- `final_image` (ImageField)
- `title` (CharField)
- `description` (TextField)
- `created_at` (DateTimeField)
- `updated_at` (DateTimeField)
- `views` (IntegerField)
- `downloads` (IntegerField)

### TextBox

- `meme` (ForeignKey: Meme)
- `text` (CharField)
- `position_x` (IntegerField)
- `position_y` (IntegerField)
- `font_size` (IntegerField)
- `font_color` (CharField)
- `font_family` (CharField)
- `text_stroke` (BooleanField)
- `text_alignment` (CharField)

### MemeShare

- `meme` (ForeignKey: Meme)
- `platform` (CharField: twitter, facebook, instagram, reddit, whatsapp)
- `shared_at` (DateTimeField)

### UserProfile

- `user` (OneToOneField: User)
- `avatar` (ImageField)
- `bio` (TextField)
- `memes_created` (IntegerField)
- `total_views` (IntegerField)
- `total_downloads` (IntegerField)

## 🧪 Test avec Postman

### 1. Créer un mème

**Endpoint**: POST `/api/memes/`

**Body (form-data)**:

```
original_image: <fichier image>
title: Mon Mème Épique
description: C'est un super mème!
```

**Réponse**:

```json
{
  "id": 1,
  "user": {
    "id": 1,
    "username": "admin",
    "email": "admin@example.com"
  },
  "original_image": "http://localhost:8000/media/original/...",
  "title": "Mon Mème Épique",
  "description": "C'est un super mème!",
  "created_at": "2026-05-19T10:00:00Z",
  "views": 0,
  "downloads": 0
}
```

### 2. Ajouter du texte

**Endpoint**: POST `/api/memes/1/add_text/`

**Body (JSON)**:

```json
{
  "text": "QUAND TU REALISES",
  "position_x": 250,
  "position_y": 100,
  "font_size": 40,
  "font_color": "#FFFFFF",
  "font_family": "impact",
  "text_stroke": true,
  "text_alignment": "center"
}
```

### 3. Générer le mème

**Endpoint**: POST `/api/memes/1/render_meme/`

**Réponse**:

```json
{
  "success": true,
  "message": "Meme rendered successfully",
  "final_image": "http://localhost:8000/media/final/..."
}
```

### 4. Télécharger le mème

**Endpoint**: POST `/api/memes/1/download/`

**Body (JSON)**:

```json
{
  "platform": "direct"
}
```

### 5. Partager sur réseaux sociaux

**Endpoint**: POST `/api/memes/1/share/`

**Body (JSON)**:

```json
{
  "platform": "twitter"
}
```

Plateformes supportées: `twitter`, `facebook`, `instagram`, `reddit`, `whatsapp`, `email`

## 🎨 Personnalisation du Design

### Couleurs principales

Modifiez dans `static/css/style.css`:

```css
--primary-color: #667eea; /* Violet */
--secondary-color: #764ba2; /* Mauve */
--success-color: #28a745;
--danger-color: #dc3545;
--warning-color: #ffc107;
```

### Polices

- Principale: Segoe UI, Tahoma, Geneva, Verdana

## 🔒 Sécurité

Points de sécurité implémentés:

- ✅ Protection CSRF sur tous les formulaires
- ✅ Permissions au niveau API
- ✅ Validation des images téléchargées
- ✅ Limite de taille de fichier (10MB)
- ✅ CORS configuré pour les domaines autorisés

## 📱 Design Responsive

L'application est entièrement responsive:

- ✅ Mobile (< 576px)
- ✅ Tablette (576px - 992px)
- ✅ Desktop (> 992px)

## 🐛 Dépannage

### Erreur 404 sur les fichiers statiques

```bash
python manage.py collectstatic
```

### Erreur de permission sur les fichiers uploadés

```bash
chmod -R 755 media/
```

### Base de données corrompue

```bash
# Supprimer et recréer
rm db.sqlite3
python manage.py migrate
python manage.py createsuperuser
```

### Les images ne s'affichent pas

- Vérifiez que le dossier `media/` existe
- Vérifiez les permissions du dossier
- Vérifiez que DEBUG = True dans settings.py

## 📞 Support

Pour toute question ou problème, consultez la documentation Django REST Framework:
https://www.django-rest-framework.org/

## 📄 Licence

© 2026 MèmeGen - SUPINFO. Tous droits réservés.

Ne pas reproduire, copier, diffuser, modifier ou utiliser ce document en dehors de son contexte tel qu'initialement imposé, sans avoir obtenu préalablement l'autorisation de SUPINFO.
