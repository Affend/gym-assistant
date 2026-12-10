"""
Fokus latihan (program): cocok tidaknya program dengan IMT user, dan penilaian progres program
yang sedang dipakai — ditunjukkan dulu sebelum user mengganti fokus.

IMT memakai kategori Kemenkes RI, ditambah zona "ramping" (18,5–19,9) di batas bawah berat normal:
di zona itu program defisit kalori (cutting/diet) sudah tidak disarankan.
Semua angka di sini perkiraan umum untuk dewasa, bukan diagnosis medis.
"""

from dataclasses import dataclass
from datetime import date
from typing import Literal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import BodyMeasurement, Program, User, UserQuest, WorkoutSession, WorkoutSet
from app.services.profile import awal_hari, hari_ini, ringkas_profil, tanggal_lokal

NAMA_PROGRAM = {
    "bulking": "Bulking",
    "cutting": "Cutting",
    "diet_extreme": "Diet Ekstrem",
    "diet_body_contest": "Body Contest",
    "bulking_contest_prep": "Bulking + Contest Prep",
}
# Urutan saran program pengganti kalau sama-sama cocok (yang lebih moderat dulu).
PRIORITAS = ["cutting", "bulking", "bulking_contest_prep", "diet_body_contest", "diet_extreme"]

IMT_RAMPING = 20.0       # di bawah ini: defisit kalori tidak disarankan, bulking disarankan
IMT_NORMAL_MIN = 18.5
IMT_NORMAL_MAX = 25.0
IMT_GEMUK_MAX = 27.0
IMT_ATAS_TENGAH = 23.0   # surplus besar mulai perlu hati-hati
MULTIPLIER_AGRESIF = 0.7  # defisit > 30%: hanya untuk berat berlebih

Tingkat = Literal["disarankan", "cocok", "perhatian", "tidak_disarankan"]
Arah = Literal["turun", "naik", "jaga"]
_PERINGKAT: dict[str, int] = {"disarankan": 0, "cocok": 1, "perhatian": 2, "tidak_disarankan": 3}


def nama_program(key: str) -> str:
    return NAMA_PROGRAM.get(key, key.replace("_", " ").title())


def angka(x: float, digit: int = 1) -> str:
    """Format desimal Indonesia: 18.5 → "18,5"."""
    return f"{x:.{digit}f}".replace(".", ",")


def kg(x: float) -> str:
    return f"{angka(x).removesuffix(',0')} kg"


# =========================================================================
# IMT
# =========================================================================

def hitung_imt(berat_kg: float, tinggi_cm: float) -> float:
    return berat_kg / (tinggi_cm / 100) ** 2


@dataclass(frozen=True)
class Imt:
    nilai: float
    kategori: str
    label: str
    berat_normal_min: float
    berat_normal_max: float


def info_imt(berat_kg: float, tinggi_cm: float) -> Imt:
    nilai = hitung_imt(berat_kg, tinggi_cm)
    if nilai < 17:
        kategori, label = "kurus_berat", "Sangat kurus"
    elif nilai < IMT_NORMAL_MIN:
        kategori, label = "kurus", "Kurus"
    elif nilai < IMT_RAMPING:
        kategori, label = "ramping", "Ramping (batas bawah normal)"
    elif nilai <= IMT_NORMAL_MAX:
        kategori, label = "normal", "Normal"
    elif nilai <= IMT_GEMUK_MAX:
        kategori, label = "gemuk", "Berat berlebih"
    else:
        kategori, label = "obesitas", "Obesitas"
    m2 = (tinggi_cm / 100) ** 2
    return Imt(
        nilai=round(nilai, 1),
        kategori=kategori,
        label=label,
        berat_normal_min=round(IMT_NORMAL_MIN * m2, 1),
        berat_normal_max=round(IMT_NORMAL_MAX * m2, 1),
    )


# =========================================================================
# KECOCOKAN PROGRAM DENGAN IMT
# =========================================================================

def arah_program(kalori_multiplier: float) -> Arah:
    if kalori_multiplier < 0.97:
        return "turun"
    if kalori_multiplier > 1.03:
        return "naik"
    return "jaga"


@dataclass(frozen=True)
class Kecocokan:
    program: str
    tingkat: Tingkat
    pesan: str
    saran: tuple[str, ...] = ()


