import os
from pathlib import Path
import dj_database_url
from dotenv import load_dotenv

# Load environment variables from .env
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')

# Core Security Settings
DEBUG = os.getenv('DEBUG', 'False').lower() in ('true', '1', 't')

SECRET_KEY = os.getenv('SECRET_KEY', '')
if not SECRET_KEY:
    if DEBUG:
        # In local development only, fallback to a development key if not set in .env
        SECRET_KEY = 'django-insecure-mens-choice-local-dev-key-not-for-production'
    else:
        from django.core.exceptions import ImproperlyConfigured
        raise ImproperlyConfigured("CRITICAL: SECRET_KEY environment variable must be set when DEBUG=False.")
elif not DEBUG and SECRET_KEY.startswith('django-insecure-'):
    from django.core.exceptions import ImproperlyConfigured
    raise ImproperlyConfigured("CRITICAL: Insecure SECRET_KEY detected in production (prefixed with 'django-insecure-').")

from urllib.parse import urlparse

ALLOWED_HOSTS = [h.strip() for h in os.getenv('ALLOWED_HOSTS', 'localhost,127.0.0.1,testserver').split(',') if h.strip()]
RENDER_EXTERNAL_HOSTNAME = os.getenv('RENDER_EXTERNAL_HOSTNAME', '').strip()
if RENDER_EXTERNAL_HOSTNAME and RENDER_EXTERNAL_HOSTNAME not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(RENDER_EXTERNAL_HOSTNAME)

SITE_URL = os.getenv('SITE_URL', 'https://menschoice.kharchagraph.in').strip().rstrip('/')
for _origin in (SITE_URL, os.getenv('FRONTEND_URL', '').strip()):
    if _origin:
        _parsed_host = urlparse(_origin).hostname
        if _parsed_host and _parsed_host not in ALLOWED_HOSTS:
            ALLOWED_HOSTS.append(_parsed_host)

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    
    # Third party apps
    'rest_framework',
    'corsheaders',
    
    # Local apps
    'store',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',  # MUST BE AT THE TOP
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.middleware.gzip.GZipMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# ------------------------------------------------------------------------------
# Database Configuration (SQLite Local Dev / PostgreSQL + Neon DATABASE_URL Prod)
# Default: Safe local SQLite database (backend/db.sqlite3)
# Production: Set DATABASE_URL (e.g., Neon PostgreSQL connection string) or DB_ENGINE=postgresql
# ------------------------------------------------------------------------------
DATABASE_URL = os.getenv('DATABASE_URL', '').strip()
DB_ENGINE = os.getenv('DB_ENGINE', '').strip().lower()
DB_CONN_MAX_AGE = int(os.getenv('DB_CONN_MAX_AGE', '600'))

if DATABASE_URL:
    is_local_pg = 'localhost' in DATABASE_URL or '127.0.0.1' in DATABASE_URL
    db_ssl_require = os.getenv('DB_SSL_REQUIRE', 'False' if is_local_pg else 'True').lower() in ('true', '1', 't')
    DATABASES = {
        'default': dj_database_url.parse(
            DATABASE_URL,
            conn_max_age=DB_CONN_MAX_AGE,
            ssl_require=db_ssl_require,
        )
    }
elif DB_ENGINE in ('postgresql', 'postgres', 'django.db.backends.postgresql'):
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.getenv('DB_NAME', 'menschoice_dev'),
            'USER': os.getenv('DB_USER', 'postgres'),
            'PASSWORD': os.getenv('DB_PASSWORD', ''),
            'HOST': os.getenv('DB_HOST', 'localhost'),
            'PORT': os.getenv('DB_PORT', '5432'),
            'CONN_MAX_AGE': DB_CONN_MAX_AGE,
            'OPTIONS': {
                'sslmode': os.getenv('DB_SSLMODE', 'prefer'),
            },
        }
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'Asia/Kolkata'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

