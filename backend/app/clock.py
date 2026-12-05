"""
Satu-satunya sumber "waktu sekarang" untuk logika game (quest, streak, XP harian).

Selalu panggil lewat modul — `clock.sekarang()` — bukan `from app.clock import sekarang`,
supaya tes bisa memajukan jam dengan monkeypatch.
"""

from datetime import UTC, datetime


def sekarang() -> datetime:
    return datetime.now(UTC)
