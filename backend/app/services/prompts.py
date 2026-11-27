"""
System prompt GymBot — SATU sumber.

Kepribadian (cara bicara + batas topik) hanya ditulis di blok SYSTEM pada
ai/Modelfile. Backend membaca blok itu lalu menambahkan data gym + aturan
pemakaian data. Ini perlu karena system prompt yang dikirim di request API
Ollama MENGGANTIKAN SYSTEM bawaan Modelfile, bukan menambahkannya.
"""

import re
from functools import lru_cache

from app.config import get_settings
from app.data import GymData, get_data

_SYSTEM_BLOCK = re.compile(r'^SYSTEM\s+"""(.*?)"""', re.DOTALL | re.MULTILINE)


@lru_cache
def load_persona() -> str:
    """Ambil isi blok SYSTEM \"\"\"...\"\"\" dari ai/Modelfile."""
    path = get_settings().modelfile_path
    try:
        isi = path.read_text(encoding="utf-8")
    except FileNotFoundError as e:
        raise FileNotFoundError(
            f"Modelfile tidak ditemukan di {path}. Atur MODELFILE_PATH di backend/.env."
        ) from e
    m = _SYSTEM_BLOCK.search(isi)
    if not m:
        raise ValueError(f'Blok SYSTEM """...""" tidak ditemukan di {path}')
    return m.group(1).strip()


def build_training_context(data: GymData) -> str:
    """Ringkasan program & makanan yang selalu dikirim ke model."""
    program_lines = []
    for nama, p in data.programs.items():
        program_lines.append(
            f"- {nama}: {p['deskripsi']} "
            f"(protein {p['protein_per_kg']}g/kg, "
            f"kalori {'surplus' if p['kalori_multiplier'] > 1 else 'defisit'} "
            f"{abs(round((p['kalori_multiplier'] - 1) * 100))}%, "
            f"{p['meals_per_day']}x makan/hari)"
        )

    kategori_summary: dict[str, list[str]] = {}
    for nama, f in data.foods.items():
        kategori_summary.setdefault(f["kategori"], []).append(nama.replace("_", " "))
    makanan_lines = [f"- {kat.title()}: {', '.join(items)}" for kat, items in kategori_summary.items()]

    return f"""
=== DATA TRAINING GYM ASSISTANT ===

PROGRAM YANG TERSEDIA:
{chr(10).join(program_lines)}

DATABASE MAKANAN:
{chr(10).join(makanan_lines)}

PENGETAHUAN UMUM GYM:
- Kebutuhan protein: 1.6-2.6 g/kg berat badan tergantung program
- TDEE dihitung dari BMR x tingkat aktivitas (rumus Mifflin-St Jeor)
- Bulking = surplus kalori + latihan beban progresif
- Cutting = defisit kalori + protein tinggi + kardio
- Diet body contest = defisit terkontrol + protein sangat tinggi + kardio rutin
- Bulking contest prep = surplus kecil + protein tinggi + kardio 2x seminggu (lean bulk)
- Rest day minimal 1x seminggu untuk pemulihan otot
- Karbo kompleks 1-2 jam sebelum latihan untuk energi optimal
- Whey protein & creatine adalah suplemen yang terbukti ilmiah efektif
=================================
"""


ATURAN_DATA = """
ATURAN PEMAKAIAN DATA:
- Gunakan data di atas sebagai referensi utama
- Kalau ditanya program spesifik, sebutkan detail protein, kalori, dan split latihannya
- Kalau ditanya makanan spesifik, sebutkan nilai gizinya
- Kalau tidak ada datanya, jujur bilang belum ada di database
"""


def build_system_prompt() -> str:
    """Persona (dari Modelfile) + data gym + aturan pemakaian data."""
    return f"{load_persona()}\n{build_training_context(get_data())}\n{ATURAN_DATA}"
