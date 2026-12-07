"""Chat Buddy streaming (SSE) — model diganti versi palsu."""

import json
import uuid

import pytest
from sqlalchemy import text

from app.services.ai import OllamaError
from tests.conftest import AKUN


def events(r) -> list[tuple[str, dict]]:
    assert r.status_code == 200, r.text
    assert r.headers["content-type"].startswith("text/event-stream")
    assert "no-transform" in r.headers["cache-control"]  # jangan di-gzip proxy: token harus mengalir
    hasil = []
    for blok in r.text.strip().split("\n\n"):
        baris = dict(line.split(": ", 1) for line in blok.splitlines())
        hasil.append((baris["event"], json.loads(baris["data"])))
    return hasil


@pytest.fixture
def model(monkeypatch):
    """Model palsu: mencatat pesan yang dikirim, menjawab 'Halo bro!' dalam 2 potongan."""
    panggilan: list[list[dict]] = []

    def stream_chat(messages, options=None):
        panggilan.append(messages)
        yield "Halo "
        yield "bro!"

    monkeypatch.setattr("app.routers.chat.stream_chat", stream_chat)
    return panggilan


def kirim(client, pesan, conversation_id=None):
    body = {"pesan": pesan}
    if conversation_id:
        body["conversation_id"] = conversation_id
    return events(client.post("/chat/stream", json=body))


def test_stream_dan_percakapan_tersimpan(logged_in, model):
    ev = kirim(logged_in, "protein dada ayam berapa?")
    assert [e for e, _ in ev] == ["meta", "token", "token", "done"]
    assert "".join(d["teks"] for e, d in ev if e == "token") == "Halo bro!"
    conv_id = ev[0][1]["conversation_id"]
    assert isinstance(ev[-1][1]["message_id"], int)

    daftar = logged_in.get("/chat/conversations").json()
    assert [(c["id"], c["judul"]) for c in daftar] == [(conv_id, "protein dada ayam berapa?")]

    detail = logged_in.get(f"/chat/conversations/{conv_id}").json()
    assert [(m["role"], m["isi"]) for m in detail["pesan"]] == [
        ("user", "protein dada ayam berapa?"),
        ("assistant", "Halo bro!"),
    ]

    sistem = model[0][0]["content"]
    assert "Nama: Hunter Baru" in sistem
    assert "belum mengisi profil" in sistem
    assert "Dada Ayam (per 100g): 165 kkal" in sistem          # fakta hasil pencarian
    assert model[0][-1] == {"role": "user", "content": "protein dada ayam berapa?"}


def test_riwayat_dikirim_ke_model(logged_in, model):
    conv_id = kirim(logged_in, "halo")[0][1]["conversation_id"]
    ev = kirim(logged_in, "kalau tempe?", conv_id)
    assert ev[0][1]["conversation_id"] == conv_id
    assert [(m["role"], m["content"]) for m in model[1][1:]] == [
        ("user", "halo"),
        ("assistant", "Halo bro!"),
        ("user", "kalau tempe?"),
    ]
    assert len(logged_in.get("/chat/conversations").json()) == 1


def test_riwayat_dibatasi(logged_in, model, monkeypatch):
    from app.config import get_settings

    monkeypatch.setattr(get_settings(), "chat_history_limit", 2)
    conv_id = kirim(logged_in, "satu")[0][1]["conversation_id"]
    kirim(logged_in, "dua", conv_id)
    kirim(logged_in, "tiga", conv_id)
    assert [m["content"] for m in model[2][1:]] == ["dua", "Halo bro!", "tiga"]


def test_buddy_tahu_profil_user(jam, onboarded, model):
    kirim(onboarded, "hari ini latihan apa?")
    sistem = model[0][0]["content"]
    assert "Program: bulking" in sistem
    assert "protein 140 g" in sistem
    assert "Jadwal latihannya hari ini (Senin): dada — Bench Press 4x8-10" in sistem
    assert "Daily quest-nya" not in sistem
    assert "Belum ada latihan yang tercatat" in sistem

    # Setelah quest dibuat, Buddy tahu isi quest-nya (di tes: dari template, Ollama mati).
    onboarded.get("/quests/today")
    kirim(onboarded, "quest gue apa?")
    assert "Daily quest-nya hari ini (aktif): Bench Press 3x8-10" in model[1][0]["content"]


def test_buddy_tahu_rest_day(jam, onboarded, model):
    jam.maju(days=-1)   # Minggu
    onboarded.get("/quests/today")
    kirim(onboarded, "hari ini ngapain?")
    sistem = model[0][0]["content"]
    assert "Hari ini (Minggu) jadwalnya rest day." in sistem
    assert "Stretching / mobility 10 menit" in sistem


