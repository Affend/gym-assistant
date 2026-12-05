"""Daily Quest: hasil AI divalidasi, cadangan template, recovery saat rest day."""

from datetime import date, datetime
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy import text

from app.services import quests as quest_svc

SENIN = date(2026, 12, 7)    # bulking: dada
MINGGU = date(2026, 12, 6)   # bulking: rest day
DADA = ["Bench Press", "Incline Dumbbell Press", "Chest Fly", "Push Up"]


@pytest.fixture
def hari(monkeypatch):
    """Atur 'hari ini' menurut zona waktu user."""
    def atur(tanggal: date):
        monkeypatch.setattr("app.services.profile.hari_ini", lambda zona="Asia/Jakarta": tanggal)
    atur(SENIN)
    return atur


@pytest.fixture
def ai(monkeypatch):
    """AI palsu: kembalikan `ai.jawaban`, catat prompt & schema yang dikirim."""
    class AIPalsu:
        jawaban: dict = {}
        panggilan: list = []

    palsu = AIPalsu()
    palsu.panggilan = []

    def chat_json(messages, schema, options=None):
        palsu.panggilan.append((messages, schema))
        return palsu.jawaban

    monkeypatch.setattr(quest_svc, "chat_json", chat_json)
    return palsu


def test_tanggal_uji_benar():
    assert SENIN.weekday() == 0 and MINGGU.weekday() == 6


def test_quest_butuh_onboarding(logged_in):
    r = logged_in.get("/quests/today")
    assert r.status_code == 409
    assert "profil" in r.json()["detail"]


def test_quest_dari_ai_divalidasi(onboarded, hari, ai):
    ai.jawaban = {
        "judul": "  Gerbang Dada Terbuka  ",
        "deskripsi": "Hari ini dada, gas pelan-pelan!",
        "tugas": [
            {"latihan": "Bench Press", "set": 10, "rep": "8-10"},        # set dipangkas ke batas rank E
            {"latihan": "Push Up", "set": 2, "rep": "sampai capek"},     # rep aneh → rep default
            {"latihan": "Bench Press", "set": 3, "rep": "12"},           # duplikat → dibuang
            {"latihan": "Gerakan Ngawur", "set": 3, "rep": "10"},        # bukan dari daftar → dibuang
        ],
    }
    q = onboarded.get("/quests/today").json()
    assert q["dibuat_ai"] is True
    assert (q["tipe"], q["jenis"], q["split"], q["status"]) == ("daily", "latihan", "dada", "aktif")
    assert q["judul"] == "Gerbang Dada Terbuka"
    assert q["xp_reward"] == quest_svc.DAILY_XP
    assert q["tanggal"] == "2026-12-07"
    assert datetime.fromisoformat(q["berakhir_at"]) == datetime(2026, 12, 8, tzinfo=ZoneInfo("Asia/Jakarta"))
    assert [(t["nama"], t["target_set"], t["target_rep"]) for t in q["tugas"]] == [
        ("Bench Press", 3, "8-10"),
        ("Push Up", 2, "max"),
    ]
    assert all(isinstance(t["exercise_id"], int) for t in q["tugas"])

    messages, schema = ai.panggilan[0]
    assert schema["properties"]["tugas"]["items"]["properties"]["latihan"]["enum"] == DADA
    assert "Rank E" in messages[1]["content"] and "dada" in messages[1]["content"]


def test_template(onboarded, hari, ai):
    """Hasil AI yang tidak lengkap → quest dari template program."""
    ai.jawaban = {"judul": "Quest tanpa tugas"}
    q = onboarded.get("/quests/today").json()
    assert q["dibuat_ai"] is False
    assert q["judul"] == "Quest Harian: Latihan Dada"
    assert [(t["nama"], t["target_set"], t["target_rep"]) for t in q["tugas"]] == [
        ("Bench Press", 3, "8-10"),           # default 4 set, dibatasi 3 untuk rank E
        ("Incline Dumbbell Press", 3, "10-12"),
        ("Chest Fly", 3, "12-15"),
        ("Push Up", 3, "max"),
    ]


def test_ai_terlalu_sedikit_gerakan_pakai_template(onboarded, hari, ai):
    ai.jawaban = {"judul": "x", "deskripsi": "y", "tugas": [{"latihan": "Chest Fly", "set": 3, "rep": "12"}]}
    assert onboarded.get("/quests/today").json()["dibuat_ai"] is False


def test_ollama_mati_pakai_template(onboarded, hari):
    # Fixture tanpa_ollama membuat chat_json asli gagal dengan OllamaError.
    q = onboarded.get("/quests/today").json()
    assert q["dibuat_ai"] is False
    assert len(q["tugas"]) == 4


def test_rest_day_recovery(onboarded, hari, ai):
    hari(MINGGU)
    q = onboarded.get("/quests/today").json()
    assert (q["jenis"], q["split"], q["dibuat_ai"]) == ("recovery", None, False)
    assert [t["nama"] for t in q["tugas"]] == [t["nama"] for t in quest_svc.RECOVERY_TUGAS]
    assert q["xp_reward"] == quest_svc.DAILY_XP
    assert ai.panggilan == []                 # rest day tidak perlu AI


def test_quest_dibuat_sekali_per_hari(onboarded, hari, ai, database):
    ai.jawaban = {"judul": "A", "deskripsi": "B", "tugas": [
        {"latihan": "Bench Press", "set": 3, "rep": "8"}, {"latihan": "Chest Fly", "set": 3, "rep": "12"}]}
    pertama = onboarded.get("/quests/today").json()
    kedua = onboarded.get("/quests/today").json()
    assert kedua["id"] == pertama["id"] and kedua["tugas"] == pertama["tugas"]
    assert len(ai.panggilan) == 1

    hari(date(2026, 12, 8))                   # besoknya: Selasa = punggung
    besok = onboarded.get("/quests/today").json()
    assert besok["id"] != pertama["id"] and besok["split"] == "punggung"
    with database.connect() as conn:
        assert conn.execute(text("SELECT count(*) FROM user_quests")).scalar_one() == 2


@pytest.mark.parametrize("rep,valid", [
    ("8-10", True), ("12", True), ("max", True), ("60 detik", True), ("20 menit", True),
    ("12 per kaki", True), ("sampai capek", False), ("8 - 10", False), ("", False), ("1000", False),
])
def test_format_rep(rep, valid):
    assert bool(quest_svc._REP_VALID.match(rep)) is valid
