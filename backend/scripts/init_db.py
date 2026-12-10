"""
=========================================================================
 INIT DATABASE — jalankan migrasi + isi data awal
=========================================================================
CARA PAKAI (dari folder backend, setelah DATABASE_URL diisi di .env):
    python -m scripts.init_db

Aman dijalankan berulang kali:
  - Migrasi Alembic dijalankan sampai versi terbaru (alembic upgrade head)
  - Seed hanya MENAMBAHKAN entri yang belum ada di database
  - Data yang sudah ada di database tidak pernah ditimpa atau dihapus
=========================================================================
"""

import json

from alembic import command
from alembic.config import Config
from sqlalchemy import text

from app.config import BACKEND_DIR
from app.data import otot_list, seed_data
from app.db import DatabaseNotConfigured, get_engine


def _insert_missing(conn, sql: str, rows: list[dict]) -> int:
    if rows:
        conn.execute(text(sql), rows)
    return len(rows)


def seed(conn) -> dict[str, int]:
    hasil = {}

    ada = set(conn.execute(text("SELECT key_name FROM foods")).scalars())
    hasil["foods"] = _insert_missing(
        conn,
        "INSERT INTO foods (key_name, kategori, protein, karbo, lemak, kalori, unit) "
        "VALUES (:key_name, :kategori, :protein, :karbo, :lemak, :kalori, :unit)",
        [{"key_name": k, **v} for k, v in seed_data.FOODS.items() if k not in ada],
    )

    semua_gerakan = [
        (kat, e, utama)
        for sumber, utama in ((seed_data.EXERCISES, True), (seed_data.EXERCISES_TAMBAHAN, False))
        for kat, daftar in sumber.items()
        for e in daftar
    ]
    ada = {(r.kategori, r.nama) for r in conn.execute(text("SELECT kategori, nama FROM exercises"))}
    hasil["exercises"] = _insert_missing(
        conn,
        "INSERT INTO exercises (kategori, nama, jml_set, rep, utama) VALUES (:kategori, :nama, :jml_set, :rep, :utama)",
        [
            {"kategori": kat, "nama": e["nama"], "jml_set": e["set"], "rep": e["rep"], "utama": utama}
            for kat, e, utama in semua_gerakan
            if (kat, e["nama"]) not in ada
        ],
    )

    # Teknik, alat, dan otot hanya diisi kalau masih kosong — yang sudah diedit di database tidak ditimpa.
    kolom = {
        "teknik": lambda nama: seed_data.TEKNIK.get(nama),
        "alat": lambda nama: seed_data.DETAIL[nama][0] if nama in seed_data.DETAIL else None,
        "otot": lambda nama: json.dumps(otot_list(seed_data.DETAIL[nama][1])) if nama in seed_data.DETAIL else None,
    }
    for nama_kolom, nilai_untuk in kolom.items():
        kosong = {
            (r.kategori, r.nama)
            for r in conn.execute(text(f"SELECT kategori, nama FROM exercises WHERE {nama_kolom} IS NULL"))
        }
        isi = [
            {"kategori": kat, "nama": e["nama"], "nilai": nilai_untuk(e["nama"])}
            for kat, e, _ in semua_gerakan
            if (kat, e["nama"]) in kosong and nilai_untuk(e["nama"]) is not None
        ]
        if isi:
            nilai = "CAST(:nilai AS jsonb)" if nama_kolom == "otot" else ":nilai"
            conn.execute(
                text(f"UPDATE exercises SET {nama_kolom} = {nilai} "
                     f"WHERE kategori = :kategori AND nama = :nama AND {nama_kolom} IS NULL"),
                isi,
            )
        hasil[f"{nama_kolom} gerakan"] = len(isi)

    ada = set(conn.execute(text("SELECT key_name FROM programs")).scalars())
    hasil["programs"] = _insert_missing(
        conn,
        "INSERT INTO programs (key_name, deskripsi, kalori_multiplier, protein_per_kg, "
        "karbo_persen, lemak_persen, meals_per_day, split_latihan) "
        "VALUES (:key_name, :deskripsi, :kalori_multiplier, :protein_per_kg, "
        ":karbo_persen, :lemak_persen, :meals_per_day, :split_latihan)",
        [
            {
                "key_name": k,
                "deskripsi": p["deskripsi"],
                "kalori_multiplier": p["kalori_multiplier"],
                "protein_per_kg": p["protein_per_kg"],
                "karbo_persen": p["karbo_persen"],
                "lemak_persen": p["lemak_persen"],
                "meals_per_day": p["meals_per_day"],
                "split_latihan": p["split_latihan"],
            }
            for k, p in seed_data.PROGRAMS.items()
            if k not in ada
        ],
    )

    program_id = {r.key_name: r.id for r in conn.execute(text("SELECT key_name, id FROM programs"))}
    ada = {(r.program_id, r.alias) for r in conn.execute(text("SELECT program_id, alias FROM program_aliases"))}
    hasil["program_aliases"] = _insert_missing(
        conn,
        "INSERT INTO program_aliases (program_id, alias) VALUES (:program_id, :alias)",
        [
            {"program_id": program_id[k], "alias": alias}
            for k, p in seed_data.PROGRAMS.items()
            if k in program_id
            for alias in p.get("alias", [])
            if (program_id[k], alias) not in ada
        ],
    )

    # FAQ tidak punya key; dianggap sama kalau daftar tag-nya sama.
    ada = {tuple(tags) for tags in conn.execute(text("SELECT tags FROM faq_data")).scalars()}
    hasil["faq_data"] = _insert_missing(
        conn,
        "INSERT INTO faq_data (jawaban, tags) VALUES (:jawaban, :tags)",
        [
            {"jawaban": f["jawaban"], "tags": f["tags"]}
            for f in seed_data.FAQ_DATA
            if tuple(f["tags"]) not in ada
        ],
    )

    return hasil


def main() -> int:
    try:
        engine = get_engine()
    except DatabaseNotConfigured as e:
        print(f"ERROR: {e}")
        return 1

    print("Menjalankan migrasi database (alembic upgrade head) ...")
    command.upgrade(Config(BACKEND_DIR / "alembic.ini"), "head")

    with engine.begin() as conn:  # satu transaksi: gagal di tengah = tidak ada yang tersimpan
        hasil = seed(conn)

    print("Seed selesai (data yang ditambahkan):")
    for tabel, n in hasil.items():
        print(f"  {tabel:<16} +{n}")
    if not any(hasil.values()):
        print("Semua data seed sudah ada — tidak ada yang ditambahkan.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
