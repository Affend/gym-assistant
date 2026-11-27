"""
=========================================================================
 INIT DATABASE — buat tabel referensi gym + isi data awal
=========================================================================
CARA PAKAI (dari folder backend, setelah DATABASE_URL diisi di .env):
    python -m scripts.init_db

Aman dijalankan berulang kali:
  - Tabel dibuat hanya kalau belum ada (database/schema.sql)
  - Seed hanya MENAMBAHKAN entri yang belum ada di database
  - Data yang sudah ada di database tidak pernah ditimpa atau dihapus
=========================================================================
"""

from sqlalchemy import text

from app.config import ROOT_DIR
from app.data import seed_data
from app.db import DatabaseNotConfigured, get_engine

SCHEMA_FILE = ROOT_DIR / "database" / "schema.sql"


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

    ada = {(r.kategori, r.nama) for r in conn.execute(text("SELECT kategori, nama FROM exercises"))}
    hasil["exercises"] = _insert_missing(
        conn,
        "INSERT INTO exercises (kategori, nama, jml_set, rep) VALUES (:kategori, :nama, :jml_set, :rep)",
        [
            {"kategori": kat, "nama": e["nama"], "jml_set": e["set"], "rep": e["rep"]}
            for kat, daftar in seed_data.EXERCISES.items()
            for e in daftar
            if (kat, e["nama"]) not in ada
        ],
    )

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

    print(f"Menjalankan {SCHEMA_FILE.relative_to(ROOT_DIR)} ...")
    with engine.begin() as conn:  # satu transaksi: gagal di tengah = tidak ada yang tersimpan
        conn.exec_driver_sql(SCHEMA_FILE.read_text(encoding="utf-8"))
        hasil = seed(conn)

    print("Seed selesai (baris baru yang ditambahkan):")
    for tabel, n in hasil.items():
        print(f"  {tabel:<16} +{n}")
    if not any(hasil.values()):
        print("Semua data seed sudah ada — tidak ada yang ditambahkan.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
