from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.messages import Message
from app.models.sessions import ChatSession


def create_chat_session(
    db: Session, *, user_id: int, title: str
) -> ChatSession:
    chat_session = ChatSession(user_id=user_id, title=title)
    db.add(chat_session)
    db.flush()
    return chat_session


def get_user_sessions(db: Session, *, user_id: int) -> list[ChatSession]:
    result = db.execute(
        select(ChatSession)
        .where(ChatSession.user_id == user_id)
        .order_by(ChatSession.created_at.desc(), ChatSession.id.desc())
    )
    return list(result.scalars().all())


def get_owned_session(
    db: Session, *, session_id: int, user_id: int
) -> ChatSession | None:
    result = db.execute(
        select(ChatSession).where(
            ChatSession.id == session_id, ChatSession.user_id == user_id
        )
    )
    return result.scalar_one_or_none()


def save_message(
    db: Session, *, session_id: int, sender: str, text: str
) -> Message:
    message = Message(session_id=session_id, sender=sender, text=text)
    db.add(message)
    db.flush()
    return message


def get_session_messages(
    db: Session, *, session_id: int, limit: int = 200
) -> list[Message]:
    result = db.execute(
        select(Message)
        .where(Message.session_id == session_id)
        .order_by(Message.id.asc())
        .limit(limit)
    )
    return list(result.scalars().all())


def delete_session_messages(db: Session, *, session_id: int) -> None:
    db.execute(delete(Message).where(Message.session_id == session_id))


def delete_chat_session(db: Session, *, chat_session: ChatSession) -> None:
    db.delete(chat_session)
