"""Baca data referensi gym dari Postgres ke bentuk dict yang sama dengan seed_data.py."""

from decimal import Decimal

from sqlalchemy import Engine, text
from sqlalchemy.exc import OperationalError, ProgrammingError

from app.data import GymData


class DataLoadError(RuntimeError):
    pass


def _num(v):
    """NUMERIC Postgres → int kalau bulat (31), float kalau tidak (3.6)."""
    if isinstance(v, Decimal):
        return int(v) if v == v.to_integral_value() else float(v)
    return v


def load_from_database(engine: Engine) -> GymData:
    try:
        with engine.connect() as conn:
            foods = {
                r.key_name: {
                    "kategori": r.kategori,
                    "protein": _num(r.protein),
                    "karbo": _num(r.karbo),
                    "lemak": _num(r.lemak),
                    "kalori": r.kalori,
                    "unit": r.unit,
                }
                for r in conn.execute(text(
                    "SELECT key_name, kategori, protein, karbo, lemak, kalori, unit "
                    "FROM foods ORDER BY id"
                ))
            }

            exercises: dict[str, list[dict]] = {}
            for r in conn.execute(text(
                "SELECT kategori, nama, jml_set, rep, teknik, alat, otot, utama FROM exercises ORDER BY id"
            )):
                exercises.setdefault(r.kategori, []).append({
                    "nama": r.nama, "set": r.jml_set, "rep": r.rep, "teknik": r.teknik,
                    "alat": r.alat, "otot": r.otot, "utama": r.utama,
                })

            programs = {
                r.key_name: {
                    "deskripsi": r.deskripsi,
                    "alias": list(r.alias),
                    "kalori_multiplier": _num(r.kalori_multiplier),
                    "protein_per_kg": _num(r.protein_per_kg),
                    "karbo_persen": _num(r.karbo_persen),
                    "lemak_persen": _num(r.lemak_persen),
                    "meals_per_day": r.meals_per_day,
                    "split_latihan": list(r.split_latihan),
                }
                for r in conn.execute(text("""
                    SELECT p.key_name, p.deskripsi, p.kalori_multiplier, p.protein_per_kg,
                           p.karbo_persen, p.lemak_persen, p.meals_per_day, p.split_latihan,
                           COALESCE(array_agg(a.alias ORDER BY a.id)
                                    FILTER (WHERE a.alias IS NOT NULL), '{}') AS alias
                    FROM programs p
                    LEFT JOIN program_aliases a ON a.program_id = p.id
                    GROUP BY p.id
                    ORDER BY p.id
                """))
            }

            faq = [
                {"tags": list(r.tags), "jawaban": r.jawaban}
                for r in conn.execute(text("SELECT tags, jawaban FROM faq_data ORDER BY id"))
            ]
    except ProgrammingError as e:
        raise DataLoadError(
            "Tabel atau kolom data gym belum lengkap di database (belum di-setup, atau ada migrasi baru "
            "yang belum dijalankan). Jalankan dulu dari folder backend:\n"
            "    python -m scripts.init_db\n"
            f"(detail: {e.orig})"
        ) from e
    except OperationalError as e:
        raise DataLoadError(
            "Tidak bisa konek ke database. Cek DATABASE_URL di backend/.env "
            "(pakai Session pooler Supabase), password, dan koneksi internet.\n"
            f"(detail: {e.orig})"
        ) from e

    if not foods or not programs:
        raise DataLoadError(
            "Tabel data gym masih kosong. Isi dengan: python -m scripts.init_db"
        )

    return GymData(foods=foods, exercises=exercises, programs=programs, faq=faq, source="database")
