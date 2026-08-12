# =============================================================================
# SocraticKid Backend — API Routes: Session
# POST   /api/session  → Tạo ChatSession mới khi học sinh mở bài
# PATCH  /api/session  → Lưu lịch sử chat sau khi hoàn thành
# =============================================================================

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
import uuid
from datetime import datetime

from database import get_db, ChatSession, ChatMessage
from auth import get_user_from_proxy_header

router = APIRouter(prefix="/api/session", tags=["Session"])


# ─── Pydantic Schemas ─────────────────────────────────────────────────────────
class CreateSessionRequest(BaseModel):
    contentId: Optional[str] = None


class MessagePayload(BaseModel):
    sender: str
    text: str
    status: Optional[str] = None
    knowledgeLevel: Optional[str] = None


class SaveSessionRequest(BaseModel):
    sessionId: str
    messages: list[MessagePayload]
    finalKnowledgeLevel: Optional[str] = None
    isCompleted: Optional[bool] = False


# ─── POST: Tạo ChatSession mới ───────────────────────────────────────────────
@router.post("", status_code=201)
def create_session(
    body: CreateSessionRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Tạo một phiên học mới khi học sinh mở bài."""
    # Đọc userId từ header X-User-Id (do Next.js proxy gắn vào sau khi xác thực)
    user = get_user_from_proxy_header(request)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Không xác định được người dùng. Vui lòng đăng nhập lại.",
        )

    new_session = ChatSession(
        id=str(uuid.uuid4()),
        userId=user["id"],
        contentId=body.contentId,
        knowledgeLevel="BEGINNER",
        isCompleted=False,
        createdAt=datetime.utcnow(),
        updatedAt=datetime.utcnow(),
    )
    db.add(new_session)
    db.commit()
    db.refresh(new_session)
    return {"sessionId": new_session.id}


# ─── PATCH: Lưu lịch sử chat ─────────────────────────────────────────────────
@router.patch("")
def save_session(
    body: SaveSessionRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Lưu toàn bộ tin nhắn và cập nhật trạng thái session."""
    user = get_user_from_proxy_header(request)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Không xác định được người dùng.",
        )

    # Xác minh session thuộc về user hiện tại
    chat_session = db.query(ChatSession).filter(
        ChatSession.id == body.sessionId,
        ChatSession.userId == user["id"],
    ).first()

    if not chat_session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session không tồn tại hoặc bạn không có quyền truy cập.",
        )

    # Lưu tất cả tin nhắn — dùng String trực tiếp (không qua Enum map)
    new_messages = [
        ChatMessage(
            id=str(uuid.uuid4()),
            sessionId=body.sessionId,
            sender=m.sender,
            text=m.text,
            status=m.status,
            knowledgeLevel=m.knowledgeLevel,
            createdAt=datetime.utcnow(),
        )
        for m in body.messages
    ]
    db.add_all(new_messages)

    # Cập nhật trạng thái session
    chat_session.isCompleted = body.isCompleted or False
    if body.finalKnowledgeLevel:
        chat_session.knowledgeLevel = body.finalKnowledgeLevel.upper()
    chat_session.updatedAt = datetime.utcnow()

    db.commit()
    return {"saved": len(new_messages)}
