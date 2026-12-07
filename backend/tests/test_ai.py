"""Klien Ollama: stream_chat membaca potongan JSON per baris dari /api/chat."""

import json

from app.services import ai


class ResponsPalsu:
    """Pengganti requests.Response untuk stream: mengeluarkan baris JSON seperti Ollama."""

    def __init__(self, potongan: list[str]):
        self.baris = [json.dumps({"message": {"content": p}, "done": False}).encode() for p in potongan]
        self.baris.append(json.dumps({"message": {"content": ""}, "done": True}).encode())
        self.dibaca = 0
        self.ditutup = False

    def iter_lines(self):
        for b in self.baris:
            self.dibaca += 1
            yield b

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.ditutup = True


def pasang(monkeypatch, potongan: list[str]) -> ResponsPalsu:
    respons = ResponsPalsu(potongan)
    monkeypatch.setattr(ai, "_post", lambda payload, *, stream: respons)
    return respons


def test_stream_mengalirkan_potongan(monkeypatch):
    pasang(monkeypatch, ["Halo ", "bro! 💪", " Gas → latihan."])
    assert list(ai.stream_chat([])) == ["Halo ", "bro! 💪", " Gas → latihan."]


def test_huruf_mandarin_nyasar_menghentikan_jawaban(monkeypatch):
    respons = pasang(monkeypatch, ["Itu di luar ", "urusan gue, dipang", "呼喊一声", "，打破", "沉默"])
    assert list(ai.stream_chat([])) == ["Itu di luar ", "urusan gue, dipang"]
    assert respons.dibaca == 3 and respons.ditutup   # sisa stream tidak dibaca, koneksi ditutup


def test_huruf_nyasar_di_tengah_potongan(monkeypatch):
    pasang(monkeypatch, ["Protein tempe 19 g ", "per 100 g，蛋白质"])
    assert list(ai.stream_chat([])) == ["Protein tempe 19 g ", "per 100 g"]

    pasang(monkeypatch, ["Mantap!", "한국어"])  # potongan yang seluruhnya nyasar tidak dikirim
    assert list(ai.stream_chat([])) == ["Mantap!"]