STORAGES = {
    'default': {
        'BACKEND': 'django.core.files.storage.FileSystemStorage',
    },
    'staticfiles': {
        'BACKEND': 'whitenoise.storage.CompressedStaticFilesStorage',
    },
}

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# CORS & CSRF Settings for Frontend
default_dev_origins = [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:5174',
    'http://127.0.0.1:5175',
    'http://localhost:8000',
    'http://127.0.0.1:8000',
    'http://localhost:8585',
    'http://127.0.0.1:8585',
]

cors_env = os.getenv('CORS_ALLOWED_ORIGINS')
if cors_env:
    CORS_ALLOWED_ORIGINS = [o.strip().rstrip('/') for o in cors_env.split(',') if o.strip()]
else:
    CORS_ALLOWED_ORIGINS = list(default_dev_origins)

csrf_env = os.getenv('CSRF_TRUSTED_ORIGINS')
if csrf_env:
    CSRF_TRUSTED_ORIGINS = [o.strip().rstrip('/') for o in csrf_env.split(',') if o.strip()]
else:
    CSRF_TRUSTED_ORIGINS = list(default_dev_origins)

FRONTEND_URL = os.getenv('FRONTEND_URL', '').strip().rstrip('/')
if FRONTEND_URL:
    if FRONTEND_URL not in CORS_ALLOWED_ORIGINS:
        CORS_ALLOWED_ORIGINS.append(FRONTEND_URL)
    if FRONTEND_URL not in CSRF_TRUSTED_ORIGINS:
        CSRF_TRUSTED_ORIGINS.append(FRONTEND_URL)

cors_regex_env = os.getenv('CORS_ALLOWED_ORIGIN_REGEXES', '')
if cors_regex_env:
    CORS_ALLOWED_ORIGIN_REGEXES = [r.strip() for r in cors_regex_env.split(',') if r.strip()]

RENDER_EXTERNAL_URL = os.getenv('RENDER_EXTERNAL_URL', '').strip().rstrip('/')
if RENDER_EXTERNAL_URL and RENDER_EXTERNAL_URL not in CSRF_TRUSTED_ORIGINS:
    CSRF_TRUSTED_ORIGINS.append(RENDER_EXTERNAL_URL)

CORS_ALLOW_CREDENTIALS = True

# Proxy & Security Cookie Settings (Render TLS termination + Cross-Origin SPA support)
IS_RENDER = os.getenv('RENDER', '').lower() in ('true', '1', 't')
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
USE_X_FORWARDED_HOST = os.getenv('USE_X_FORWARDED_HOST', 'True' if IS_RENDER else 'False').lower() in ('true', '1', 't')

SECURE_SSL_REDIRECT = os.getenv('SECURE_SSL_REDIRECT', 'True' if IS_RENDER else 'False').lower() in ('true', '1', 't')
SESSION_COOKIE_SECURE = os.getenv('SESSION_COOKIE_SECURE', 'True' if IS_RENDER else 'False').lower() in ('true', '1', 't')
CSRF_COOKIE_SECURE = os.getenv('CSRF_COOKIE_SECURE', 'True' if IS_RENDER else 'False').lower() in ('true', '1', 't')
SECURE_HSTS_SECONDS = int(os.getenv('SECURE_HSTS_SECONDS', '31536000' if IS_RENDER else '0'))
SECURE_HSTS_INCLUDE_SUBDOMAINS = os.getenv('SECURE_HSTS_INCLUDE_SUBDOMAINS', 'True' if IS_RENDER else 'False').lower() in ('true', '1', 't')
SECURE_HSTS_PRELOAD = os.getenv('SECURE_HSTS_PRELOAD', 'False').lower() in ('true', '1', 't')
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'DENY'

DEFAULT_COOKIE_SAMESITE = 'None' if SESSION_COOKIE_SECURE else 'Lax'
SESSION_COOKIE_HTTPONLY = True  # Hardened: Protect sessionid against client-side script theft
SESSION_COOKIE_SAMESITE = os.getenv('SESSION_COOKIE_SAMESITE', DEFAULT_COOKIE_SAMESITE)
CSRF_COOKIE_SAMESITE = os.getenv('CSRF_COOKIE_SAMESITE', DEFAULT_COOKIE_SAMESITE)
CSRF_COOKIE_HTTPONLY = False  # Required so frontend SPA/fetch can read csrftoken cookie to send in X-CSRFToken
SESSION_SAVE_EVERY_REQUEST = True

