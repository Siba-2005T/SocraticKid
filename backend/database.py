# =============================================================================
# SocraticKid Backend — Database Models (SQLAlchemy)
# Đồng bộ với prisma/schema.prisma v4
# Dùng chung Database Neon với Next.js (chỉ thêm bảng, không xóa bảng cũ)
# =============================================================================

from sqlalchemy import (
    create_engine, Column, String, Boolean, Integer, Float,
    DateTime, Text, ForeignKey, UniqueConstraint, Index
)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker
from datetime import datetime
from config import settings

# ─── Kết nối Database ─────────────────────────────────────────────────────────
engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,       # Tự test kết nối trước khi dùng
    pool_size=5,
    max_overflow=10,
    connect_args={"connect_timeout": 10},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ─── Dependency: lấy DB session cho mỗi request ──────────────────────────────
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ─── Enum constants (plain class, không dùng SQLAlchemy Enum type) ────────────
class RoleEnum:
    STUDENT = "STUDENT"
    ADMIN = "ADMIN"


class KnowledgeLevelEnum:
    BEGINNER = "BEGINNER"
    INTERMEDIATE = "INTERMEDIATE"
    ADVANCED = "ADVANCED"


class AgentStatusEnum:
    GREETING              = "GREETING"
    OFF_TOPIC             = "OFF_TOPIC"
    CORRECT               = "CORRECT"
    WRONG_FIRST_ATTEMPT   = "WRONG_FIRST_ATTEMPT"
    REFLECTION_REQUIRED   = "REFLECTION_REQUIRED"
    REFLECTION_WEAK       = "REFLECTION_WEAK"
    HINT                  = "HINT"
    CHAT                  = "CHAT"


# ─── Enums cho Multi-Agent Workflow (v4 — AI Router) ─────────────────────────────────────
class AgentRoleEnum:
    """Vai trò của từng agent trong AI Router. Khớp với comment enum trong Prisma."""
    ORCHESTRATOR      = "ORCHESTRATOR"      # Điều phối, phân loại task
    KNOWLEDGE_TRACING = "KNOWLEDGE_TRACING" # Đánh giá mức độ hiểu biết của học sinh
    MISCONCEPTION     = "MISCONCEPTION"     # Phân tích lỗi sai của học sinh
    SCAFFOLDING       = "SCAFFOLDING"       # Tạo gợi ý Socratic (hint)
    SAFETY            = "SAFETY"            # Kiểm tra an toàn nội dung
    REFLECTION        = "REFLECTION"        # Đánh giá chất lượng phản tư của học sinh
    REVIEWER          = "REVIEWER"          # Kiểm duyệt output cuối trước khi gửi cho học sinh


class AgentActionEnum:
    """Hành động cụ thể mà agent thực hiện. Lưu bằng String trong DB."""
    ASSIGN = "ASSIGN"  # Orchestrator giao việc cho Agent chuyên biệt
    SUBMIT = "SUBMIT"  # Agent nộp kết quả cho Reviewer
    REJECT = "REJECT"  # Reviewer từ chối output (vi phạm sư phạm)
    PASS   = "PASS"    # Reviewer chấp thuận output


# ─── Model: User ──────────────────────────────────────────────────────────────
class User(Base):
    __tablename__ = "User"

    id            = Column(String, primary_key=True)
    name          = Column(String, nullable=True)
    email         = Column(String, unique=True, nullable=False)
    emailVerified = Column(DateTime, nullable=True)
    image         = Column(String, nullable=True)
    passwordHash  = Column(String, nullable=True)
    role          = Column(String, default="STUDENT")  # String để tránh xung đột Prisma enum
    gradeLevel    = Column(Integer, default=6)
    createdAt     = Column(DateTime, default=datetime.utcnow)
    updatedAt     = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relations
    chat_sessions   = relationship("ChatSession", back_populates="user")
    concept_mastery = relationship("ConceptMastery", back_populates="user")


# ─── Model: LearningContent ───────────────────────────────────────────────────
class LearningContent(Base):
    __tablename__ = "LearningContent"

    id              = Column(String, primary_key=True)
    title           = Column(String, nullable=False)
    subject         = Column(String, nullable=False)
    grade           = Column(Integer, nullable=False)
    problemText     = Column(Text, nullable=False)
    correctSolution = Column(Text, nullable=False)
    isPublished     = Column(Boolean, default=True)
    createdAt       = Column(DateTime, default=datetime.utcnow)
    updatedAt       = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    chat_sessions = relationship("ChatSession", back_populates="content")


