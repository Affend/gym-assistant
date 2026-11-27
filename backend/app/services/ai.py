"""GymBot AI: ambil data relevan dari dataset (RETRIEVE) lalu kirim ke Ollama (GENERATE)."""

import requests

from app.config import get_settings
from app.data import get_data
from app.services.gym import cari_faq, cari_makanan_relevan, cari_program
from app.services.prompts import build_system_prompt


def bangun_konteks(query: str) -> str:
    """Kumpulkan data spesifik dari dataset berdasarkan pertanyaan user."""
    bagian = []

    prog_cocok = cari_program(query)
    if prog_cocok:
        nama = prog_cocok[0]
        p = get_data().programs[nama]
        split_str = ", ".join(g or "istirahat" for g in p["split_latihan"])
        bagian.append(
            f"Program relevan — {nama}:\n"
            f"Deskripsi: {p['deskripsi']}\n"
            f"Protein target: {p['protein_per_kg']} g/kg\n"
            f"Kalori: {'surplus' if p['kalori_multiplier'] > 1 else 'defisit'} "
            f"{abs(round((p['kalori_multiplier'] - 1) * 100))}% dari TDEE\n"
            f"Makan: {p['meals_per_day']}x sehari\n"
            f"Split latihan: {split_str}"
        )

    makanan = cari_makanan_relevan(query, top_n=3)
    if makanan:
        baris = [
            f"- {n.replace('_', ' ').title()}: {d['protein']}g protein, "
            f"{d['karbo']}g karbo, {d['lemak']}g lemak, {d['kalori']} kkal/{d['unit']}"
            for n, d in makanan
        ]
        bagian.append("Gizi makanan relevan:\n" + "\n".join(baris))

    faq = cari_faq(query, top_n=2)
    if faq:
        bagian.append("Referensi FAQ:\n" + "\n".join(f"- {f}" for f in faq))

    return "\n\n".join(bagian)


def tanya_ollama(query: str) -> str:
    """Kirim pertanyaan ke model Ollama dengan system prompt + konteks spesifik."""
    settings = get_settings()
    konteks = bangun_konteks(query)
    pesan_user = f"Data spesifik untuk pertanyaan ini:\n{konteks}\n\nPertanyaan: {query}" if konteks else query

    try:
        r = requests.post(
            f"{settings.ollama_url}/api/chat",
            json={
                "model": settings.ollama_model,
                "messages": [
                    {"role": "system", "content": build_system_prompt()},
                    {"role": "user", "content": pesan_user},
                ],
                "stream": False,
            },
            timeout=120,
        )
        r.raise_for_status()
        return r.json()["message"]["content"]
    except requests.exceptions.ConnectionError:
        return (
            f"Ollama tidak bisa dihubungi di {settings.ollama_url}.\n"
            "Pastikan Ollama sudah jalan (cek system tray Windows, atau jalankan: ollama serve)."
        )
    except requests.exceptions.HTTPError as e:
        return f"Ollama error: {e}. Sudah buat modelnya? Jalankan: python ai/finetune.py"
