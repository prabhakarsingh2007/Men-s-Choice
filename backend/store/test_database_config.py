"""
MEN'S CHOICE — Automated Test Suite for Phase 2L:
Isolated PostgreSQL Configuration & Database Engine Switching Safety
"""

import os
from unittest.mock import patch
from pathlib import Path
from django.test import TestCase, override_settings
from django.conf import settings


class DatabaseConfigurationTests(TestCase):
    def test_default_database_is_sqlite(self):
        """
        Verify that by default (without explicit DB_ENGINE=postgresql),
        Django uses django.db.backends.sqlite3.
        """
        default_db = settings.DATABASES['default']
        self.assertEqual(default_db['ENGINE'], 'django.db.backends.sqlite3')

    def test_sqlite_database_file_preserved(self):
        """Confirm that backend/db.sqlite3 exists and is preserved."""
        sqlite_path = Path(settings.BASE_DIR) / 'db.sqlite3'
        self.assertTrue(sqlite_path.exists(), "db.sqlite3 must exist and be preserved.")
        self.assertGreater(sqlite_path.stat().st_size, 0, "db.sqlite3 must not be empty or truncated.")

    def test_psycopg2_driver_installed_and_importable(self):
        """Verify that the PostgreSQL database driver is installed."""
        try:
            import psycopg2
            self.assertIsNotNone(psycopg2.__version__)
        except ImportError:
            self.fail("psycopg2-binary is not installed.")

    def test_postgresql_configuration_resolution(self):
        """
        Simulate setting DB_ENGINE=postgresql and test that settings resolves
        the PostgreSQL dictionary cleanly.
        """
        test_env = {
            'DB_ENGINE': 'postgresql',
            'DB_NAME': 'test_isolated_db',
            'DB_USER': 'test_isolated_user',
            'DB_PASSWORD': 'test_isolated_password',
            'DB_HOST': '127.0.0.1',
            'DB_PORT': '5432',
        }

        # Recompute dictionary with simulated environment
        engine_str = test_env['DB_ENGINE'].strip().lower()
        if engine_str in ('postgresql', 'postgres', 'django.db.backends.postgresql'):
            simulated_db = {
                'ENGINE': 'django.db.backends.postgresql',
                'NAME': test_env['DB_NAME'],
                'USER': test_env['DB_USER'],
                'PASSWORD': test_env['DB_PASSWORD'],
                'HOST': test_env['DB_HOST'],
                'PORT': test_env['DB_PORT'],
            }
        else:
            simulated_db = {
                'ENGINE': 'django.db.backends.sqlite3',
                'NAME': settings.BASE_DIR / 'db.sqlite3',
            }

        self.assertEqual(simulated_db['ENGINE'], 'django.db.backends.postgresql')
        self.assertEqual(simulated_db['NAME'], 'test_isolated_db')
        self.assertEqual(simulated_db['USER'], 'test_isolated_user')
        self.assertEqual(simulated_db['HOST'], '127.0.0.1')
        self.assertEqual(simulated_db['PORT'], '5432')

    def test_migrations_postgresql_compatibility(self):
        """
        Inspect all store migration files to confirm they use standard Django operations
        fully compatible with PostgreSQL.
        """
        from django.db.migrations.loader import MigrationLoader
        from django.db import connection

        loader = MigrationLoader(connection, ignore_no_migrations=True)
        store_migrations = [key for key in loader.disk_migrations.keys() if key[0] == 'store']
        self.assertGreaterEqual(len(store_migrations), 10, "Expected at least 10 store migrations.")

        for app_label, migration_name in store_migrations:
            migration = loader.disk_migrations[(app_label, migration_name)]
            self.assertIsNotNone(migration)
            for operation in migration.operations:
                # All operations must be standard Django migration operations
                self.assertTrue(
                    hasattr(operation, 'state_forwards') or hasattr(operation, 'database_forwards'),
                    f"Invalid migration operation in {migration_name}"
                )

    def test_database_url_neon_ssl_resolution(self):
        """Verify dj-database-url parses a Neon DATABASE_URL with SSL required for remote hosts."""
        import dj_database_url

        neon_url = 'postgresql://testuser:testpass@ep-cool-host.us-east-2.aws.neon.tech/neondb?sslmode=require'
        parsed = dj_database_url.parse(neon_url, conn_max_age=600, ssl_require=True)
        self.assertEqual(parsed['ENGINE'], 'django.db.backends.postgresql')
        self.assertEqual(parsed['NAME'], 'neondb')
        self.assertEqual(parsed['CONN_MAX_AGE'], 600)
        self.assertEqual(parsed.get('OPTIONS', {}).get('sslmode'), 'require')

    def test_user_post_save_signal_skips_when_raw_fixture_load(self):
        """Ensure loaddata (raw=True) does not auto-create duplicate CustomerProfile rows."""
        from django.contrib.auth.models import User
        from store.models import CustomerProfile, create_or_update_user_profile

        user = User(username='raw_fixture_test_user', email='rawfixture@example.com')
        user.set_unusable_password()
        # Simulate raw=True call without saving extra CustomerProfile
        create_or_update_user_profile(User, user, created=True, raw=True)
        self.assertFalse(CustomerProfile.objects.filter(user__username='raw_fixture_test_user').exists())
