"""
Pencarian fakta yang relevan untuk pertanyaan user (RETRIEVE sebelum GENERATE).

Dua cara digabung:
  1. Kata kunci  — tepat untuk nama yang disebut langsung ("dada ayam", "bulking")
  2. Makna       — embedding Ollama, menangkap parafrase ("turunin berat badan" → cutting,
                   "protein selain daging" → tahu, tempe, edamame)

Data referensi kecil (±90 potongan), jadi vektor disimpan di memori dan dicari
langsung di Python — tidak perlu pgvector dulu. Kalau nanti datanya ribuan baris
(mis. catatan latihan user), baru pindah ke pgvector di Supabase.

Kalau model embedding belum di-download / Ollama mati, otomatis pakai kata kunci saja.
Index dibangun di latar saat server start; selama belum siap, pencarian pakai kata kunci.
"""

import logging
import math
import threading
import time
from dataclasses import dataclass

import requests

from app.config import get_settings
from app.data import GymData, gerakan_utama, get_data
from app.data.seed_data import OTOT_LABEL
from app.services.gym import cari_faq, cari_gerakan, cari_makanan_relevan, cari_program

log = logging.getLogger(__name__)

TOP_K = 4
# Dikalibrasi dengan qwen3-embedding:0.6b: fakta yang benar-benar relevan mendapat skor
# 0.55-0.73, pertanyaan di luar topik ("siapa presiden...", "resep rendang") paling tinggi 0.46.
MIN_SCORE = 0.50
# Hanya ambil yang skornya dekat dengan hasil terbaik. Tanpa ini, potongan "umum" (mis. FAQ
# whey protein, skor ±0.55 untuk hampir semua pertanyaan) ikut masuk dan mengganggu model kecil.
MARGIN = 0.08
RETRY_DETIK = 300
MAKS_TEKNIK = 2  # maksimal potongan "teknik gerakan" per pertanyaan

# Format instruksi query yang dianjurkan untuk model Qwen3-Embedding.
QUERY_TEMPLATE = "Instruct: Diberi pertanyaan seputar gym dan nutrisi, temukan fakta yang menjawabnya\nQuery: {q}"


@dataclass(frozen=True)
class Chunk:
    kunci: str        # pengenal unik, mis. "makanan:dada_ayam"
    fakta: str        # teks yang diberikan ke model chat
    teks_embed: str   # teks yang di-embed (lebih kaya kata kunci)


# =========================================================================
# FORMAT FAKTA
# =========================================================================

def format_makanan(nama: str, d: dict) -> str:
    return (
        f"{nama.replace('_', ' ').title()} (per {d['unit']}): {d['kalori']} kkal, "
        f"protein {d['protein']} g, karbo {d['karbo']} g, lemak {d['lemak']} g"
    )


def format_program(nama: str, p: dict) -> str:
    arah = "surplus" if p["kalori_multiplier"] > 1 else "defisit"
    persen = abs(round((p["kalori_multiplier"] - 1) * 100))
    split = ", ".join(g or "istirahat" for g in p["split_latihan"])
    return (
        f"Program {nama}: {p['deskripsi']} Kalori {arah} {persen}% dari TDEE, "
        f"protein {p['protein_per_kg']} g/kg, {p['meals_per_day']}x makan/hari. "
        f"Split Senin-Minggu: {split}."
    )


def format_latihan(kategori: str, daftar: list[dict]) -> str:
    isi = ", ".join(f"{e['nama']} {e['set']}x{e['rep']}" for e in gerakan_utama(daftar))
    teks = f"Latihan {kategori}: {isi}"
    if variasi := [e["nama"] for e in daftar if not e.get("utama", True)]:
        teks += f". Variasi lain: {', '.join(variasi)}"
    return teks


def format_otot(otot: list[dict] | None) -> str:
    """[{"otot": "dada", "persen": 55}, ...] → "dada 55%, trisep 25%, ..." (label ramah user)."""
    return ", ".join(f"{OTOT_LABEL.get(o['otot'], o['otot'])} {o['persen']}%" for o in otot or [])