# ─── Model: ChatSession ───────────────────────────────────────────────────────
class ChatSession(Base):
    __tablename__ = "ChatSession"

    id             = Column(String, primary_key=True)
    userId         = Column(String, ForeignKey("User.id", ondelete="CASCADE"), nullable=False)
    contentId      = Column(String, ForeignKey("LearningContent.id"), nullable=True)
    title          = Column(String, nullable=True)
    isPinned       = Column(Boolean, default=False)
    knowledgeLevel = Column(String, default="BEGINNER")  # String để tránh xung đột Prisma enum
    isCompleted    = Column(Boolean, default=False)
    createdAt      = Column(DateTime, default=datetime.utcnow)
    updatedAt      = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user     = relationship("User", back_populates="chat_sessions")
    content  = relationship("LearningContent", back_populates="chat_sessions")
    messages = relationship("ChatMessage", back_populates="session", cascade="all, delete-orphan")
    internal_logs = relationship("AgentInternalLog", back_populates="session", cascade="all, delete-orphan")


# ─── Model: ChatMessage ───────────────────────────────────────────────────────
class ChatMessage(Base):
    __tablename__ = "ChatMessage"

    id             = Column(String, primary_key=True)
    sessionId      = Column(String, ForeignKey("ChatSession.id", ondelete="CASCADE"), nullable=False)
    sender         = Column(String, nullable=False)  # "student" | "tutor"
    text           = Column(Text, nullable=False)
    status         = Column(String, nullable=True)   # String để tránh xung đột Prisma enum
    knowledgeLevel = Column(String, nullable=True)   # String để tránh xung đột Prisma enum
    attachmentUrl  = Column(String, nullable=True)
    attachmentType = Column(String, nullable=True)
    createdAt      = Column(DateTime, default=datetime.utcnow)

    session = relationship("ChatSession", back_populates="messages")


# ─── Model: ConceptMastery ────────────────────────────────────────────────────
class ConceptMastery(Base):
    __tablename__ = "ConceptMastery"

    id           = Column(String, primary_key=True)
    userId       = Column(String, ForeignKey("User.id", ondelete="CASCADE"), nullable=False)
    conceptKey   = Column(String, nullable=False)
    conceptLabel = Column(String, nullable=False)
    subject      = Column(String, nullable=False)
    masteryScore = Column(Float, default=0.0)
    correctCount = Column(Integer, default=0)
    wrongCount   = Column(Integer, default=0)
    lastReviewed = Column(DateTime, default=datetime.utcnow)
    createdAt    = Column(DateTime, default=datetime.utcnow)
    updatedAt    = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="concept_mastery")

    __table_args__ = (
        UniqueConstraint("userId", "conceptKey", name="ConceptMastery_userId_conceptKey_key"),
        Index("ConceptMastery_userId_subject_idx", "userId", "subject"),
    )


# ─── Model: AgentInternalLog (v4 — AI Router Multi-Agent Workflow) ─────────────────

class AgentInternalLog(Base):
    """
    Lưu toàn bộ giao tiếp nội bộ giữa các Agent trong một lượt xử lý.
    Khớp hoàn toàn với Prisma model AgentInternalLog v4.
    agentRole và action được lưu dưới dạng String — không dùng SQLAlchemy Enum type.
    """
    __tablename__ = "AgentInternalLog"

    id              = Column(String, primary_key=True)                           # cuid() từ Python
    sessionId       = Column(String, ForeignKey("ChatSession.id", ondelete="CASCADE"), nullable=False)
    agentRole       = Column(String, nullable=False)  # Hợp lệ: AgentRoleEnum.*
    action          = Column(String, nullable=False)  # Hợp lệ: AgentActionEnum.*
    content         = Column(Text, nullable=False)    # Nội dung phân việc / bản nháp / lý do reject
    confidenceScore = Column(Float, nullable=True)    # Điểm Reviewer (0.0 – 1.0), None nếu chưa chấm
    iteration       = Column(Integer, default=1)      # Vòng lặp thứ mấy (từ 1)
    createdAt       = Column(DateTime, default=datetime.utcnow)

    session = relationship("ChatSession", back_populates="internal_logs")

    __table_args__ = (
        Index("AgentInternalLog_sessionId_idx", "sessionId"),
        Index("AgentInternalLog_sessionId_agentRole_idx", "sessionId", "agentRole"),
    )