def _nilai(key: str, multiplier: float, berat: float, tinggi: float, imt: Imt) -> tuple[Tingkat, str]:
    nama, arah = nama_program(key), arah_program(multiplier)
    data = f"Dengan tinggi {angka(tinggi).removesuffix(',0')} cm dan berat {kg(berat)}, IMT-mu {angka(imt.nilai)}"
    rentang = f"berat normal untuk tinggimu sekitar {round(imt.berat_normal_min)}–{round(imt.berat_normal_max)} kg"
    v = imt.nilai

    if arah == "turun":
        if v < IMT_NORMAL_MIN:
            return "tidak_disarankan", (
                f"{data} ({imt.label.lower()}) — di bawah berat normal ({rentang}). {nama} akan menurunkan "
                "berat lagi dan berisiko bagi kesehatan. Lebih disarankan menambah massa otot (bulking)."
            )
        if v < IMT_RAMPING:
            return "tidak_disarankan", (
                f"{data} — sudah di batas bawah berat normal ({rentang}). {nama} akan membuat badan makin "
                "kurus dan massa otot ikut berkurang. Lebih disarankan bulking untuk menambah massa otot."
            )
        if multiplier < MULTIPLIER_AGRESIF:
            if v <= IMT_NORMAL_MAX:
                return "tidak_disarankan", (
                    f"{data} (normal). Defisit kalori sebesar {nama} hanya untuk berat berlebih/obesitas dan "
                    "jangka pendek — dengan IMT normal, cutting biasa lebih aman dan otot lebih terjaga."
                )
            if v <= IMT_GEMUK_MAX:
                return "perhatian", (
                    f"{data} (berat berlebih). {nama} boleh untuk jangka pendek, tapi cutting biasa lebih mudah "
                    "dijaga dan massa otot lebih aman."
                )
            return "cocok", f"{data} (obesitas). {nama} cocok untuk jangka pendek — pantau kondisi badanmu."
        if v > IMT_NORMAL_MAX:
            return "disarankan", f"{data} ({imt.label.lower()}). Menurunkan berat lewat {nama} pas untukmu."
        return "cocok", f"{data} (normal). {nama} cocok untuk membentuk badan lebih kering."

    if arah == "naik":
        if v < IMT_RAMPING:
            return "disarankan", f"{data} ({imt.label.lower()}). {nama} pas untuk menambah massa otot."
        if v > IMT_GEMUK_MAX:
            return "tidak_disarankan", (
                f"{data} (obesitas) — di atas berat normal ({rentang}). Surplus kalori akan menambah lemak "
                "lebih banyak. Lebih disarankan menurunkan berat dulu (cutting)."
            )
        if v > IMT_NORMAL_MAX:
            if multiplier >= 1.1:
                return "tidak_disarankan", (
                    f"{data} (berat berlebih) — di atas berat normal ({rentang}). {nama} akan menambah lemak "
                    "lebih banyak. Lebih disarankan cutting dulu."
                )
            return "perhatian", (
                f"{data} (berat berlebih). Surplus kecil {nama} masih bisa, tapi cutting dulu biasanya "
                "lebih efektif untuk tampilan otot."
            )
        if v >= IMT_ATAS_TENGAH and multiplier >= 1.1:
            return "perhatian", (
                f"{data} — sudah di atas tengah rentang normal. Surplus besar {nama} cenderung menambah "
                "lemak; surplus kecil (lean bulk) atau cutting dulu bisa jadi pilihan."
            )
        return "cocok", f"{data} (normal). {nama} cocok untuk menambah massa otot."

    return "cocok", f"{data}. {nama} cocok untuk menjaga berat badan."


def kecocokan_semua(programs: list[tuple[str, float]], berat_kg: float, tinggi_cm: float) -> list[Kecocokan]:
    """Nilai tiap program (key, kalori_multiplier) untuk tinggi & berat ini, lengkap dengan saran pengganti."""
    imt = info_imt(berat_kg, tinggi_cm)
    nilai = {k: _nilai(k, m, berat_kg, tinggi_cm, imt) for k, m in programs}
    arah = {k: arah_program(m) for k, m in programs}

    def prioritas(k: str) -> int:
        return PRIORITAS.index(k) if k in PRIORITAS else len(PRIORITAS)

    hasil = []
    for k, _ in programs:
        tingkat, pesan = nilai[k]
        saran: tuple[str, ...] = ()
        if tingkat in ("perhatian", "tidak_disarankan"):
            lain = [x for x, _ in programs if x != k and nilai[x][0] in ("disarankan", "cocok")]
            lain.sort(key=lambda x: (_PERINGKAT[nilai[x][0]], arah[x] != arah[k], prioritas(x)))
            saran = tuple(lain[:2])
        hasil.append(Kecocokan(program=k, tingkat=tingkat, pesan=pesan, saran=saran))
    return hasil


