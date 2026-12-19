"""Langganan berbayar: paket, checkout, webhook Midtrans, batas chat per paket, jadwal makan."""

import hashlib
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import text

from app.config import get_settings
from app.services.pembatas import Batas

KUNCI = "SB-Mid-server-kunci-tes"


@pytest.fixture
def uji_bayar(monkeypatch):
    """Mode pembayaran pura-pura (seperti di komputer pengembang)."""
    monkeypatch.setattr(get_settings(), "pembayaran_uji", True)
    monkeypatch.delenv("VERCEL", raising=False)


@pytest.fixture
def midtrans(monkeypatch):
    """Midtrans terpasang; permintaan ke Midtrans diganti versi palsu."""
    monkeypatch.setattr(get_settings(), "midtrans_server_key", KUNCI)
    dikirim = []

    class Jawab:
        def raise_for_status(self):
            pass

        def json(self):
            return {"token": "t", "redirect_url": "https://app.sandbox.midtrans.com/snap/v4/redirection/t"}

    def post(url, json, auth, timeout):
        dikirim.append({"url": url, "json": json, "auth": auth})
        return Jawab()

    monkeypatch.setattr("app.services.langganan.requests.post", post)
    return dikirim


def notifikasi(order_id, jumlah, status="settlement", kunci=KUNCI, **lain):
    data = {"order_id": order_id, "status_code": "200", "gross_amount": f"{jumlah}.00",
            "transaction_status": status, "payment_type": "qris", **lain}
    data["signature_key"] = hashlib.sha512(
        f"{order_id}200{data['gross_amount']}{kunci}".encode()).hexdigest()
    return data


def test_tanpa_pembayaran_semua_terbuka(onboarded):
    daftar = onboarded.get("/langganan/paket").json()
    assert daftar["berbayar_aktif"] is False
    assert [p["kode"] for p in daftar["paket"]] == ["gratis", "premium", "pro"]
    saya = onboarded.get("/langganan/saya").json()
    assert saya["paket"] == "pro" and saya["coach_suara"] is True
    assert onboarded.post("/langganan/checkout", json={"paket": "premium", "periode": "bulan"}).status_code == 409
    assert len(onboarded.get("/me/menu").json()["hari"]) == 7


def test_bayar_uji_mengaktifkan_premium(onboarded, uji_bayar):
    assert onboarded.get("/langganan/saya").json()["paket"] == "gratis"
    r = onboarded.post("/langganan/checkout", json={"paket": "premium", "periode": "bulan"})
    assert r.status_code == 200, r.text
    pesanan = r.json()
    assert pesanan["jumlah"] == 39_000 and pesanan["url"] == f"/premium?uji={pesanan['order_id']}"
    saya = onboarded.post(f"/langganan/uji/{pesanan['order_id']}").json()
    assert saya["paket"] == "premium" and saya["menu_mingguan"] and not saya["coach_suara"]
    assert saya["riwayat"][0]["status"] == "lunas"
    assert 29 <= (datetime.fromisoformat(saya["berakhir"]) - datetime.now(timezone.utc)).days <= 30


