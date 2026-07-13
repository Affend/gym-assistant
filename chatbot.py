"""
=========================================================================
 GYMBOT CHATBOT — Terintegrasi Ollama + gym_dataset.py
=========================================================================
CARA PAKAI:

  Mode demo (tanpa Ollama, tampil data mentah):
      python3 chatbot.py

  Mode Ollama (jawaban natural dari AI lokal):
      set CHAT_MODE=ollama
      python3 chatbot.py

  Mode FastAPI (lewat api_server.py):
      set CHAT_MODE=fastapi
      python3 chatbot.py
=========================================================================
"""

import os
import requests as req
from gym_dataset import (
    cari_faq, cari_program, cari_makanan_relevan,
    generate_weekly_schedule, print_jadwal, PROGRAMS, FOODS,
)

# =========================================================================
# KONFIGURASI
# =========================================================================
CHAT_MODE    = os.environ.get("CHAT_MODE", "ollama")  # default: ollama
OLLAMA_URL   = "http://localhost:11434/api/chat"
OLLAMA_MODEL = "llama3.2"
FASTAPI_URL  = "http://localhost:8000/chat"

# =========================================================================
# DATA TRAINING — konteks gym yang selalu dikirim ke Ollama
# =========================================================================
# Ini adalah "memori" permanen chatbot kamu.
# Ollama akan selalu membaca ini sebelum menjawab pertanyaan apapun.
# Tambah atau ubah isi TRAINING_CONTEXT untuk memperluas pengetahuan AI.

def _build_training_context() -> str:
    """
    Bangun konteks training dari gym_dataset.py secara otomatis.
    Setiap kali dataset diupdate, konteks ini ikut terupdate.
    """
    # Ringkasan semua program
    program_lines = []
    for nama, data in PROGRAMS.items():
        program_lines.append(
            f"- {nama}: {data['deskripsi']} "
            f"(protein {data['protein_per_kg']}g/kg, "
            f"kalori {'surplus' if data['kalori_multiplier'] > 1 else 'defisit'} "
            f"{abs(round((data['kalori_multiplier']-1)*100))}%, "
            f"{data['meals_per_day']}x makan/hari)"
        )

    # Ringkasan makanan per kategori
    kategori_summary = {}
    for nama, data in FOODS.items():
        kat = data["kategori"]
        if kat not in kategori_summary:
            kategori_summary[kat] = []
        kategori_summary[kat].append(nama.replace("_", " "))

    makanan_lines = []
    for kat, items in kategori_summary.items():
        makanan_lines.append(f"- {kat.title()}: {', '.join(items)}")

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

# Build sekali saat program start
TRAINING_CONTEXT = _build_training_context()

# System prompt — kepribadian + aturan chatbot
SYSTEM_PROMPT = f"""
Kamu adalah GymBot, asisten gym & nutrisi yang ramah dan berpengalaman.
Bicara santai seperti teman gym — variatif, tidak kaku, to the point.
Kadang pakai kata "nah", "oke jadi gini", "gue saranin" tapi tetap sopan.

{TRAINING_CONTEXT}

ATURAN PENTING:
- Jawab HANYA topik gym, nutrisi, dan olahraga
- Gunakan data di atas sebagai referensi utama
- Kalau ditanya program spesifik, sebutkan detail protein, kalori, dan split latihannya
- Kalau ditanya makanan spesifik, sebutkan nilai gizinya
- Kalau tidak ada datanya, jujur bilang belum ada di database
- Jangan pernah jawab di luar topik gym & nutrisi
"""


# =========================================================================
# FUNGSI RETRIEVAL — ambil data relevan dari dataset
# =========================================================================

