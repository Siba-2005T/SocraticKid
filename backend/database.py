# =============================================================================
# SocraticKid Backend — Database Models (SQLAlchemy)
# Dịch trực tiếp từ prisma/schema.prisma sang Python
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
    GREETING = "GREETING"
    OFF_TOPIC = "OFF_TOPIC"
    CORRECT = "CORRECT"
    WRONG_FIRST_ATTEMPT = "WRONG_FIRST_ATTEMPT"
    REFLECTION_REQUIRED = "REFLECTION_REQUIRED"
    REFLECTION_WEAK = "REFLECTION_WEAK"
    HINT = "HINT"
    CHAT = "CHAT"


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
    knowledgeLevel = Column(String, default="BEGINNER")  # String để tránh xung đột Prisma enum
    isCompleted    = Column(Boolean, default=False)
    createdAt      = Column(DateTime, default=datetime.utcnow)
    updatedAt      = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user     = relationship("User", back_populates="chat_sessions")
    content  = relationship("LearningContent", back_populates="chat_sessions")
    messages = relationship("ChatMessage", back_populates="session")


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
