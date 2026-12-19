"""
=========================================================================
 GYM ASSISTANT API SERVER — FastAPI
=========================================================================
CARA JALANKAN (dari folder backend):
    uvicorn app.main:app --reload --port 8000

CARA TEST browser:
    http://localhost:8000/docs

POST /chat di sini rule-based (tanpa LLM, tanpa login) untuk demo cepat.
Chat Buddy asli (Ollama, streaming, tahu profil user) ada di POST /chat/stream.
=========================================================================
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.config import get_settings
from app.data import get_data, load_data
from app.middleware import Pengaman
from app.routers import admin, auth, chat as chat_router, langganan, profile, quests, referensi, workouts
from app.security import check_auth_config
from app.services.retrieval import panaskan_index
from app.services.xp import AksiDitolak
from app.services.gym import (
    cari_faq, cari_program, cari_makanan_relevan, generate_weekly_schedule,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Cek konfigurasi & muat data gym sekali saat start. Kalau .env salah,
    # server langsung gagal start dengan pesan jelas (bukan error di tengah request).
    if get_settings().database_url:
        check_auth_config()
    load_data()
    panaskan_index()
    yield


app = FastAPI(
    title="Gym Assistant API",
    description="API chatbot gym & nutrisi",
    version="3.0.0",
    lifespan=lifespan,
    # Di production daftar lengkap endpoint tidak perlu dibuka untuk umum.
    **({"docs_url": None, "redoc_url": None, "openapi_url": None} if get_settings().di_vercel else {}),
)


class BuangAwalanApi:
    """Di Vercel, request ke /api/* diteruskan ke backend apa adanya (path tetap /api/...),
    sedangkan route di sini tanpa /api. Middleware ini membuang awalan itu. Di lokal, rewrite
    Next.js sudah membuangnya, jadi middleware ini tidak berbuat apa-apa."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] in ("http", "websocket"):
            path = scope["path"]
            if path == "/api" or path.startswith("/api/"):
                scope = dict(scope)
                scope["path"] = path[4:] or "/"
                raw = scope.get("raw_path")
                if raw and raw.startswith(b"/api"):
                    scope["raw_path"] = raw[4:] or b"/"
        await self.app(scope, receive, send)


app.add_middleware(BuangAwalanApi)

# Frontend (Next.js) di origin lain butuh CORS + credentials supaya cookie login ikut terkirim.
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)

# Ditambahkan terakhir = lapisan paling luar, jadi berlaku untuk semua respons.
app.add_middleware(Pengaman)

app.include_router(auth.router)
app.include_router(profile.router)
app.include_router(chat_router.router)
app.include_router(quests.router)
app.include_router(workouts.router)
app.include_router(referensi.router)
app.include_router(admin.router)
app.include_router(langganan.router)


@app.exception_handler(AksiDitolak)
def _aksi_ditolak(_: Request, e: AksiDitolak):
    # Transaksi otomatis dibatalkan saat sesi DB request ditutup tanpa commit.
    return JSONResponse(status_code=e.status, content={"detail": str(e)})


class ChatRequest(BaseModel):
    pertanyaan: str = Field(max_length=500)

class ChatResponse(BaseModel):
    jawaban: str
    program_ditemukan: list = []

class JadwalRequest(BaseModel):
    program: str = Field(max_length=100)
    berat_badan_kg: float = Field(gt=0, le=400)
    tinggi_cm: float = Field(default=170, gt=0, le=260)
    usia: int = Field(default=22, ge=1, le=120)
    jenis_kelamin: str = Field(default="pria", max_length=20)


def _format_makanan(nama, data):
    return (
        f"{nama.replace('_', ' ').title()}: "
        f"{data['protein']}g protein, {data['karbo']}g karbo, "
        f"{data['lemak']}g lemak, {data['kalori']} kkal per {data['unit']}"
    )


def _jawab_dari_dataset(pertanyaan: str) -> tuple:
    """
    Mesin jawaban rule-based.
    Return: (jawaban: str, program_ditemukan: list)

    URUTAN PRIORITAS:
    1. Program spesifik (pakai cari_program() yang sudah diperbaiki)
    2. Makanan spesifik
    3. FAQ umum
    4. Daftar program / makanan
    5. Sapaan
    6. Fallback
    """
    q = pertanyaan.lower().strip()

    # ------------------------------------------------------------------
    # 1. CEK PROGRAM — pakai cari_program() yang berbasis alias & skor
    # ------------------------------------------------------------------
    program_cocok = cari_program(q)
    if program_cocok:
        # Ambil program paling relevan (skor tertinggi)
        nama = program_cocok[0]
        data = get_data().programs[nama]
        split_str = ", ".join(g or "istirahat" for g in data["split_latihan"])
        surplus_info = "surplus" if data["kalori_multiplier"] > 1 else "defisit"
        persen = abs(round((data["kalori_multiplier"] - 1) * 100))
        jawaban = (
            f"Program {nama.replace('_', ' ').upper()}:\n"
            f"{data['deskripsi']}\n\n"
            f"Target kalori  : {surplus_info} {persen}% dari TDEE kamu\n"
            f"Target protein : {data['protein_per_kg']} g per kg berat badan\n"
            f"Frekuensi makan: {data['meals_per_day']}x sehari\n"
            f"Split latihan  : {split_str}\n\n"
            f"Mau generate jadwal mingguan lengkap?\n"
            f"Ketik: jadwal {nama} <berat_badan>"
        )
        return jawaban, program_cocok

    # ------------------------------------------------------------------
    # 2. CEK MAKANAN SPESIFIK
    # ------------------------------------------------------------------
    makanan = cari_makanan_relevan(q, top_n=5)
    if makanan:
        if len(makanan) == 1:
            nama, data = makanan[0]
            return (
                f"Info gizi {nama.replace('_', ' ').title()}:\n"
                f"- Protein : {data['protein']}g\n"
                f"- Karbo   : {data['karbo']}g\n"
                f"- Lemak   : {data['lemak']}g\n"
                f"- Kalori  : {data['kalori']} kkal per {data['unit']}\n"
                f"- Kategori: {data['kategori']}"
            ), []
        baris = [_format_makanan(n, d) for n, d in makanan]
        return "Data gizi makanan:\n" + "\n".join(baris), []

    # ------------------------------------------------------------------
    # 3. CEK FAQ UMUM
    # ------------------------------------------------------------------
    faq = cari_faq(q, top_n=1)
    if faq:
        return faq[0], []

    # ------------------------------------------------------------------
    # 4. DAFTAR PROGRAM
    # ------------------------------------------------------------------
    if any(k in q for k in ["program apa", "pilihan program", "list program", "program tersedia", "ada program apa"]):
        baris = [
            f"- {nama.replace('_', ' ').upper()}: {data['deskripsi']}"
            for nama, data in get_data().programs.items()
        ]
        return "Program yang tersedia:\n" + "\n".join(baris), []

    # ------------------------------------------------------------------
    # 5. DAFTAR MAKANAN PER KATEGORI
    # ------------------------------------------------------------------
    kategori_map = {"protein": "protein", "karbo": "karbo", "karbohidrat": "karbo",
                    "lemak": "lemak", "sayur": "sayur", "sayuran": "sayur"}
    for kata, kat in kategori_map.items():
        if kata in q and any(w in q for w in ["apa saja", "list", "daftar", "contoh"]):
            makanan_kat = [_format_makanan(n, d) for n, d in get_data().foods.items() if d["kategori"] == kat]
            return f"Sumber {kat} dalam database:\n" + "\n".join(makanan_kat), []

    # ------------------------------------------------------------------
    # 6. SAPAAN
    # ------------------------------------------------------------------
    if any(k in q for k in ["halo", "hai", "hello", "hi", "selamat pagi", "selamat sore"]):
        return (
            "Halo! Saya Buddy, AI Buddy di Gym Assistant.\n"
            "Tanya apa saja soal program, makanan, atau nutrisi.\n"
            "Contoh: 'apa itu diet body contest?', 'protein dada ayam berapa?'"
        ), []

    # ------------------------------------------------------------------
    # 7. FALLBACK
    # ------------------------------------------------------------------
    return (
        "Pertanyaan itu belum ada di database saya.\n"
        "Coba tanya soal:\n"
        "- Program: bulking, cutting, diet body contest, bulking contest prep, diet extreme\n"
        "- Gizi makanan: 'protein dada ayam', 'kalori oatmeal'\n"
        "- Topik gym: 'apa itu tdee', 'kapan makan sebelum latihan'\n"
        "- Generate jadwal: 'jadwal bulking 70'"
    ), []


# =========================================================================
# ENDPOINT
# =========================================================================

@app.get("/")
def root():
    return {
        "status": "Gym Assistant API aktif",
        "versi": app.version,
        "sumber_data": get_data().source,
        "program_tersedia": list(get_data().programs.keys()),
    }


@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    if not req.pertanyaan.strip():
        raise HTTPException(status_code=400, detail="Pertanyaan tidak boleh kosong")
    jawaban, program_cocok = _jawab_dari_dataset(req.pertanyaan)
    return ChatResponse(jawaban=jawaban, program_ditemukan=program_cocok)


@app.post("/jadwal")
def buat_jadwal(req: JadwalRequest):
    try:
        return generate_weekly_schedule(
            program=req.program,
            berat_badan_kg=req.berat_badan_kg,
            tinggi_cm=req.tinggi_cm,
            usia=req.usia,
            jenis_kelamin=req.jenis_kelamin,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/program")
def list_program():
    return {
        nama: {"deskripsi": data["deskripsi"], "alias": data.get("alias", [])}
        for nama, data in get_data().programs.items()
    }


@app.get("/makanan/{nama}")
def info_makanan(nama: str):
    nama_lower = nama.lower()
    if nama_lower not in get_data().foods:
        mirip = [k for k in get_data().foods if nama_lower in k or k in nama_lower]
        detail = f"Mungkin maksudnya: {mirip}" if mirip else f"'{nama}' tidak ada di database"
        raise HTTPException(status_code=404, detail=detail)
    return {"nama": nama_lower, **get_data().foods[nama_lower]}


@app.get("/makanan")
def list_makanan(kategori: str = None):
    if kategori:
        hasil = {k: v for k, v in get_data().foods.items() if v["kategori"] == kategori}
        if not hasil:
            raise HTTPException(status_code=404,
                detail=f"Kategori '{kategori}' tidak ada. Pilihan: protein, karbo, lemak, sayur")
        return hasil
    return get_data().foods