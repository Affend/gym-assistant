"""
=========================================================================
 GYM ASSISTANT CHATBOT (CLI) — Ollama + data gym
=========================================================================
CARA PAKAI (dari folder backend):

  Mode Ollama (default, jawaban AI muncul langsung saat diketik model):
      python chatbot.py

  Mode demo (tanpa Ollama, tampilkan fakta yang ditemukan untuk pertanyaan):
      $env:CHAT_MODE="demo"; python chatbot.py

  Mode FastAPI (lewat endpoint publik POST /chat, rule-based):
      $env:CHAT_MODE="fastapi"; python chatbot.py
=========================================================================
"""

import os

import requests

from app.config import get_settings
from app.data import load_data
from app.data.repository import DataLoadError
from app.services.ai import OllamaError, stream_chat
from app.services.gym import generate_weekly_schedule, print_jadwal
from app.services.prompts import build_messages
from app.services.retrieval import catatan_untuk

CHAT_MODE = os.environ.get("CHAT_MODE", "ollama")
FASTAPI_URL = os.environ.get("FASTAPI_URL", "http://localhost:8000/chat")
RIWAYAT_MAKS = 10


def _via_fastapi(query: str) -> str:
    try:
        r = requests.post(FASTAPI_URL, json={"pertanyaan": query}, timeout=60)
        return r.json()["jawaban"]
    except requests.exceptions.ConnectionError:
        return (
            f"API server tidak bisa dihubungi di {FASTAPI_URL}.\n"
            "Jalankan dulu di terminal lain (folder backend): uvicorn app.main:app --reload"
        )


def _via_ollama(query: str, riwayat: list[dict]) -> None:
    """Cetak jawaban sambil diketik model, lalu simpan ke riwayat (multi-turn)."""
    messages = build_messages(query, catatan=catatan_untuk(query) or None, riwayat=riwayat[-RIWAYAT_MAKS:])
    jawaban = []
    try:
        for potongan in stream_chat(messages):
            print(potongan, end="", flush=True)
            jawaban.append(potongan)
    except OllamaError as e:
        print(e)
        return
    print()
    riwayat += [{"role": "user", "content": query}, {"role": "assistant", "content": "".join(jawaban)}]


def chat_loop():
    data = load_data()
    mode_label = {
        "ollama": f"Ollama ({get_settings().ollama_model}) — AI lokal",
        "fastapi": "FastAPI server lokal",
        "demo": "Demo — tampilkan fakta yang ditemukan",
    }.get(CHAT_MODE, CHAT_MODE)

    print("=" * 65)
    print(f"  GYM ASSISTANT · AI BUDDY — {mode_label}")
    print(f"  Sumber data: {data.source}")
    print("=" * 65)
    print("  Contoh pertanyaan:")
    print("  - apa itu diet body contest?")
    print("  - gue mau turunin berat badan, program apa?")
    print("  - makanan tinggi protein selain daging apa aja?")
    print("  - jadwal diet_body_contest 70")
    print("  Ketik 'exit' untuk keluar")
    print("=" * 65)

    riwayat: list[dict] = []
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

        # Shortcut generate jadwal: "jadwal <program> <berat_badan>"
        if query.lower().startswith("jadwal "):
            parts = query.split()
            if len(parts) == 3:
                try:
                    print_jadwal(generate_weekly_schedule(program=parts[1], berat_badan_kg=float(parts[2])))
                except (ValueError, KeyError) as e:
                    print(f"Buddy: {e}")
                continue

        print("\nBuddy: ", end="", flush=True)
        if CHAT_MODE == "ollama":
            _via_ollama(query, riwayat)
        elif CHAT_MODE == "fastapi":
            print(_via_fastapi(query))
        else:
            print(catatan_untuk(query) or "Tidak ada fakta relevan untuk pertanyaan ini.")


if __name__ == "__main__":
    try:
        chat_loop()
    except DataLoadError as e:
        print(f"ERROR: {e}")
        raise SystemExit(1)