def daftar_program(db: Session) -> list[tuple[str, float]]:
    rows = db.execute(select(Program.key_name, Program.kalori_multiplier).order_by(Program.id)).all()
    return [(k, float(m)) for k, m in rows]


def kecocokan_program(db: Session, key: str, berat_kg: float, tinggi_cm: float) -> Kecocokan:
    return next(c for c in kecocokan_semua(daftar_program(db), berat_kg, tinggi_cm) if c.program == key)


# =========================================================================
# PROGRES PROGRAM YANG SEDANG DIPAKAI
# =========================================================================

AMBANG_KG = 0.5           # perubahan berat sekecil ini dianggap belum berubah
MIN_HARI_DINILAI = 14     # sebelum 2 minggu, perubahan belum bisa disimpulkan
KONSISTEN = 0.6           # latihan ≥ 60% dari hari latihan di jadwal = cukup konsisten

StatusProgres = Literal["terlalu_dini", "perlu_timbang", "berkembang", "stagnan", "berlawanan"]


@dataclass(frozen=True)
class Progres:
    program: str
    arah: Arah
    mulai: date
    hari_berjalan: int
    berat_awal: float | None
    berat_kini: float | None
    selisih_kg: float | None
    laju_kg_per_minggu: float | None
    timbang_sejak_mulai: int
    hari_latihan: int
    target_latihan_per_minggu: int
    latihan_per_minggu: float
    quest_selesai: int
    quest_total: int
    status: StatusProgres
    judul: str
    pesan: str
    riwayat_berat: list[tuple[date, float]]


def _lama(hari: int) -> str:
    if hari == 0:
        return "baru dimulai hari ini"
    if hari < 14:
        return f"baru berjalan {hari} hari"
    minggu = hari // 7
    return f"sudah berjalan {minggu} minggu" + (f" {hari % 7} hari" if hari % 7 else "")


def _berubah(selisih: float) -> str:
    return f"{'naik' if selisih > 0 else 'turun'} {kg(abs(selisih))}"


