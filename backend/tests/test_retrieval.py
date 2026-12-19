"""Pencarian fakta (kata kunci + makna) dengan embedder palsu — tanpa Ollama & database."""

import pytest
import requests

from app.data import seed_data
from app.services import retrieval
from app.services.retrieval import SemanticIndex, build_chunks, cari_fakta, catatan_untuk

# Embedder palsu: tiap dimensi = satu "makna". Teks yang menyebut salah satu kata
# dalam kelompok yang sama dianggap mirip — meniru embedding asli untuk parafrase.
MAKNA = [
    ("program cutting", "kegendutan"),
    ("dada ayam",),
    ("tempe", "protein nabati"),
    ("barbel",),   # cocok dengan teknik Bench Press, Deadlift, Squat, Barbell Row, ...
]


def embed_palsu(texts):
    vektor = []
    for t in texts:
        t = t.lower()
        vektor.append([1.0 if any(k in t for k in kelompok) else 0.0 for kelompok in MAKNA] + [0.05])
    return vektor


@pytest.fixture
def embedder(monkeypatch, data_seed):
    panggilan = []

    def embed(texts):
        panggilan.append(len(texts))
        return embed_palsu(texts)

    monkeypatch.setattr(retrieval, "embed", embed)
    return panggilan


def kunci(query):
    return [c.kunci for c in cari_fakta(query)]


def test_chunk_mencakup_semua_data(data_seed):
    chunks = build_chunks(data_seed)
    gerakan = sum(len(d) for d in data_seed.exercises.values())   # tiap gerakan punya chunk teknik
    jumlah = len(data_seed.foods) + len(data_seed.programs) + len(data_seed.exercises) + gerakan + len(data_seed.faq)
    assert len(chunks) == jumlah
    assert len({c.kunci for c in chunks}) == jumlah
    assert all(c.fakta and c.teks_embed for c in chunks)


def test_semua_gerakan_punya_teknik():
    nama = [e["nama"] for sumber in (seed_data.EXERCISES, seed_data.EXERCISES_TAMBAHAN)
            for daftar in sumber.values() for e in daftar]
    assert len(nama) == len(set(nama)) == 53
    assert set(seed_data.TEKNIK) == set(nama)
    assert all(len(t) > 150 and "Kesalahan umum" in t for t in seed_data.TEKNIK.values())


def test_semua_gerakan_punya_alat_dan_persen_otot():
    nama = {e["nama"] for sumber in (seed_data.EXERCISES, seed_data.EXERCISES_TAMBAHAN)
            for daftar in sumber.values() for e in daftar}
    assert set(seed_data.DETAIL) == nama
    for n, (alat, otot) in seed_data.DETAIL.items():
        assert alat in seed_data.ALAT_LABEL, n
        assert set(otot) <= set(seed_data.OTOT_LABEL), n
        assert sum(otot.values()) == 100, n
        assert list(otot.values()) == sorted(otot.values(), reverse=True), n   # otot terbesar dulu


def test_variasi_tidak_masuk_daftar_latihan_program(data_seed):
    fakta = retrieval.format_latihan("kaki", data_seed.exercises["kaki"])
    program, variasi = fakta.split(". Variasi lain: ")
    assert "Squat 4x8-10" in program and "Goblet Squat" not in program
    assert "Goblet Squat" in variasi and "Hip Thrust" in variasi


def test_teknik_gerakan_dicari_dari_nama(data_seed):
    # Pertanyaan dari tombol "Tanya Buddy cara ... yang benar" di halaman Latihan.
    assert kunci("Gimana form Bench Press yang benar? Kasih poin pentingnya.")[0] == "teknik:Bench Press"
    assert "Teknik Bench Press yang benar: Dorong barbel ke atas" in catatan_untuk("form bench press gimana?")
    assert kunci("cara push-up yg bener")[0] == "teknik:Push Up"
    assert kunci("pushup sama pull ups bedanya apa")[:2] == ["teknik:Push Up", "teknik:Pull Up"]
    assert kunci("lunge itu ngapain")[0] == "teknik:Lunges"
    assert kunci("bench press vs incline dumbbell press")[:2] == ["teknik:Incline Dumbbell Press", "teknik:Bench Press"]
    assert not [k for k in kunci("bajunya dipakai buat lari") if k.startswith("teknik:")]   # "dipakai" ≠ dips
    # Nama yang cuma bagian dari nama lain yang disebut tidak ikut: "squat" di "goblet squat".
    assert [k for k in kunci("goblet squat aman buat pemula?") if k.startswith("teknik:")] == ["teknik:Goblet Squat"]
    assert [k for k in kunci("dumbbell bench press atau bench press?") if k.startswith("teknik:")] == [
        "teknik:Dumbbell Bench Press", "teknik:Bench Press"]
    assert kunci("chest press di mesin gimana")[0] == "teknik:Chest Press Machine"


