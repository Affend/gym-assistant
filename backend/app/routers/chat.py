"""
Chat Buddy untuk user yang login: jawaban dikirim bertahap (streaming) lewat
Server-Sent Events, riwayat disimpan per percakapan.

Format stream (text/event-stream), urutannya:
  event: meta   data: {"conversation_id": "..."}
  event: token  data: {"teks": "potongan jawaban"}      (berulang)
  event: error  data: {"pesan": "..."}                  (hanya kalau Ollama bermasalah)
  event: done   data: {"message_id": 123 | null}
"""

import json
import uuid
from collections.abc import Iterator

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy import delete, func, select, update

from app.config import get_settings
from app.db import get_sessionmaker
from app.deps import CurrentUser, DbSession
from app.models import ChatConversation, ChatMessage
from app.schemas.chat import ChatIn, ConversationDetail, ConversationOut, MessageOut
from app.services.ai import OllamaError, stream_chat
from app.services.jadwal import ringkas_jadwal
from app.services.langganan import batas_chat_harian, paket_user
from app.services.pembatas import CHAT_MENIT, batasi
from app.services.profile import konteks_user
from app.services.prompts import build_messages
from app.services.retrieval import catatan_untuk

router = APIRouter(prefix="/chat", tags=["chat Buddy"])

JUDUL_MAKS = 60


def _sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def _get_conversation(db: DbSession, user_id: uuid.UUID, conversation_id: uuid.UUID) -> ChatConversation:
    conv = db.get(ChatConversation, conversation_id)
    if conv is None or conv.user_id != user_id:  # milik orang lain = dianggap tidak ada
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Percakapan tidak ditemukan")
    return conv


def _simpan_jawaban(conversation_id: uuid.UUID, isi: str) -> int:
    # Sesi DB baru: sesi milik request sudah tidak dipakai saat stream berjalan.
    with get_sessionmaker()() as db:
        msg = ChatMessage(conversation_id=conversation_id, role="assistant", isi=isi)
        db.add(msg)
        db.execute(
            update(ChatConversation).where(ChatConversation.id == conversation_id).values(updated_at=func.now())
        )
        db.commit()
        return msg.id


@router.post("/stream")
def chat_stream(body: ChatIn, user: CurrentUser, db: DbSession):
    """Kirim pesan ke Buddy. Buddy tahu profil, level, program, dan latihan terakhirmu."""
    batasi(db, (CHAT_MENIT, str(user.id)), pesan="Buddy perlu napas dulu")
    paket = paket_user(db, user)
    pesan_habis = (
        f"Jatah chat paket {paket.nama} ({paket.chat_per_hari} pesan/hari) sudah habis — upgrade di halaman Premium"
        if paket.kode != "pro" else "Buddy perlu napas dulu"
    )
    batasi(db, (batas_chat_harian(paket), str(user.id)), pesan=pesan_habis)
    if body.conversation_id:
        conv = _get_conversation(db, user.id, body.conversation_id)
    else:
        conv = ChatConversation(user_id=user.id, judul=body.pesan[:JUDUL_MAKS])
        db.add(conv)
        db.flush()

    limit = get_settings().chat_history_limit
    terakhir = db.scalars(
        select(ChatMessage)
        .where(ChatMessage.conversation_id == conv.id)
        .order_by(ChatMessage.id.desc())
        .limit(limit)
    ).all()
    riwayat = [{"role": m.role, "content": m.isi} for m in reversed(terakhir)]

    # Di halaman Jadwal pertanyaannya hampir selalu soal minggu ini — beri jadwal lengkap supaya tidak dikarang.
    jadwal = ringkas_jadwal(db, user) if body.halaman == "jadwal" and user.profile is not None else None
    messages = build_messages(
        body.pesan,
        catatan=catatan_untuk(body.pesan) or None,
        user_context=konteks_user(db, user),
        riwayat=riwayat,
        halaman=body.halaman,
        jadwal=jadwal,
    )
    db.add(ChatMessage(conversation_id=conv.id, role="user", isi=body.pesan))
    db.commit()
    conversation_id = conv.id

    def event_stream() -> Iterator[str]:
        yield _sse("meta", {"conversation_id": str(conversation_id)})
        potongan: list[str] = []
        message_id = None
        try:
            for teks in stream_chat(messages):
                potongan.append(teks)
                yield _sse("token", {"teks": teks})
        except OllamaError as e:
            yield _sse("error", {"pesan": str(e)})
        finally:
            # Tetap disimpan walau user menutup halaman di tengah jawaban.
            if potongan:
                message_id = _simpan_jawaban(conversation_id, "".join(potongan))
        yield _sse("done", {"message_id": message_id})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        # no-transform: proxy (mis. rewrite Next.js) jangan meng-gzip stream — gzip menahan token sampai selesai.
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
    )


@router.get("/conversations", response_model=list[ConversationOut])
def list_conversations(user: CurrentUser, db: DbSession):
    rows = db.scalars(
        select(ChatConversation)
        .where(ChatConversation.user_id == user.id)
        .order_by(ChatConversation.updated_at.desc())
        .limit(50)
    ).all()
    return [ConversationOut(id=c.id, judul=c.judul, updated_at=c.updated_at) for c in rows]


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
def get_conversation(conversation_id: uuid.UUID, user: CurrentUser, db: DbSession):
    conv = _get_conversation(db, user.id, conversation_id)
    pesan = db.scalars(
        select(ChatMessage).where(ChatMessage.conversation_id == conv.id).order_by(ChatMessage.id)
    ).all()
    return ConversationDetail(
        id=conv.id, judul=conv.judul, updated_at=conv.updated_at,
        pesan=[MessageOut(id=m.id, role=m.role, isi=m.isi, created_at=m.created_at) for m in pesan],
    )


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(conversation_id: uuid.UUID, user: CurrentUser, db: DbSession):
    conv = _get_conversation(db, user.id, conversation_id)
    db.execute(delete(ChatConversation).where(ChatConversation.id == conv.id))
    db.commit()
