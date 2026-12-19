"""
Jadwal makan & minum harian dari target kalori/protein program user.

Menu dipilih acak tapi tetap (benihnya user + tanggal), jadi tidak berubah saat halaman dibuka
ulang. Porsi dihitung supaya protein dan kalori tiap waktu makan mendekati target.
"""

import random
from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.data import get_data
from app.models import User
from app.services import profile as profile_svc
from app.services.gym import HARI_LIST

JAM_MAKAN = {
    3: ["07:00", "12:30", "19:00"],
    4: ["07:00", "12:00", "16:00", "19:30"],
    5: ["07:00", "10:00", "13:00", "16:00", "19:30"],
    6: ["07:00", "09:30", "12:30", "15:30", "18:30", "21:00"],
}
NAMA_WAKTU = {"07:00": "Sarapan", "12:00": "Makan siang", "12:30": "Makan siang", "13:00": "Makan siang",
              "19:00": "Makan malam", "19:30": "Makan malam", "18:30": "Makan malam"}
JAM_LATIHAN = "17:00"
SATUAN_BIJI = ("butir", "scoop", "buah", "sdm")


def _label(kunci: str) -> str:
    return kunci.replace("_", " ").capitalize()


def _porsi(kunci: str, kali: float) -> dict:
    """Satu bahan dengan porsi `kali` x satuan datanya (100g, 1 butir, ...)."""
    f = get_data().foods[kunci]
    jumlah, satuan = f["unit"].split(" ", 1) if " " in f["unit"] else ("1", f["unit"])
    if satuan in SATUAN_BIJI:
        kali = max(1, round(kali))
        teks = f"{kali} {satuan}"
    else:
        angka = "".join(c for c in f["unit"] if c.isdigit()) or "100"
        sat = f["unit"].removeprefix(angka) or "g"
        gram = max(10, round(kali * int(angka) / 10) * 10)
        kali = gram / int(angka)
        teks = f"{gram} {sat}"
    return {
        "bahan": kunci, "nama": _label(kunci), "porsi": teks, "kali": kali,
        "kalori": round(f["kalori"] * kali), "protein_g": round(f["protein"] * kali, 1),
    }


def _pool(kategori: str) -> list[str]:
    foods = get_data().foods
    hasil = [k for k, f in foods.items() if f["kategori"] == kategori]
    if kategori == "protein":  # kacang-kacangan lemaknya tinggi: bukan lauk utama
        hasil = [k for k in hasil if foods[k]["protein"] and foods[k]["kalori"] / foods[k]["protein"] < 12]
    return sorted(hasil)


def _waktu_makan(rng: random.Random, kal: float, prot: float, pakai_lemak: bool) -> list[dict]:
    foods = get_data().foods
    p = rng.choice(_pool("protein"))
    isi = [_porsi(p, min(3.0, prot * 0.8 / foods[p]["protein"]))]
    isi.append(_porsi(rng.choice(_pool("sayur")), 1))
    if pakai_lemak and (lemak := _pool("lemak")):
        l = rng.choice(lemak)
        isi.append(_porsi(l, 1 if "sdm" in foods[l]["unit"] else 0.3))
    sisa = kal - sum(b["kalori"] for b in isi)
    k = rng.choice(_pool("karbo"))
    isi.insert(1, _porsi(k, min(4.0, max(0.3, sisa / foods[k]["kalori"]))))
    return isi


