"""Panggilan ke Ollama: chat (streaming) dan output JSON terstruktur."""

import json
import logging
import re
from collections.abc import Iterator

import requests

from app.config import get_settings
from app.services.prompts import build_messages
from app.services.retrieval import catatan_untuk


log = logging.getLogger("gym.ai")


class OllamaError(RuntimeError):
    """Pesan error yang aman ditampilkan ke user."""


def _galat(rinci: str, umum: str = "AI Buddy sedang tidak bisa dihubungi. Coba lagi nanti ya.") -> OllamaError:
    """Rincian teknis (alamat server AI, isi error) hanya untuk log; di production user melihat pesan umum."""
    log.warning("%s", rinci)
    return OllamaError(umum if get_settings().di_vercel else rinci)


# Huruf Tionghoa/Jepang/Korea + tanda baca lebar penuh ("，"). Model Qwen kadang tiba-tiba
# pindah ke bahasa Mandarin di tengah jawaban berbahasa Indonesia; sisa jawaban setelah itu
# selalu ngawur, jadi stream dihentikan di huruf pertama yang nyasar.
_HURUF_NYASAR = re.compile(r"[⺀-鿿가-힯豈-﫿＀-￯]")


def _post(payload: dict, *, stream: bool) -> requests.Response:
    s = get_settings()
    try:
        r = requests.post(
            f"{s.ollama_url}/api/chat", json=payload, headers=s.ollama_headers, stream=stream, timeout=(5, 120)
        )
    except requests.ConnectionError as e:
        raise _galat(
            f"Ollama tidak bisa dihubungi di {s.ollama_url}. "
            "Pastikan Ollama jalan (ikon di system tray Windows, atau jalankan: ollama serve)."
        ) from e
    except requests.Timeout as e:
        raise OllamaError("Ollama terlalu lama merespons. Coba lagi sebentar.") from e
    if r.status_code == 404:
        raise _galat(
            f"Model '{payload['model']}' belum ada di Ollama. Buat dulu dari root proyek: python ai/finetune.py"
        )
    if not r.ok:
        raise _galat(f"Ollama error {r.status_code}: {r.text[:200]}")
    return r


def stream_chat(messages: list[dict], options: dict | None = None) -> Iterator[str]:
    """Kirim percakapan ke model chat dan hasilkan jawabannya potong demi potong."""
    payload = {"model": get_settings().ollama_model, "messages": messages, "stream": True}
    if options:
        payload["options"] = options
    with _post(payload, stream=True) as r:
        try:
            for line in r.iter_lines():
                if not line:
                    continue
                chunk = json.loads(line)
                if "error" in chunk:
                    raise _galat(f"Ollama error: {chunk['error']}")
                potongan = chunk.get("message", {}).get("content", "")
                if nyasar := _HURUF_NYASAR.search(potongan):
                    if bersih := potongan[: nyasar.start()].rstrip():
                        yield bersih
                    return  # keluar dari `with` = koneksi ditutup, Ollama berhenti menulis
                if potongan:
                    yield potongan
                if chunk.get("done"):
                    return
        except requests.RequestException as e:
            raise OllamaError("Koneksi ke Ollama terputus di tengah jawaban.") from e


def chat_json(messages: list[dict], schema: dict, options: dict | None = None) -> dict:
    """Minta model menjawab dalam bentuk JSON yang mengikuti `schema` (structured output Ollama)."""
    payload = {
        "model": get_settings().ollama_model,
        "messages": messages,
        "stream": False,
        "format": schema,
        "options": options or {"temperature": 0.3},
    }
    r = _post(payload, stream=False)
    try:
        return json.loads(r.json()["message"]["content"])
    except (KeyError, ValueError) as e:
        raise OllamaError("Model tidak mengembalikan JSON yang valid.") from e


def tanya_ollama(query: str) -> str:
    """Satu pertanyaan tanpa riwayat & tanpa profil user (dipakai CLI dan tes cepat)."""
    try:
        return "".join(stream_chat(build_messages(query, catatan=catatan_untuk(query) or None)))
    except OllamaError as e:
        return str(e)
