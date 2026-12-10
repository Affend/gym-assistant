"""
Logika gym: pencarian program/FAQ/makanan dan generator jadwal mingguan.
Semua data diambil dari get_data() (database, atau seed kalau offline).
"""

import random
import re

from app.data import gerakan_utama, get_data

HARI_LIST = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]


# =========================================================================
# PENCARIAN
# =========================================================================

def cari_program(query: str) -> list:
    """
    Cari program yang relevan berdasarkan alias & nama program.
    Alias yang lebih panjang dapat skor lebih tinggi supaya "diet body contest"
    lebih prioritas dari sekadar "diet". Return list nama program, paling relevan dulu.
    """
    q = query.lower()
    hasil = []

    for nama, data in get_data().programs.items():
        skor = 0
        for alias in data.get("alias", []):
            if alias in q:
                skor += len(alias)
        if nama in q or nama.replace("_", " ") in q:
            skor += len(nama)
        if skor > 0:
            hasil.append((skor, nama))

    hasil.sort(key=lambda x: x[0], reverse=True)
    return [nama for _, nama in hasil]


def cari_faq(query: str, top_n: int = 3) -> list:
    """Cari FAQ relevan; tag yang lebih panjang = lebih spesifik = skor lebih tinggi."""
    q = query.lower()
    hasil_skor = []

    for entri in get_data().faq:
        skor = sum(len(tag) for tag in entri["tags"] if tag in q)
        if skor > 0:
            hasil_skor.append((skor, entri["jawaban"]))

    hasil_skor.sort(key=lambda x: x[0], reverse=True)
    return [j for _, j in hasil_skor[:top_n]]


def _pola_gerakan(nama: str) -> re.Pattern:
    """"Push Up" → cocok dengan "push up", "push-up", "pushup", "push ups"; "Lunges" → juga "lunge".
    Kata "machine" di akhir boleh tidak disebut ("chest press" = Chest Press Machine)."""
    kata = nama.lower().split()
    akhir = ""
    if len(kata) > 1 and kata[-1] == "machine":
        kata, akhir = kata[:-1], r"(?:[\s-]*machines?)?"
    pola = r"[\s-]*".join(re.escape(k.removesuffix("s")) + "s?" for k in kata)
    return re.compile(r"\b" + pola + akhir + r"\b")


def cari_gerakan(query: str, top_n: int = 2) -> list[tuple[str, dict]]:
    """Gerakan yang namanya disebut di pertanyaan → [(kategori, gerakan)], nama terpanjang dulu
    supaya "incline dumbbell press" tidak kalah dari gerakan lain yang lebih umum.
    Nama yang cuma bagian dari nama lain yang disebut ("squat" di "goblet squat") dibuang."""
    q = query.lower()
    cocok = []  # (kategori, gerakan, [posisi tiap kali namanya disebut])
    for kat, daftar in get_data().exercises.items():
        for e in daftar:
            if posisi := [m.span() for m in _pola_gerakan(e["nama"]).finditer(q)]:
                cocok.append((kat, e, posisi))
    semua_posisi = [p for _, _, posisi in cocok for p in posisi]

    def berdiri_sendiri(awal: int, akhir: int) -> bool:
        return not any(a <= awal and akhir <= b and (b - a) > (akhir - awal) for a, b in semua_posisi)

    hasil = [(kat, e) for kat, e, posisi in cocok if any(berdiri_sendiri(*p) for p in posisi)]
    hasil.sort(key=lambda x: len(x[1]["nama"]), reverse=True)
    return hasil[:top_n]


def cari_makanan_relevan(query: str, top_n: int = 5) -> list:
    """Cari makanan yang namanya relevan dengan query."""
    q = query.lower().replace(" ", "_")
    hasil = [(nama, data) for nama, data in get_data().foods.items() if nama in q or q in nama]
    return hasil[:top_n]


# =========================================================================
# GENERATOR JADWAL
# =========================================================================

