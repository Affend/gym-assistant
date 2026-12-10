"""
Prompt Buddy.

Kepribadian (cara bicara + batas topik) hanya ditulis di blok SYSTEM pada
ai/Modelfile. Backend membaca blok itu lalu menambahkan pengetahuan gym,
profil user, dan catatan yang relevan. Ini perlu karena system prompt yang
dikirim lewat API Ollama MENGGANTIKAN SYSTEM bawaan Modelfile.

Susunan pesan ke model:
  1. system    : persona + pengetahuan + profil user + fakta relevan
                 + contoh gaya jawaban (baris "fewshot": true di training_data.jsonl)
  2. riwayat   : pesan-pesan terakhir di percakapan ini
  3. user      : pertanyaan sekarang (tanpa tambahan apa pun)

Contoh gaya jawaban sengaja ditaruh di system, bukan sebagai giliran chat:
kalau dikirim sebagai obrolan, model mengira itu percakapan sebelumnya lalu
menjawab "Sekali lagi..." / "Maaf lagi...".

Catatan: model kecil (3B) cenderung mengulang kalimat aturan ke dalam jawaban
("...bilang belum ada di database"). Karena itu data diletakkan di system
prompt sebagai "pengetahuanmu sendiri", bukan ditempel ke pertanyaan user,
dan aturannya ditulis sesedikit mungkin.
"""

import json
import re
from functools import lru_cache

from app.config import get_settings
from app.data import GymData, get_data
from app.services import leveling as lv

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


@lru_cache
def load_fewshot() -> tuple[dict, ...]:
    """Pasangan tanya-jawab bertanda "fewshot": true di training_data.jsonl."""
    path = get_settings().training_data_path
    if not path.exists():
        return ()
    pesan: list[dict] = []
    for baris in path.read_text(encoding="utf-8").splitlines():
        if not baris.strip():
            continue
        contoh = json.loads(baris)
        if contoh.get("fewshot"):
            pesan.extend({"role": m["role"], "content": m["content"]} for m in contoh["messages"])
    return tuple(pesan)


def build_knowledge_summary(data: GymData) -> str:
    """Ringkasan program & makanan yang selalu dikirim ke model."""
    program_lines = []
    for nama, p in data.programs.items():
        arah = "surplus" if p["kalori_multiplier"] > 1 else "defisit"
        persen = abs(round((p["kalori_multiplier"] - 1) * 100))
        program_lines.append(
            f"- {nama}: {p['deskripsi']} (kalori {arah} {persen}% dari TDEE, "
            f"protein {p['protein_per_kg']} g/kg, {p['meals_per_day']}x makan/hari)"
        )

    per_kategori: dict[str, list[str]] = {}
    for nama, f in data.foods.items():
        per_kategori.setdefault(f["kategori"], []).append(nama.replace("_", " "))
    makanan_lines = [f"- {kat.title()}: {', '.join(items)}" for kat, items in per_kategori.items()]

    return "\n".join([
        "Program latihan yang kamu kenal:",
        *program_lines,
        "",
        "Makanan yang kamu tahu nilai gizinya:",
        *makanan_lines,
        "",
        "Pegangan umum: protein 1.6-2.6 g/kg tergantung program; TDEE = BMR (Mifflin-St Jeor) x aktivitas; "
        "rest day minimal 1x seminggu; karbo kompleks 1-2 jam sebelum latihan; "
        "whey dan creatine suplemen yang terbukti, tapi tidak wajib.",
    ])


def build_aturan_aplikasi() -> str:
    """Cara kerja leveling di aplikasi, supaya Buddy tidak mengarang aturan. Angka dari leveling.py."""
    # Model kecil mudah salah fokus: sumber XP ditaruh paling atas, urut dari yang terbesar.
    return "\n".join([
        "Cara naik level = kumpulkan XP:",
        f"- Daily quest selesai: +{lv.XP_DAILY} XP, plus bonus streak +{lv.XP_STREAK_PER_HARI} per hari "
        f"(maks +{lv.MAKS_BONUS_STREAK}). Ini sumber XP terbesar, jadi selesaikan tiap hari.",
        f"- Catat set latihan: +{lv.XP_PER_SET} XP per set (maks {lv.MAKS_SET_BER_XP_PER_HARI} set per hari).",
        f"- Selesaikan sesi latihan (minimal {lv.MIN_SET_SESI} set): +{lv.XP_SESI} XP.",
        f"- Rekor pribadi baru di suatu gerakan: +{lv.XP_PR} XP.",
        f"- Quest penalti (muncul kalau kemarin bolong): +{lv.XP_PENALTI} XP dan streak pulih.",
        f"- Lulus Ujian Rank: +{lv.XP_UJIAN_RANK} XP.",
        "Rank (E, D, C, B, A, S) membatasi level: Rank E paling tinggi Level 10, Rank D Level 20. "
        "Begitu mentok di batas itu, ikut Ujian Rank untuk naik rank. Rank lebih tinggi = set per gerakan lebih banyak.",
    ])