def _minum(berat: float, latihan: bool, jam_makan: list[str]) -> tuple[int, list[dict]]:
    target = round(berat * 35 / 250) * 250 + (500 if latihan else 0)
    jadwal = [{"jam": "06:30", "ml": 400, "ket": "Segelas besar setelah bangun"}]
    jadwal += [{"jam": j, "ml": 250, "ket": "Bersama makan"} for j in jam_makan]
    if latihan:
        jadwal += [
            {"jam": "16:30", "ml": 300, "ket": "30 menit sebelum latihan"},
            {"jam": JAM_LATIHAN, "ml": 500, "ket": "Diteguk sedikit-sedikit selama latihan"},
            {"jam": "18:15", "ml": 300, "ket": "Setelah latihan"},
        ]
    sisa = target - sum(m["ml"] for m in jadwal)
    for jam in ("10:30", "14:30", "21:30"):
        if sisa <= 0:
            break
        ml = min(sisa, 400)
        jadwal.append({"jam": jam, "ml": ml, "ket": "Di sela waktu makan"})
        sisa -= ml
    jadwal.sort(key=lambda m: m["jam"])
    return target, jadwal


def menu_hari(user: User, tanggal: date, indeks_hari: int, target_kalori: int, target_protein: int,
              berat: float) -> dict:
    p = user.profile
    split = p.program.split_latihan[indeks_hari]
    jam = JAM_MAKAN.get(p.program.meals_per_day, JAM_MAKAN[4])
    rng = random.Random(f"{user.id}:{tanggal.isoformat()}")
    makan = []
    for i, j in enumerate(jam):
        isi = _waktu_makan(rng, target_kalori / len(jam), target_protein / len(jam), i % 2 == 0)
        catatan = None
        if split:
            if j < JAM_LATIHAN <= (jam[i + 1] if i + 1 < len(jam) else "24:00"):
                catatan = "Pra-latihan: makan 1–2 jam sebelum latihan, perbanyak karbo"
            elif i > 0 and jam[i - 1] < JAM_LATIHAN <= j:
                catatan = "Pasca-latihan: prioritaskan protein"
        makan.append({
            "jam": j, "nama": NAMA_WAKTU.get(j, "Camilan" if i % 2 else f"Makan ke-{i + 1}"),
            "isi": [{k: v for k, v in b.items() if k != "kali"} for b in isi],
            "kalori": sum(b["kalori"] for b in isi),
            "protein_g": round(sum(b["protein_g"] for b in isi)),
            "catatan": catatan,
        })
    target_ml, minum = _minum(berat, bool(split), jam)
    return {
        "tanggal": tanggal, "hari": HARI_LIST[indeks_hari], "latihan": split,
        "makan": makan, "kalori": sum(m["kalori"] for m in makan),
        "protein_g": sum(m["protein_g"] for m in makan),
        "target_minum_ml": target_ml, "minum": minum,
        "_bahan": [b for m in makan for b in m["isi"]],
    }


def jadwal_menu(db: Session, user: User, lengkap: bool) -> dict:
    """lengkap=False (paket Gratis): hanya hari ini, tanpa daftar belanja."""
    r = profile_svc.ringkas_profil(db, user)
    berat = r.berat_kg
    hari_ini = profile_svc.hari_ini(user.profile.zona_waktu)
    senin = hari_ini - timedelta(days=hari_ini.weekday())
    daftar = range(7) if lengkap else [hari_ini.weekday()]
    hari = [menu_hari(user, senin + timedelta(days=i), i, r.target_kalori, r.target_protein, berat) for i in daftar]

    belanja = None
    if lengkap:
        total: dict[str, float] = defaultdict(float)
        foods = get_data().foods
        for h in hari:
            for b in h["_bahan"]:
                f = foods[b["bahan"]]
                total[b["bahan"]] += b["kalori"] / f["kalori"] if f["kalori"] else 0
        belanja = sorted(
            ({"nama": _label(k), "jumlah": _porsi(k, v)["porsi"], "kategori": foods[k]["kategori"]}
             for k, v in total.items()),
            key=lambda x: (x["kategori"], x["nama"]),
        )
    for h in hari:
        for b in h["makan"]:
            for i in b["isi"]:
                i.pop("bahan", None)
        h.pop("_bahan")
    return {
        "lengkap": lengkap,
        "target_kalori": r.target_kalori,
        "target_protein_g": r.target_protein,
        "hari_ini": hari_ini,
        "hari": hari,
        "belanja": belanja,
    }