def test_bayar_uji_mati_di_vercel(onboarded, uji_bayar, monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    assert onboarded.get("/langganan/paket").json()["berbayar_aktif"] is False
    assert onboarded.post("/langganan/uji/GA-apa-saja").status_code == 404


def test_tidak_bisa_turun_paket_selama_pro_aktif(onboarded, uji_bayar):
    order = onboarded.post("/langganan/checkout", json={"paket": "pro", "periode": "bulan"}).json()["order_id"]
    onboarded.post(f"/langganan/uji/{order}")
    r = onboarded.post("/langganan/checkout", json={"paket": "premium", "periode": "tahun"})
    assert r.status_code == 409 and "Pro Coach" in r.json()["detail"]


def test_checkout_midtrans_dan_webhook(onboarded, midtrans, database):
    r = onboarded.post("/langganan/checkout", json={"paket": "pro", "periode": "tahun"})
    assert r.status_code == 200, r.text
    order, jumlah = r.json()["order_id"], r.json()["jumlah"]
    assert jumlah == 599_000 and r.json()["url"].startswith("https://app.sandbox.midtrans.com/")
    kirim = midtrans[0]
    assert kirim["auth"] == (KUNCI, "") and kirim["json"]["transaction_details"] == {"order_id": order, "gross_amount": jumlah}
    assert "customer_details" not in kirim["json"]  # data pribadi tidak ikut dikirim
    # Bukan dari Midtrans → ditolak; jumlah dicurangi → tidak diproses.
    assert onboarded.post("/langganan/midtrans", json=notifikasi(order, jumlah, kunci="palsu")).status_code == 403
    assert onboarded.post("/langganan/midtrans", json=notifikasi(order, 1000)).json()["ok"] is False
    assert onboarded.get("/langganan/saya").json()["paket"] == "gratis"
    # Sah: aktif setahun. Notifikasi berulang tidak menambah masa aktif.
    for _ in range(2):
        hasil = onboarded.post("/langganan/midtrans", json=notifikasi(order, jumlah))
        assert hasil.json() == {"ok": True, "status": "lunas"}
    saya = onboarded.get("/langganan/saya").json()
    assert saya["paket"] == "pro" and saya["riwayat"][0]["metode"] == "qris"
    assert 364 <= (datetime.fromisoformat(saya["berakhir"]) - datetime.now(timezone.utc)).days <= 365
    # Status buruk yang datang belakangan tidak membatalkan pembayaran yang sudah lunas.
    assert onboarded.post("/langganan/midtrans", json=notifikasi(order, jumlah, "expire")).json()["status"] == "lunas"


def test_pembayaran_kedaluwarsa(onboarded, midtrans):
    r = onboarded.post("/langganan/checkout", json={"paket": "premium", "periode": "bulan"}).json()
    assert onboarded.post("/langganan/midtrans", json=notifikasi(r["order_id"], r["jumlah"], "expire")).json()["status"] == "kedaluwarsa"
    assert onboarded.get("/langganan/saya").json()["paket"] == "gratis"


def test_langganan_habis_kembali_gratis(onboarded, uji_bayar, database):
    order = onboarded.post("/langganan/checkout", json={"paket": "premium", "periode": "bulan"}).json()["order_id"]
    onboarded.post(f"/langganan/uji/{order}")
    with database.begin() as c:
        c.execute(text("UPDATE langganan SET berakhir = now() - interval '1 minute'"))
    assert onboarded.get("/langganan/saya").json()["paket"] == "gratis"


def test_chat_gratis_dibatasi_15_per_hari(onboarded, uji_bayar, monkeypatch):
    monkeypatch.setattr("app.routers.chat.stream_chat", lambda m, options=None: iter(["ok"]))
    # Batas per menit dilonggarkan: yang diuji batas harian.
    monkeypatch.setattr("app.routers.chat.CHAT_MENIT", Batas("chat-menit", 1000, 60))
    kode = [onboarded.post("/chat/stream", json={"pesan": f"halo {i}"}).status_code for i in range(16)]
    assert kode[:15] == [200] * 15 and kode[15] == 429
    r = onboarded.post("/chat/stream", json={"pesan": "lagi"})
    assert r.status_code == 429 and "Premium" in r.json()["detail"]
    # Naik ke Premium: hitungan hari ini berlanjut, batasnya jadi 150.
    order = onboarded.post("/langganan/checkout", json={"paket": "premium", "periode": "bulan"}).json()["order_id"]
    onboarded.post(f"/langganan/uji/{order}")
    assert onboarded.post("/chat/stream", json={"pesan": "sudah premium"}).status_code == 200


def test_menu_gratis_hanya_hari_ini(onboarded, uji_bayar):
    menu = onboarded.get("/me/menu").json()
    assert menu["lengkap"] is False and menu["belanja"] is None and len(menu["hari"]) == 1
    hari = menu["hari"][0]
    assert hari["tanggal"] == menu["hari_ini"]
    assert len(hari["makan"]) >= 3 and hari["target_minum_ml"] >= 2000
    assert sum(m["ml"] for m in hari["minum"]) >= hari["target_minum_ml"] - 250
    # Kalori & protein mendekati target program.
    assert abs(hari["kalori"] - menu["target_kalori"]) / menu["target_kalori"] < 0.25
    assert hari["protein_g"] >= menu["target_protein_g"] * 0.6
    # Menu tetap sama saat dibuka ulang.
    assert onboarded.get("/me/menu").json() == menu


def test_menu_premium_seminggu_dengan_belanja(onboarded, uji_bayar):
    order = onboarded.post("/langganan/checkout", json={"paket": "premium", "periode": "bulan"}).json()["order_id"]
    onboarded.post(f"/langganan/uji/{order}")
    menu = onboarded.get("/me/menu").json()
    assert menu["lengkap"] and len(menu["hari"]) == 7 and menu["belanja"]
    assert any(h["latihan"] for h in menu["hari"]) and any(not h["latihan"] for h in menu["hari"])
    latihan = next(h for h in menu["hari"] if h["latihan"])
    assert any(m["catatan"] for m in latihan["makan"])


def test_menu_butuh_profil(logged_in):
    assert logged_in.get("/me/menu").status_code == 409
