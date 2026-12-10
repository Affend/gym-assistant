import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints

Pesan = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


Halaman = Literal["status", "quest", "latihan", "jadwal", "gerakan", "profil", "awakening"]


class ChatIn(BaseModel):
    pesan: Pesan
    # Kosongkan untuk memulai percakapan baru.
    conversation_id: uuid.UUID | None = None
    # Halaman aplikasi yang sedang dibuka user, supaya jawaban Buddy nyambung dengan konteksnya.
    halaman: Halaman | None = None


class ConversationOut(BaseModel):
    id: uuid.UUID
    judul: str | None
    updated_at: datetime


class MessageOut(BaseModel):
    id: int
    role: str
    isi: str
    created_at: datetime


class ConversationDetail(ConversationOut):
    pesan: list[MessageOut]
