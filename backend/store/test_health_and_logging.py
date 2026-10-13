"""
MEN'S CHOICE — Automated Test Suite for Phase 2K:
Health Check Endpoint & Production Logging Configuration
"""

from unittest.mock import patch
from django.test import TestCase, Client
from django.conf import settings
from django.urls import reverse
from django.db import DatabaseError, OperationalError
import logging

from store.views import HealthCheckView


class HealthCheckTests(TestCase):
    def setUp(self):
        self.client = Client()

    def test_health_check_returns_200_when_database_is_healthy(self):
        """
        GET /api/health/ must return 200 OK with status: healthy,
        database: connected, and an ISO timestamp.
        """
        res = self.client.get(reverse('health_check'))
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data.get('status'), 'healthy')
        self.assertEqual(data.get('database'), 'connected')
        self.assertTrue('timestamp' in data)

    def test_root_health_check_alias_returns_200(self):
        """
        GET /health/ (root path for container probes / ALB) must also return 200 OK.
        """
        res = self.client.get('/health/')
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data.get('status'), 'healthy')
        self.assertEqual(data.get('database'), 'connected')

    def test_health_check_returns_503_when_database_fails(self):
        """
        When the database connection fails, the endpoint must return HTTP 503
        Service Unavailable with database: disconnected, without leaking
        internal exception strings, credentials, or filesystem paths.
        """
        with patch('django.db.connection.cursor') as mock_cursor:
            mock_cursor.side_effect = OperationalError("Simulated connection timeout to db.sqlite3")
            res = self.client.get(reverse('health_check'))
            self.assertEqual(res.status_code, 503)
            data = res.json()
            self.assertEqual(data.get('status'), 'unhealthy')
            self.assertEqual(data.get('database'), 'disconnected')
            self.assertTrue('timestamp' in data)

            # Security: Ensure internal traceback/credentials are never exposed to the client
            body_str = res.content.decode('utf-8')
            self.assertNotIn('Simulated connection timeout', body_str)
            self.assertNotIn('sqlite3', body_str)
            self.assertNotIn('Traceback', body_str)

    def test_health_check_requires_no_authentication_or_csrf(self):
        """
        Health probes must be unauthenticated and exempt from CSRF checks
        so external orchestrators (ALB, Kubernetes, uptime monitors) can probe freely.
        """
        client_with_csrf = Client(enforce_csrf_checks=True)
        res = client_with_csrf.get(reverse('health_check'))
        self.assertEqual(res.status_code, 200)

    def test_health_check_view_configuration(self):
        """
        Verify HealthCheckView has authentication_classes = [] and throttle_classes = []
        to avoid being blocked by session auth or IP rate limits.
        """
        self.assertEqual(HealthCheckView.authentication_classes, [])
        self.assertEqual(HealthCheckView.throttle_classes, [])


class ProductionLoggingTests(TestCase):
    def test_logging_configuration_structure(self):
        """
        Verify that LOGGING in settings.py is properly configured for production
        with timestamps, level names, logger names, and standard stream handlers.
        """
        logging_config = getattr(settings, 'LOGGING', None)
        self.assertIsNotNone(logging_config, "LOGGING dictionary must be defined in settings.py")
        self.assertEqual(logging_config.get('version'), 1)
        self.assertFalse(logging_config.get('disable_existing_loggers'))

        # Formatters
        formatters = logging_config.get('formatters', {})
        self.assertIn('verbose', formatters)
        verbose_fmt = formatters['verbose']['format']
        self.assertIn('{asctime}', verbose_fmt)
        self.assertIn('{levelname}', verbose_fmt)
        self.assertIn('{name}', verbose_fmt)

        # Handlers
        handlers = logging_config.get('handlers', {})
        self.assertIn('console', handlers)
        self.assertEqual(handlers['console']['class'], 'logging.StreamHandler')
        self.assertEqual(handlers['console']['formatter'], 'verbose')

        # Loggers
        loggers = logging_config.get('loggers', {})
        self.assertIn('django', loggers)
        self.assertIn('django.request', loggers)
        self.assertIn('store', loggers)

    def test_store_logger_emits_without_error(self):
        """Verify that store logger can format and emit logs cleanly."""
        logger = logging.getLogger('store')
        with self.assertLogs('store', level='INFO') as cm:
            logger.info("MEN'S CHOICE production logging operational check.")
        self.assertTrue(any("production logging operational check" in log for log in cm.output))
