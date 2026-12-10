"""
Data referensi gym (makanan, latihan, program, FAQ).

Sumber data:
  - DATABASE_URL terisi  → dibaca dari Postgres/Supabase
  - DATABASE_URL kosong  → cadangan offline dari seed_data.py

Data ini kecil, jadi dimuat sekali ke memori saat aplikasi start.
"""

import logging
from dataclasses import dataclass

from app.config import get_settings

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class GymData:
    foods: dict[str, dict]
    exercises: dict[str, list[dict]]
    programs: dict[str, dict]
    faq: list[dict]
    source: str  # "database" atau "seed"


_data: GymData | None = None


def otot_list(otot: dict[str, int]) -> list[dict]:
    """{"dada": 55, ...} → [{"otot": "dada", "persen": 55}, ...] (bentuk kolom exercises.otot)."""
    return [{"otot": k, "persen": v} for k, v in otot.items()]


def gerakan_utama(daftar: list[dict]) -> list[dict]:
    """Hanya gerakan program default (jadwal & daily quest), tanpa variasi katalog."""
    return [e for e in daftar if e.get("utama", True)]


def _from_seed() -> GymData:
    from app.data import seed_data

    def lengkapi(e: dict, utama: bool) -> dict:
        alat, otot = seed_data.DETAIL.get(e["nama"], (None, None))
        return {
            **e,
            "teknik": seed_data.TEKNIK.get(e["nama"]),
            "alat": alat,
            "otot": otot_list(otot) if otot else None,
            "utama": utama,
        }

    exercises: dict[str, list[dict]] = {}
    for sumber, utama in ((seed_data.EXERCISES, True), (seed_data.EXERCISES_TAMBAHAN, False)):
        for kat, daftar in sumber.items():
            exercises.setdefault(kat, []).extend(lengkapi(e, utama) for e in daftar)

    return GymData(
        foods=seed_data.FOODS,
        # Bentuknya disamakan dengan hasil repository.py (teknik, alat, otot, utama ikut di tiap gerakan).
        exercises=exercises,
        programs=seed_data.PROGRAMS,
        faq=seed_data.FAQ_DATA,
        source="seed",
    )


def load_data() -> GymData:
    """Muat (ulang) data dari database, atau dari seed kalau DATABASE_URL kosong."""
    global _data
    if get_settings().database_url:
        from app.data.repository import load_from_database
        from app.db import get_engine

        _data = load_from_database(get_engine())
    else:
        log.warning("DATABASE_URL kosong — memakai data seed offline.")
        _data = _from_seed()
    return _data


def get_data() -> GymData:
    return _data if _data is not None else load_data()