def hitung_tdee(berat_badan_kg, tinggi_cm=170, usia=22, jenis_kelamin="pria", aktivitas=1.55):
    """TDEE = BMR (Mifflin-St Jeor) x faktor aktivitas."""
    if jenis_kelamin == "pria":
        bmr = 10 * berat_badan_kg + 6.25 * tinggi_cm - 5 * usia + 5
    else:
        bmr = 10 * berat_badan_kg + 6.25 * tinggi_cm - 5 * usia - 161
    return bmr * aktivitas


def _pilih_makanan(kategori, n=1, exclude=None):
    foods = get_data().foods
    exclude = exclude or []
    pool = [k for k, v in foods.items() if v["kategori"] == kategori and k not in exclude]
    if not pool:
        pool = [k for k, v in foods.items() if v["kategori"] == kategori]
    return random.sample(pool, min(n, len(pool)))


def _generate_menu_harian(target_kalori, target_protein, meals_per_day):
    menu = []
    for i in range(meals_per_day):
        komponen = [
            random.choice(_pilih_makanan("protein")),
            random.choice(_pilih_makanan("karbo")),
            random.choice(_pilih_makanan("sayur")),
        ]
        if i % 2 == 0:
            komponen.append(random.choice(_pilih_makanan("lemak")))
        menu.append({
            "waktu_makan": f"Makan ke-{i + 1}",
            "menu": komponen,
            "estimasi_kalori": round(target_kalori / meals_per_day),
            "estimasi_protein_g": round(target_protein / meals_per_day),
        })
    return menu


def generate_weekly_schedule(program, berat_badan_kg, tinggi_cm=170, usia=22,
                             jenis_kelamin="pria", aktivitas=1.55, seed=None):
    data = get_data()
    if program not in data.programs:
        raise ValueError(f"Program '{program}' tidak ditemukan. Pilihan: {list(data.programs.keys())}")
    if seed is not None:
        random.seed(seed)
    p = data.programs[program]
    tdee = hitung_tdee(berat_badan_kg, tinggi_cm, usia, jenis_kelamin, aktivitas)
    target_kalori = round(tdee * p["kalori_multiplier"])
    target_protein = round(berat_badan_kg * p["protein_per_kg"])
    jadwal = {}
    for idx, hari in enumerate(HARI_LIST):
        grup = p["split_latihan"][idx]
        jadwal[hari] = {
            "latihan": {"jenis": grup or "Rest Day", "detail": gerakan_utama(data.exercises.get(grup, []))},
            "menu_makan": _generate_menu_harian(target_kalori, target_protein, p["meals_per_day"]),
            "target_kalori_harian": target_kalori,
            "target_protein_harian_g": target_protein,
        }
    return {
        "program": program,
        "deskripsi_program": p["deskripsi"],
        "tdee_estimasi": round(tdee),
        "target_kalori_harian": target_kalori,
        "target_protein_harian_g": target_protein,
        "jadwal_mingguan": jadwal,
    }


def print_jadwal(hasil):
    print("=" * 70)
    print(f"PROGRAM: {hasil['program'].upper()}")
    print(f"Deskripsi : {hasil['deskripsi_program']}")
    print(f"TDEE Estimasi      : {hasil['tdee_estimasi']} kkal")
    print(f"Target Kalori/Hari : {hasil['target_kalori_harian']} kkal")
    print(f"Target Protein/Hari: {hasil['target_protein_harian_g']} g")
    print("=" * 70)
    for hari, isi in hasil["jadwal_mingguan"].items():
        print(f"\n--- {hari} ---")
        print(f"Latihan: {isi['latihan']['jenis']}")
        for ex in isi["latihan"]["detail"]:
            print(f"   - {ex['nama']}: {ex['set']} set x {ex['rep']}")
        print("Menu Makan:")
        for m in isi["menu_makan"]:
            print(f"   {m['waktu_makan']}: {', '.join(m['menu'])} (~{m['estimasi_kalori']} kkal)")