def _format_contoh(fewshot: tuple[dict, ...]) -> str:
    baris = []
    for m in fewshot:
        label = "Teman" if m["role"] == "user" else "Buddy"
        baris.append(f"{label}: {m['content']}")
    return "\n".join(baris)


# Halaman aplikasi yang sedang dibuka user → kalimat konteks untuk Buddy.
HALAMAN = {
    "status": "Status Window-nya: level, XP, rank, atribut (STR/END/VIT/DISC), dan streak.",
    "quest": "Quest Board: daily quest, quest penalti, dan Ujian Rank.",
    "latihan": "halaman Latihan, tempat dia mencatat set latihannya (rep, beban, atau durasi).",
    "jadwal": "jadwal latihan mingguannya (Senin–Minggu) sesuai program.",
    "gerakan": "Katalog Gerakan: daftar gerakan gym beserta alat, otot yang bekerja (perkiraan persen), dan tekniknya.",
    "profil": "halaman Profil: data tubuh, IMT, catatan berat, fokus latihan (program) beserta perkembangannya, "
              "dan tempat mengganti fokus.",
    "awakening": "kalibrasi awal (Awakening): isi data tubuh, pilih program, lalu tes push-up dan plank "
                 "yang dihitung pakai kamera.",
}


def build_system_prompt(
    user_context: str | None = None,
    catatan: str | None = None,
    halaman: str | None = None,
    jadwal: str | None = None,
) -> str:
    bagian = [
        load_persona(),
        "Semua informasi di bawah ini adalah pengetahuanmu sendiri. Pakai angkanya persis, "
        "seperti teman yang sudah hafal. Kalau angkanya tidak ada di sini, bilang kamu kurang yakin.",
        "### PENGETAHUAN GYM\n" + build_knowledge_summary(get_data()),
        "### CARA KERJA APLIKASI GYM ASSISTANT\n" + build_aturan_aplikasi(),
    ]
    if user_context:
        bagian.append("### TENTANG TEMAN NGOBROLMU\n" + user_context)
    if halaman in HALAMAN:
        bagian.append(f"### YANG SEDANG DIA BUKA DI APLIKASI\nDia sedang membuka {HALAMAN[halaman]}")
    if jadwal:
        bagian.append("### JADWAL LATIHAN MILIKNYA (SENIN SAMPAI MINGGU)\n" + jadwal)
    if catatan:
        bagian.append("### FAKTA YANG PALING NYAMBUNG DENGAN PERTANYAANNYA\n" + catatan)
    contoh = load_fewshot()
    if contoh:
        # Ditaruh di system (bukan sebagai riwayat chat) supaya model tidak mengira
        # contoh ini obrolan sebelumnya ("Sekali lagi...").
        bagian.append("### CONTOH GAYA JAWABANMU (bukan obrolan sebelumnya)\n" + _format_contoh(contoh))
    # Diulang di paling akhir: model 7B "suka membantu" dan tetap memberi kode/fakta di luar topik
    # kalau batas topik hanya disebut di awal prompt yang panjang.
    bagian.append(PENGINGAT_TOPIK)
    return "\n\n".join(bagian)


PENGINGAT_TOPIK = (
    "### PENGINGAT\nKalau pertanyaannya di luar gym, nutrisi, olahraga, dan kesehatan tubuh "
    "(mis. politik, tokoh, coding, resep biasa), tolak santai saja — jangan kasih jawabannya, "
    "kodenya, resepnya, atau fakta apa pun soal itu."
)


def build_messages(
    pertanyaan: str,
    *,
    catatan: str | None = None,
    user_context: str | None = None,
    riwayat: list[dict] | None = None,
    halaman: str | None = None,
    jadwal: str | None = None,
) -> list[dict]:
    return [
        {"role": "system", "content": build_system_prompt(user_context, catatan, halaman, jadwal)},
        *(riwayat or []),
        {"role": "user", "content": pertanyaan},
    ]