def bangun_konteks(query: str) -> str:
    """Kumpulkan data spesifik dari dataset berdasarkan pertanyaan user."""
    bagian = []

    # Cek program yang disebut
    prog_cocok = cari_program(query)
    if prog_cocok:
        nama = prog_cocok[0]
        data = PROGRAMS[nama]
        split_str = ", ".join(g or "istirahat" for g in data["split_latihan"])
        bagian.append(
            f"Program relevan — {nama}:\n"
            f"Deskripsi: {data['deskripsi']}\n"
            f"Protein target: {data['protein_per_kg']} g/kg\n"
            f"Kalori: {'surplus' if data['kalori_multiplier'] > 1 else 'defisit'} "
            f"{abs(round((data['kalori_multiplier']-1)*100))}% dari TDEE\n"
            f"Makan: {data['meals_per_day']}x sehari\n"
            f"Split latihan: {split_str}"
        )

    # Cek makanan yang disebut
    makanan = cari_makanan_relevan(query, top_n=3)
    if makanan:
        baris = [
            f"- {n.replace('_',' ').title()}: {d['protein']}g protein, "
            f"{d['karbo']}g karbo, {d['lemak']}g lemak, {d['kalori']} kkal/{d['unit']}"
            for n, d in makanan
        ]
        bagian.append("Gizi makanan relevan:\n" + "\n".join(baris))

    # Cek FAQ
    faq = cari_faq(query, top_n=2)
    if faq:
        bagian.append("Referensi FAQ:\n" + "\n".join(f"- {f}" for f in faq))

    return "\n\n".join(bagian) if bagian else ""


# =========================================================================
# FUNGSI GENERATE — kirim ke Ollama
# =========================================================================

def _via_ollama(query: str) -> str:
    """Kirim pertanyaan ke Ollama dengan data training + konteks spesifik."""
    konteks_spesifik = bangun_konteks(query)

    # Gabungkan: system prompt (data training) + konteks spesifik per pertanyaan
    pesan_user = query
    if konteks_spesifik:
        pesan_user = f"Data spesifik untuk pertanyaan ini:\n{konteks_spesifik}\n\nPertanyaan: {query}"

    try:
        response = req.post(OLLAMA_URL, json={
            "model": OLLAMA_MODEL,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user",   "content": pesan_user},
            ],
            "stream": False,
        }, timeout=60)
        return response.json()["message"]["content"]
    except req.exceptions.ConnectionError:
        return (
            "Ollama tidak bisa dihubungi.\n"
            "Pastikan Ollama sudah jalan — cek di system tray Windows, "
            "atau jalankan: ollama serve"
        )
    except Exception as e:
        return f"Error: {e}"


def _via_fastapi(query: str) -> str:
    """Kirim ke api_server.py."""
    try:
        response = req.post(FASTAPI_URL, json={"pertanyaan": query}, timeout=60)
        return response.json()["jawaban"]
    except req.exceptions.ConnectionError:
        return (
            "API server tidak bisa dihubungi di localhost:8000.\n"
            "Jalankan dulu di terminal lain: python3 -m uvicorn api_server:app --reload"
        )


def jawab(query: str) -> str:
    """Fungsi utama: RETRIEVE → GENERATE."""
    if CHAT_MODE == "ollama":
        return _via_ollama(query)
    elif CHAT_MODE == "fastapi":
        return _via_fastapi(query)
    else:
        # Mode demo: tampilkan hasil retrieval mentah
        konteks = bangun_konteks(query)
        return konteks if konteks else "Tidak ada data relevan di dataset untuk pertanyaan ini."


# =========================================================================
# CHAT LOOP
# =========================================================================

def chat_loop():
    mode_label = {
        "ollama":  f"Ollama ({OLLAMA_MODEL}) — AI lokal gratis",
        "fastapi": "FastAPI server lokal",
        "demo":    "Demo — tampilkan data dataset",
    }.get(CHAT_MODE, CHAT_MODE)

    print("=" * 65)
    print(f"  GYMBOT — {mode_label}")
    print("=" * 65)
    print("  Contoh pertanyaan:")
    print("  - apa itu diet body contest?")
    print("  - protein dada ayam berapa?")
    print("  - bedanya bulking vs bulking contest prep apa?")
    print("  - jadwal diet_body_contest 70")
    print("  Ketik 'exit' untuk keluar")
    print("=" * 65)

    while True:
        try:
            query = input("\nKamu: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nSampai jumpa!")
            break

        if not query:
            continue
        if query.lower() in ("exit", "quit", "q"):
            print("Sampai jumpa!")
            break

        # Shortcut generate jadwal
        if query.lower().startswith("jadwal "):
            parts = query.split()
            if len(parts) == 3:
                try:
                    hasil = generate_weekly_schedule(
                        program=parts[1],
                        berat_badan_kg=float(parts[2])
                    )
                    print_jadwal(hasil)
                    continue
                except (ValueError, KeyError) as e:
                    print(f"GymBot: {e}")
                    continue

        print("\nGymBot: ", end="", flush=True)
        jawaban = jawab(query)
        print(jawaban)


# =========================================================================
# ENTRY POINT
# =========================================================================

if __name__ == "__main__":
    chat_loop()