"""
MEN'S CHOICE — Safe SQLite Data Export Helper for Neon PostgreSQL Migration

Exports all existing auth.user and store records from local backend/db.sqlite3
into a UTF-8 JSON fixture (`sqlite_data_export.json`, gitignored) so they can be
imported into Neon PostgreSQL after running migrations.

Usage (from backend/ directory):
    python export_sqlite_data.py
"""

import os
import subprocess
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
OUTPUT_FILE = BASE_DIR / 'sqlite_data_export.json'


def main():
    sqlite_file = BASE_DIR / 'db.sqlite3'
    if not sqlite_file.exists():
        print(f"ERROR: SQLite database not found at {sqlite_file}")
        sys.exit(1)

    env = os.environ.copy()
    env['PYTHONUTF8'] = '1'
    env['PYTHONDONTWRITEBYTECODE'] = '1'
    # Force SQLite regardless of outer shell DATABASE_URL during export
    env.pop('DATABASE_URL', None)
    env.pop('DB_ENGINE', None)

    cmd = [
        sys.executable,
        '-X',
        'utf8',
        'manage.py',
        'dumpdata',
        'auth.user',
        'store',
        '--natural-foreign',
        '--natural-primary',
        '--indent',
        '2',
        '-o',
        str(OUTPUT_FILE),
    ]

    print("Exporting SQLite data (auth.user + store) to gitignored UTF-8 JSON...")
    result = subprocess.run(cmd, cwd=str(BASE_DIR), env=env)
    if result.returncode != 0:
        print("ERROR: Export failed.")
        sys.exit(result.returncode)

    size_kb = OUTPUT_FILE.stat().st_size / 1024
    print(f"SUCCESS: Exported {size_kb:.1f} KB to {OUTPUT_FILE.name}")
    print("Keep this file local and DO NOT commit it to Git (already gitignored).")


if __name__ == '__main__':
    main()
