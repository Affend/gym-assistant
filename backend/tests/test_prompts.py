"""Prompt Buddy — tidak butuh database maupun Ollama."""

from app.services.prompts import PENGINGAT_TOPIK, build_messages, load_fewshot, load_persona


def test_persona_dibaca_dari_modelfile():
    persona = load_persona()
    assert "Buddy" in persona and "Gym Assistant" in persona
    assert '"""' not in persona and not persona.startswith("SYSTEM")


def test_fewshot_berpasangan():
    contoh = load_fewshot()
    assert len(contoh) >= 4 and len(contoh) % 2 == 0
    assert [m["role"] for m in contoh[:2]] == ["user", "assistant"]
    assert any("presiden" in m["content"] for m in contoh), "contoh pertanyaan di luar topik hilang"


def test_susunan_pesan(data_seed):
    riwayat = [{"role": "user", "content": "halo"}, {"role": "assistant", "content": "Halo juga!"}]
    pesan = build_messages(
        "protein tempe berapa?",
        catatan="- Tempe (per 100g): 193 kkal, protein 19 g",
        user_context="Nama: Rani. Level 3, Rank E.",
        riwayat=riwayat,
    )
    assert [m["role"] for m in pesan] == ["system", "user", "assistant", "user"]
    # Pertanyaan dikirim apa adanya — data & aturan tidak ditempel ke pesan user (penyebab bocornya prompt).
    assert pesan[-1] == {"role": "user", "content": "protein tempe berapa?"}

    sistem = pesan[0]["content"]
    for judul in ("### PENGETAHUAN GYM", "### TENTANG TEMAN NGOBROLMU",
                  "### FAKTA YANG PALING NYAMBUNG", "### CONTOH GAYA JAWABANMU"):
        assert judul in sistem
    assert "Nama: Rani" in sistem and "193 kkal" in sistem
    assert "bulking" in sistem and "dada ayam" in sistem   # ringkasan program & makanan
    assert "### CARA KERJA APLIKASI GYM ASSISTANT" in sistem and "Daily quest selesai: +100 XP" in sistem
    # Batas topik diulang paling akhir — model 7B cenderung tetap "membantu" kalau hanya disebut di awal.
    assert sistem.endswith(PENGINGAT_TOPIK)


def test_bagian_opsional_tidak_muncul_kalau_kosong(data_seed):
    sistem = build_messages("halo")[0]["content"]
    assert "TENTANG TEMAN NGOBROLMU" not in sistem
    assert "FAKTA YANG PALING NYAMBUNG" not in sistem
    assert "YANG SEDANG DIA BUKA" not in sistem