def format_teknik(e: dict) -> str:
    teks = f"Teknik {e['nama']} yang benar: {e['teknik']}"
    if otot := format_otot(e.get("otot")):
        teks += f" Perkiraan otot yang bekerja: {otot}."
    return teks


def build_chunks(data: GymData) -> list[Chunk]:
    chunks = []
    for nama, d in data.foods.items():
        fakta = format_makanan(nama, d)
        chunks.append(Chunk(f"makanan:{nama}", fakta, f"Makanan sumber {d['kategori']}. {fakta}"))
    for nama, p in data.programs.items():
        fakta = format_program(nama, p)
        alias = ", ".join(p.get("alias", []))
        chunks.append(Chunk(f"program:{nama}", fakta, f"{fakta} Juga disebut: {alias}."))
    for kategori, daftar in data.exercises.items():
        fakta = format_latihan(kategori, daftar)
        chunks.append(Chunk(f"latihan:{kategori}", fakta, f"Gerakan latihan otot {kategori}. {fakta}"))
        for e in daftar:
            if e.get("teknik"):
                # Teks embed sengaja tanpa kalimat templat ("Cara melakukan ... yang benar"): templat yang
                # sama di 28 gerakan membuat semuanya mirip dengan pertanyaan "cara ..." apa pun.
                chunks.append(Chunk(f"teknik:{e['nama']}", format_teknik(e), f"{e['nama']}: {e['teknik']}"))
    for i, f in enumerate(data.faq):
        chunks.append(Chunk(f"faq:{i}", f["jawaban"], f"{', '.join(f['tags'])}. {f['jawaban']}"))
    return chunks


# =========================================================================
# EMBEDDING
# =========================================================================

def embed(texts: list[str]) -> list[list[float]]:
    s = get_settings()
    r = requests.post(
        f"{s.ollama_url}/api/embed",
        json={"model": s.ollama_embed_model, "input": texts},
        headers=s.ollama_headers,
        timeout=120,
    )
    r.raise_for_status()
    return r.json()["embeddings"]


def _normalize(v: list[float]) -> list[float]:
    n = math.sqrt(sum(x * x for x in v)) or 1.0
    return [x / n for x in v]


class SemanticIndex:
    def __init__(self, chunks: list[Chunk], vectors: list[list[float]]):
        self.chunks = chunks
        self.vectors = [_normalize(v) for v in vectors]

    def search(self, query_vector: list[float], top_k: int = TOP_K, min_score: float = MIN_SCORE,
               margin: float = MARGIN) -> list[tuple[float, Chunk]]:
        q = _normalize(query_vector)
        skor = [(sum(a * b for a, b in zip(q, v)), c) for v, c in zip(self.vectors, self.chunks)]
        skor.sort(key=lambda x: x[0], reverse=True)
        if not skor:
            return []
        batas = max(min_score, skor[0][0] - margin)
        return [(s, c) for s, c in skor[:top_k] if s >= batas]


_lock = threading.Lock()
_index: SemanticIndex | None = None
_index_data_id: int | None = None
_gagal_terakhir: float = 0.0


def get_index(*, tunggu: bool = True) -> SemanticIndex | None:
    """Index dibangun sekali. None kalau embedding tidak tersedia, atau kalau
    tunggu=False dan index sedang dibangun thread lain (mis. pemanasan saat start)."""
    global _index, _index_data_id, _gagal_terakhir
    if not get_settings().ollama_embed_model:
        return None
    data = get_data()
    if _index is not None and _index_data_id == id(data):
        return _index
    if not _lock.acquire(blocking=tunggu):
        return None
    try:
        if _index is not None and _index_data_id == id(data):
            return _index
        if time.monotonic() - _gagal_terakhir < RETRY_DETIK and _gagal_terakhir:
            return None
        chunks = build_chunks(data)
        try:
            vectors = embed([c.teks_embed for c in chunks])
        except (requests.RequestException, KeyError, ValueError) as e:
            _gagal_terakhir = time.monotonic()
            log.warning(
                "Embedding tidak tersedia (%s) — pakai pencarian kata kunci. "
                "Pastikan Ollama jalan dan model sudah di-download: ollama pull %s",
                e, get_settings().ollama_embed_model,
            )
            return None
        _index, _index_data_id, _gagal_terakhir = SemanticIndex(chunks, vectors), id(data), 0.0
        log.info("Index embedding siap (%d potongan).", len(chunks))
        return _index
    finally:
        _lock.release()