def progres_program(db: Session, user: User) -> Progres:
    """Hanya untuk user yang sudah onboarding."""
    p = user.profile
    zona = p.zona_waktu
    hari = hari_ini(zona)
    mulai = min(p.program_mulai, hari)
    hari_berjalan = (hari - mulai).days
    nama = nama_program(p.program.key_name)
    arah = arah_program(float(p.program.kalori_multiplier))

    timbangan = [
        (t, float(b)) for t, b in db.execute(
            select(BodyMeasurement.tanggal, BodyMeasurement.berat_kg)
            .where(BodyMeasurement.user_id == user.id)
            .order_by(BodyMeasurement.tanggal)
        ).all()
    ]
    sebelum = [x for x in timbangan if x[0] <= mulai]
    sesudah = [x for x in timbangan if x[0] > mulai]
    awal = sebelum[-1] if sebelum else (sesudah[0] if sesudah else None)
    kini = timbangan[-1] if timbangan else None
    selisih = laju = None
    if awal and kini and kini[0] > awal[0]:
        selisih = round(kini[1] - awal[1], 1)
        jarak = (kini[0] - awal[0]).days
        if jarak >= 7:
            laju = round(selisih / (jarak / 7), 2)
    riwayat = [x for x in timbangan if awal is None or x[0] >= awal[0]][-30:]

    # Hari latihan: tanggal (zona user) yang punya minimal satu set sejak program dimulai.
    waktu_sesi = db.scalars(
        select(WorkoutSession.mulai)
        .where(
            WorkoutSession.user_id == user.id,
            WorkoutSession.mulai >= awal_hari(mulai, zona),
            select(WorkoutSet.id).where(WorkoutSet.session_id == WorkoutSession.id).exists(),
        )
    ).all()
    hari_latihan = len({tanggal_lokal(w, zona) for w in waktu_sesi})
    target = sum(1 for s in p.program.split_latihan if s)
    per_minggu = round(hari_latihan / max(1.0, (hari_berjalan + 1) / 7), 1)
    konsisten = target == 0 or per_minggu >= KONSISTEN * target

    quest = dict(db.execute(
        select(UserQuest.status, func.count())
        .where(UserQuest.user_id == user.id, UserQuest.tipe == "daily", UserQuest.tanggal >= mulai)
        .group_by(UserQuest.status)
    ).all())
    quest_selesai = quest.get("selesai", 0)
    quest_total = sum(n for s, n in quest.items() if s != "aktif")

    latihan = f"{angka(per_minggu).removesuffix(',0')} hari/minggu dari {target} hari di jadwal"
    if hari_berjalan < MIN_HARI_DINILAI:
        status: StatusProgres = "terlalu_dini"
        judul = "Masih terlalu dini"
        pesan = (
            f"Program {nama} {_lama(hari_berjalan)}. Perubahan berat dan otot biasanya baru terlihat "
            "setelah 2–4 minggu latihan dan pola makan yang konsisten."
        )
        if selisih is not None and abs(selisih) >= 0.1:
            pesan += f" Sejauh ini berat {_berubah(selisih)}."
        pesan += " Sebaiknya lanjutkan dulu sebelum ganti fokus, kecuali tujuanmu memang berubah."
    elif not sesudah:
        status, judul = "perlu_timbang", "Perlu timbang badan"
        pesan = (
            f"Program {nama} {_lama(hari_berjalan)}, tapi belum ada catatan berat baru sejak mulai. "
            "Timbang badan dan catat beratmu dulu supaya perkembangannya bisa dinilai."
        )
    else:
        assert selisih is not None
        if arah == "jaga":
            searah, berlawanan = abs(selisih) < 1, abs(selisih) >= 2
        else:
            tanda = -1 if arah == "turun" else 1
            searah, berlawanan = tanda * selisih >= AMBANG_KG, tanda * selisih <= -AMBANG_KG
        laju_teks = f" ({'+' if laju > 0 else ''}{angka(laju, 2)} kg/minggu)" if laju else ""
        if searah:
            status, judul = "berkembang", "Ada perkembangan"
            pesan = (
                f"Berat {_berubah(selisih)} sejak mulai{laju_teks} — sesuai arah program {nama}. "
                "Kalau targetmu belum tercapai, sebaiknya lanjutkan dulu."
            )
            if arah == "jaga":
                pesan = f"Berat stabil sejak mulai — sesuai tujuan program {nama}."
        elif berlawanan:
            status, judul = "berlawanan", "Berlawanan arah"
            tujuan = {"turun": "menurunkan", "naik": "menaikkan", "jaga": "menjaga"}[arah]
            pesan = (
                f"Berat malah {_berubah(selisih)} sejak mulai, padahal {nama} bertujuan {tujuan} berat. "
                f"Cek lagi asupan kalori (target {ringkas_profil(db, user).target_kalori} kkal/hari)"
                + ("." if konsisten else f" dan konsistensi latihan ({latihan}).")
                + " Kalau tujuanmu memang berubah, ganti fokus ke program yang sesuai."
            )
        else:
            status, judul = "stagnan", "Belum ada perkembangan"
            pesan = f"Berat belum banyak berubah ({'+' if selisih > 0 else ''}{kg(selisih)}) sejak mulai. "
            if konsisten:
                pesan += (
                    f"Latihanmu sudah cukup konsisten ({latihan}), jadi yang perlu dicek pola makannya — "
                    f"target {ringkas_profil(db, user).target_kalori} kkal/hari. "
                    "Ganti fokus boleh dipertimbangkan kalau tujuanmu memang berubah."
                )
            else:
                pesan += (
                    f"Latihanmu baru {latihan} — perkembangan belum terlihat karena latihan belum konsisten. "
                    "Coba konsisten 2–3 minggu lagi sebelum ganti fokus."
                )

    return Progres(
        program=p.program.key_name,
        arah=arah,
        mulai=mulai,
        hari_berjalan=hari_berjalan,
        berat_awal=awal[1] if awal else None,
        berat_kini=kini[1] if kini else None,
        selisih_kg=selisih,
        laju_kg_per_minggu=laju,
        timbang_sejak_mulai=len(sesudah),
        hari_latihan=hari_latihan,
        target_latihan_per_minggu=target,
        latihan_per_minggu=per_minggu,
        quest_selesai=quest_selesai,
        quest_total=quest_total,
        status=status,
        judul=judul,
        pesan=pesan,
        riwayat_berat=riwayat,
    )