def test_teknik_menyertakan_persen_otot(data_seed):
    catatan = catatan_untuk("form bench press gimana?")
    assert "Perkiraan otot yang bekerja: dada 55%, trisep 25%, bahu depan 20%." in catatan


def test_teknik_dibatasi_supaya_prompt_tidak_kepanjangan(monkeypatch, data_seed):
    banyak = [retrieval.Chunk(f"teknik:{n}", n, "") for n in ("A", "B", "C", "D")]
    monkeypatch.setattr(retrieval, "_cari_kata_kunci", lambda q: [*banyak, retrieval.Chunk("faq:1", "x", "")])
    assert kunci("apa saja") == ["teknik:A", "teknik:B", "faq:1"]


def test_teknik_dari_makna_cukup_satu(embedder):
    teknik = [k for k in kunci("cara angkat barbel yang aman?") if k.startswith("teknik:")]
    assert len(teknik) == 1
    # Nama gerakan disebut langsung → teknik dari kata kunci saja, makna tidak menambah teknik lain.
    assert [k for k in kunci("form deadlift pakai barbel") if k.startswith("teknik:")] == ["teknik:Deadlift"]


def test_makna_menemukan_parafrase(embedder):
    query = "kegendutan nih bro"
    # Prasyarat: kata kunci saja TIDAK menemukan program cutting untuk kalimat ini.
    assert "program:cutting" not in [c.kunci for c in retrieval._cari_kata_kunci(query)]
    assert "program:cutting" in kunci(query)


def test_kata_kunci_duluan_dan_tanpa_duplikat(embedder):
    hasil = kunci("protein dada ayam berapa?")
    assert hasil[0] == "makanan:dada_ayam"
    assert hasil.count("makanan:dada_ayam") == 1
    assert len(hasil) <= retrieval.TOP_K + 2
    assert "Dada Ayam (per 100g): 165 kkal, protein 31 g" in catatan_untuk("protein dada ayam berapa?")


def test_embedding_mati_pakai_kata_kunci_dan_tidak_dicoba_terus(monkeypatch, data_seed):
    panggilan = []

    def embed_rusak(texts):
        panggilan.append(1)
        raise requests.ConnectionError("mati")

    monkeypatch.setattr(retrieval, "embed", embed_rusak)
    assert kunci("protein dada ayam") == kunci("protein dada ayam")
    assert "makanan:dada_ayam" in kunci("protein dada ayam")
    assert len(panggilan) == 1, "index gagal seharusnya tidak dibangun ulang tiap pertanyaan"

    retrieval.reset_index()
    kunci("protein dada ayam")
    assert len(panggilan) == 2


def test_index_dibangun_sekali(embedder):
    kunci("tempe")
    kunci("dada ayam")
    # 1x embed semua chunk + 1x embed tiap pertanyaan
    assert len(embedder) == 3
    assert embedder[0] > 50


def test_semantic_index_min_score_margin_top_k():
    chunks = [retrieval.Chunk(str(i), str(i), str(i)) for i in range(4)]
    # cosine terhadap [1, 0]: 1.0, 0.96, 0.8, 0.0
    index = SemanticIndex(chunks, [[1, 0], [0.96, 0.28], [0.8, 0.6], [0, 1]])

    def cari(qv, **kw):
        return [c.kunci for _, c in index.search(qv, **kw)]

    assert cari([1, 0], top_k=2, min_score=0.5, margin=1) == ["0", "1"]          # top_k
    assert cari([1, 0], top_k=4, min_score=0.5, margin=1) == ["0", "1", "2"]     # min_score
    assert cari([1, 0], top_k=4, min_score=0.5, margin=0.1) == ["0", "1"]        # dekat yang terbaik saja
    assert cari([0.3, -1], top_k=4, min_score=0.5) == []                          # semua jauh


def test_index_dibangun_di_latar_tidak_menahan_request(monkeypatch, data_seed):
    import threading

    mulai, lanjut = threading.Event(), threading.Event()

    def embed_lambat(texts):
        if len(texts) > 1:          # membangun index
            mulai.set()
            lanjut.wait(5)
        return embed_palsu(texts)

    monkeypatch.setattr(retrieval, "embed", embed_lambat)
    retrieval.panaskan_index()
    assert mulai.wait(5)
    # Selama index dibangun, pencarian tetap jalan dengan kata kunci (tidak ikut menunggu).
    assert retrieval.get_index(tunggu=False) is None
    assert "makanan:dada_ayam" in kunci("protein dada ayam")
    lanjut.set()
    assert retrieval.get_index() is not None