def panaskan_index() -> None:
    """Bangun index di thread latar supaya request chat pertama tidak menunggu.
    Pertama kali bisa ±1 menit (Ollama memuat model embedding ke GPU)."""
    if get_settings().ollama_embed_model:
        threading.Thread(target=get_index, name="embedding-warmup", daemon=True).start()


def reset_index() -> None:
    global _index, _index_data_id, _gagal_terakhir
    with _lock:
        _index, _index_data_id, _gagal_terakhir = None, None, 0.0


# =========================================================================
# PENCARIAN GABUNGAN
# =========================================================================

def _cari_kata_kunci(query: str) -> list[Chunk]:
    data = get_data()
    hasil = []
    # Nama gerakan disebut langsung (mis. tombol "Tanya Buddy cara Bench Press") → teknik paling dulu.
    for _, e in cari_gerakan(query):
        if e.get("teknik"):
            hasil.append(Chunk(f"teknik:{e['nama']}", format_teknik(e), ""))
    for nama in cari_program(query)[:1]:
        hasil.append(Chunk(f"program:{nama}", format_program(nama, data.programs[nama]), ""))
    for nama, d in cari_makanan_relevan(query, top_n=3):
        hasil.append(Chunk(f"makanan:{nama}", format_makanan(nama, d), ""))
    faq_teks = {f["jawaban"]: i for i, f in enumerate(data.faq)}
    for jawaban in cari_faq(query, top_n=2):
        hasil.append(Chunk(f"faq:{faq_teks[jawaban]}", jawaban, ""))
    return hasil


def cari_fakta(query: str) -> list[Chunk]:
    """Fakta paling relevan: hasil kata kunci dulu (paling pasti), lalu hasil makna."""
    hasil = _cari_kata_kunci(query)
    index = get_index(tunggu=False)
    if index is not None:
        try:
            qv = embed([QUERY_TEMPLATE.format(q=query)])[0]
            # Teknik dari pencarian makna: cukup 1 teratas, dan tidak perlu kalau nama gerakan sudah
            # disebut langsung. Dua teknik yang mirip (Deadlift + Barbell Row) membuat model mencampurnya.
            teknik_ada = any(c.kunci.startswith("teknik:") for c in hasil)
            for _, c in index.search(qv):
                if c.kunci.startswith("teknik:"):
                    if teknik_ada:
                        continue
                    teknik_ada = True
                hasil.append(c)
        except (requests.RequestException, KeyError, ValueError, IndexError) as e:
            log.warning("Gagal embed pertanyaan (%s) — pakai kata kunci saja.", e)
    unik: dict[str, Chunk] = {}
    for c in hasil:
        unik.setdefault(c.kunci, c)
    # Teks teknik panjang (±700 karakter): tanpa batas, 4 teknik + riwayat chat bisa melewati
    # num_ctx 4096 dan Ollama membuang awal prompt (persona). Yang paling relevan sudah di depan.
    teknik = [k for k in unik if k.startswith("teknik:")][MAKS_TEKNIK:]
    for k in teknik:
        del unik[k]
    return list(unik.values())[: TOP_K + 2]


def catatan_untuk(query: str) -> str:
    """Fakta relevan dalam bentuk daftar, siap ditaruh di system prompt."""
    return "\n".join(f"- {c.fakta}" for c in cari_fakta(query))
