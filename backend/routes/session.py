# =============================================================================
# SocraticKid Backend — API Routes: Session
# GET    /api/session  → Lấy danh sách hành trình của user
# POST   /api/session  → Tạo ChatSession mới
# PATCH  /api/session  → Lưu lịch sử chat sau khi hoàn thành
# =============================================================================

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
import uuid
from datetime import datetime

from database import get_db, ChatSession, ChatMessage, AgentInternalLog
from auth import get_user_from_proxy_header

router = APIRouter(prefix="/api/session", tags=["Session"])


# ─── Pydantic Schemas ─────────────────────────────────────────────────────────
# ─── Pydantic Schemas ─────────────────────────────────────────────────────────
class CreateSessionRequest(BaseModel):
    contentId: Optional[str] = None
    title: Optional[str] = None  # Tiêu đề từ tin nhắn đầu tiên


class MessagePayload(BaseModel):
    sender: str
    text: str
    status: Optional[str] = None
    knowledgeLevel: Optional[str] = None
    attachmentUrl: Optional[str] = None
    attachmentType: Optional[str] = None


class SaveSessionRequest(BaseModel):
    sessionId: str
    messages: list[MessagePayload]
    finalKnowledgeLevel: Optional[str] = None
    isCompleted: Optional[bool] = False


# ─── GET: Lấy danh sách hành trình của user ──────────────────────────────────
@router.get("")
def list_sessions(
    request: Request,
    db: Session = Depends(get_db),
):
    """Trả danh sách ChatSession của user hiện tại, mới nhất lên đầu."""
    user = get_user_from_proxy_header(request)
    if not user:
        return []  # Trả mảng rỗng thay vì 401 để sidebar không crash

    sessions = (
        db.query(ChatSession)
        .filter(ChatSession.userId == user["id"])
        .order_by(ChatSession.createdAt.desc())
        .limit(50)
        .all()
    )
    # Sort: pinned first, then by createdAt desc
    sessions_sorted = sorted(sessions, key=lambda s: (not getattr(s, "isPinned", False), s.createdAt), reverse=False)
    sessions_sorted = sorted(sessions, key=lambda s: (0 if getattr(s, "isPinned", False) else 1, -s.createdAt.timestamp()))
    return [
        {
            "id": s.id,
            "title": getattr(s, "title", None) or f"Hành trình {s.createdAt.strftime('%d/%m')}",
            "createdAt": s.createdAt.isoformat(),
            "isPinned": getattr(s, "isPinned", False) or False,
        }
        for s in sessions_sorted
    ]

# ─── PATCH /api/session/{session_id}/rename ────────────────────────────────────────────
class RenameRequest(BaseModel):
    title: str

@router.patch("/{session_id}/rename")
def rename_session(
    session_id: str,
    body: RenameRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    user = get_user_from_proxy_header(request)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    s = db.query(ChatSession).filter(
        ChatSession.id == session_id, ChatSession.userId == user["id"]
    ).first()
    if not s:
        raise HTTPException(status_code=404, detail="Not found")
    s.title = body.title.strip()
    s.updatedAt = datetime.utcnow()
    db.commit()
    return {"ok": True, "title": s.title}


# ─── PATCH /api/session/{session_id}/pin ─────────────────────────────────────────────────
class PinRequest(BaseModel):
    isPinned: bool

@router.patch("/{session_id}/pin")
def pin_session(
    session_id: str,
    body: PinRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    user = get_user_from_proxy_header(request)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    s = db.query(ChatSession).filter(
        ChatSession.id == session_id, ChatSession.userId == user["id"]
    ).first()
    if not s:
        raise HTTPException(status_code=404, detail="Not found")
    s.isPinned = body.isPinned
    s.updatedAt = datetime.utcnow()
    db.commit()
    return {"ok": True, "isPinned": s.isPinned}


# ─── DELETE /api/session/{session_id} ────────────────────────────────────────────────────
@router.delete("/{session_id}")
def delete_session(
    session_id: str,
    request: Request,
    db: Session = Depends(get_db),
):
    user = get_user_from_proxy_header(request)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")
    s = db.query(ChatSession).filter(
        ChatSession.id == session_id, ChatSession.userId == user["id"]
    ).first()
    if not s:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(s)
    db.commit()
    return {"ok": True}


# ─── GET: Lấy chi tiết lịch sử tin nhắn của 1 session ────────────────────────
@router.get("/{session_id}")
def get_session_messages(
    session_id: str,
    request: Request,
    db: Session = Depends(get_db),
):
    """Lấy danh sách tin nhắn của 1 session để phục hồi UI."""
    user = get_user_from_proxy_header(request)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")

    session = db.query(ChatSession).filter(
        ChatSession.id == session_id,
        ChatSession.userId == user["id"]
    ).first()

    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    messages = db.query(ChatMessage).filter(
        ChatMessage.sessionId == session_id
    ).order_by(ChatMessage.createdAt.asc()).all()

    return [
        {
            "id": m.id,
            "role": "user" if m.sender == "student" else "ai",
            "text": m.text,
            "status": m.status,
            "timestamp": m.createdAt.isoformat(),
            "attachmentUrl": m.attachmentUrl,
            "attachmentType": m.attachmentType
        }
        for m in messages
    ]



# ─── GET: Lấy Agent Internal Logs của 1 session (Admin / Debug) ───────────────
@router.get("/{session_id}/internal-logs")
def get_internal_logs(
    session_id: str,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Trả về toàn bộ log nội bộ của Multi-Agent Workflow cho 1 session.
    Mỗi bản ghi đại diện cho 1 hành động của 1 agent (ASSIGN/SUBMIT/PASS/REJECT).
    Dùng cho Admin UI để truy vết quá trình suy luận.
    """
    user = get_user_from_proxy_header(request)
    if not user:
        raise HTTPException(status_code=401, detail="Unauthorized")

    # Xác minh session thuộc về user (học sinh chỉ xem được session của mình)
    session = db.query(ChatSession).filter(
        ChatSession.id == session_id,
        ChatSession.userId == user["id"],
    ).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    logs = (
        db.query(AgentInternalLog)
        .filter(AgentInternalLog.sessionId == session_id)
        .order_by(AgentInternalLog.createdAt.asc())
        .all()
    )

    return [
        {
            "id":         log.id,
            "agentRole":  log.agentRole,
            "action":     log.action,
            "content":    log.content,
            "tokenCount": log.tokenCount,
            "iteration":  log.iteration,
            "messageId":  log.messageId,
            "createdAt":  log.createdAt.isoformat(),
        }
        for log in logs
    ]


# ─── POST: Tạo ChatSession mới ───────────────────────────────────────────────
@router.post("", status_code=201)
def create_session(
    body: CreateSessionRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """Tạo một phiên học mới khi học sinh mở bài."""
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
        title=body.title,
        knowledgeLevel="BEGINNER",
        isCompleted=False,
        createdAt=datetime.utcnow(),
        updatedAt=datetime.utcnow(),
    )
    db.add(new_session)
    db.commit()
    db.refresh(new_session)
    # Trả về id (nhiều field name alias) để frontend linh hoạt
    return {
        "id": new_session.id,
        "session_id": new_session.id,
        "sessionId": new_session.id,
    }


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
            status=m.status.upper() if m.status else None,
            knowledgeLevel=m.knowledgeLevel.upper() if m.knowledgeLevel else None,
            attachmentUrl=m.attachmentUrl,
            attachmentType=m.attachmentType,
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