def test_buddy_tahu_halaman_yang_dibuka(logged_in, model):
    events(logged_in.post("/chat/stream", json={"pesan": "istirahat antar set berapa lama?", "halaman": "latihan"}))
    sistem = model[0][0]["content"]
    assert "### YANG SEDANG DIA BUKA DI APLIKASI" in sistem
    assert "halaman Latihan" in sistem

    kirim(logged_in, "halo")  # tanpa halaman → bagian konteks halaman tidak ada
    assert "YANG SEDANG DIA BUKA" not in model[1][0]["content"]

    r = logged_in.post("/chat/stream", json={"pesan": "halo", "halaman": "admin"})
    assert r.status_code == 422


def test_halaman_jadwal_menyertakan_jadwal_seminggu(jam, onboarded, model):
    events(onboarded.post("/chat/stream", json={"pesan": "jelasin jadwalku", "halaman": "jadwal"}))
    sistem = model[0][0]["content"]
    assert "### JADWAL LATIHAN MILIKNYA (SENIN SAMPAI MINGGU)" in sistem
    assert "Program bulking, Rank E (maksimal 3 set per gerakan)." in sistem
    assert "- Senin: latihan dada — Bench Press 3x8-10" in sistem and "← hari ini" in sistem
    assert "- Minggu: rest day (pemulihan)" in sistem

    kirim(onboarded, "jelasin jadwalku")  # halaman lain → hanya rencana hari ini
    assert "JADWAL LATIHAN MILIKNYA" not in model[1][0]["content"]


def test_error_ollama_dikirim_sebagai_event(logged_in, monkeypatch, database):
    def putus_di_tengah(messages, options=None):
        yield "Dada ayam itu "
        raise OllamaError("Koneksi ke Ollama terputus di tengah jawaban.")

    monkeypatch.setattr("app.routers.chat.stream_chat", putus_di_tengah)
    ev = kirim(logged_in, "protein dada ayam?")
    assert [e for e, _ in ev] == ["meta", "token", "error", "done"]
    assert "terputus" in ev[2][1]["pesan"]
    # Jawaban setengah jalan tetap disimpan supaya riwayat konsisten.
    conv_id = ev[0][1]["conversation_id"]
    isi = [m["isi"] for m in logged_in.get(f"/chat/conversations/{conv_id}").json()["pesan"]]
    assert isi == ["protein dada ayam?", "Dada ayam itu "]


def test_ollama_mati_tidak_menyimpan_jawaban_kosong(logged_in):
    # Fixture tanpa_ollama membuat panggilan ke Ollama selalu gagal.
    ev = kirim(logged_in, "halo")
    assert [e for e, _ in ev] == ["meta", "error", "done"]
    assert ev[-1][1]["message_id"] is None
    conv_id = ev[0][1]["conversation_id"]
    assert len(logged_in.get(f"/chat/conversations/{conv_id}").json()["pesan"]) == 1


def test_percakapan_orang_lain_tidak_bisa_diakses(logged_in, model):
    conv_id = kirim(logged_in, "rahasia gue")[0][1]["conversation_id"]
    logged_in.post("/auth/logout")
    r = logged_in.post("/auth/register", json={**AKUN, "email": "lain@example.com"})
    assert r.status_code == 201

    assert logged_in.get("/chat/conversations").json() == []
    assert logged_in.get(f"/chat/conversations/{conv_id}").status_code == 404
    assert logged_in.delete(f"/chat/conversations/{conv_id}").status_code == 404
    r = logged_in.post("/chat/stream", json={"pesan": "hai", "conversation_id": conv_id})
    assert r.status_code == 404
    assert logged_in.get(f"/chat/conversations/{uuid.uuid4()}").status_code == 404


def test_hapus_percakapan(logged_in, model, database):
    conv_id = kirim(logged_in, "halo")[0][1]["conversation_id"]
    assert logged_in.delete(f"/chat/conversations/{conv_id}").status_code == 204
    assert logged_in.get("/chat/conversations").json() == []
    assert logged_in.get(f"/chat/conversations/{conv_id}").status_code == 404
    with database.connect() as conn:
        assert conn.execute(text("SELECT count(*) FROM chat_messages")).scalar_one() == 0


def test_chat_butuh_login_dan_pesan_valid(client, logged_in):
    assert logged_in.post("/chat/stream", json={"pesan": "   "}).status_code == 422
    assert logged_in.post("/chat/stream", json={"pesan": "x" * 2001}).status_code == 422
    logged_in.post("/auth/logout")
    assert client.post("/chat/stream", json={"pesan": "halo"}).status_code == 401
    assert client.get("/chat/conversations").status_code == 401