# API Rate Limiting / Throttling Settings (Phase 2J)
DRF_THROTTLE_ANON_RATE = os.getenv('DRF_THROTTLE_ANON_RATE', '60/minute')
DRF_THROTTLE_USER_RATE = os.getenv('DRF_THROTTLE_USER_RATE', '120/minute')
DRF_THROTTLE_LOGIN_RATE = os.getenv('DRF_THROTTLE_LOGIN_RATE', '5/minute')
DRF_THROTTLE_PASSWORD_RESET_RATE = os.getenv('DRF_THROTTLE_PASSWORD_RESET_RATE', '5/minute')
DRF_THROTTLE_REGISTER_RATE = os.getenv('DRF_THROTTLE_REGISTER_RATE', '10/minute')

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'store.authentication.SafeSessionAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.AllowAny',
    ],
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': DRF_THROTTLE_ANON_RATE,
        'user': DRF_THROTTLE_USER_RATE,
        'login': DRF_THROTTLE_LOGIN_RATE,
        'password_reset': DRF_THROTTLE_PASSWORD_RESET_RATE,
        'register': DRF_THROTTLE_REGISTER_RATE,
    },
}

# Shiprocket Integration Settings
# Defaults to False for complete mock safety and zero live network requests
SHIPROCKET_ENABLED = os.getenv('SHIPROCKET_ENABLED', 'False').lower() in ('true', '1', 't')
SHIPROCKET_EMAIL = os.getenv('SHIPROCKET_EMAIL', '')
SHIPROCKET_PASSWORD = os.getenv('SHIPROCKET_PASSWORD', '')
SHIPROCKET_PICKUP_LOCATION = os.getenv('SHIPROCKET_PICKUP_LOCATION', 'Primary')
SHIPROCKET_WEBHOOK_TOKEN = os.getenv('SHIPROCKET_WEBHOOK_TOKEN', '')

# Razorpay Payment Gateway Settings (read solely from environment; no hardcoded fallback secrets)
RAZORPAY_KEY_ID = os.getenv('RAZORPAY_KEY_ID', '').strip()
RAZORPAY_KEY_SECRET = os.getenv('RAZORPAY_KEY_SECRET', '').strip()
RAZORPAY_WEBHOOK_SECRET = os.getenv('RAZORPAY_WEBHOOK_SECRET', '').strip()
RAZORPAY_MOCK_MODE = os.getenv('RAZORPAY_MOCK_MODE', 'False').lower() in ('true', '1', 't')
RAZORPAY_TEST_MODE_ONLY = os.getenv('RAZORPAY_TEST_MODE_ONLY', 'True').lower() in ('true', '1', 't')

# ------------------------------------------------------------------------------
# Production Logging Configuration (Phase 2K)
# ------------------------------------------------------------------------------
DJANGO_LOG_LEVEL = os.getenv('DJANGO_LOG_LEVEL', 'INFO').upper()

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'verbose': {
            'format': '[{asctime}] {levelname} [{name}:{lineno}] {message}',
            'style': '{',
            'datefmt': '%Y-%m-%d %H:%M:%S',
        },
        'simple': {
            'format': '{levelname} {message}',
            'style': '{',
        },
    },
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
            'formatter': 'verbose',
        },
    },
    'root': {
        'handlers': ['console'],
        'level': DJANGO_LOG_LEVEL,
    },
    'loggers': {
        'django': {
            'handlers': ['console'],
            'level': 'INFO',
            'propagate': False,
        },
        'django.request': {
            'handlers': ['console'],
            'level': 'ERROR',
            'propagate': False,
        },
        'django.server': {
            'handlers': ['console'],
            'level': 'INFO',
            'propagate': False,
        },
        'store': {
            'handlers': ['console'],
            'level': DJANGO_LOG_LEVEL,
            'propagate': False,
        },
    },
}

