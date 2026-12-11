from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.users import User
from app.repositories.chat import (
    create_chat_session,
    delete_chat_session,
    delete_session_messages,
    get_owned_session,
    get_session_messages,
    get_user_sessions,
    save_message,
)
from app.schemas.chat import (
    HistoryResponse,
    MessageCreate,
    MessagePairResponse,
    MessageResponse,
    SessionCreate,
    SessionResponse,
)
from app.services.bot import get_bot_reply

router = APIRouter(prefix="/chat", tags=["Чат"])


@router.post(
    "/session",
    response_model=SessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Создать новую сессию диалога",
)
async def create_session(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    payload: SessionCreate | None = None,
) -> SessionResponse:
    title = payload.title if payload is not None else "Диалог с поддержкой"
    chat_session = create_chat_session(db, user_id=current_user.id, title=title)
    db.commit()
    db.refresh(chat_session)
    return SessionResponse.model_validate(chat_session)


@router.get(
    "/sessions",
    response_model=list[SessionResponse],
    summary="Получить список диалогов пользователя",
)
async def list_sessions(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[SessionResponse]:
    sessions = get_user_sessions(db, user_id=current_user.id)
    return [SessionResponse.model_validate(item) for item in sessions]


@router.post(
    "/message",
    response_model=MessagePairResponse,
    summary="Отправить сообщение и получить ответ бота",
)
async def send_message(
    payload: MessageCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> MessagePairResponse:
    chat_session = get_owned_session(
        db, session_id=payload.session_id, user_id=current_user.id
    )
    if chat_session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Диалог не найден",
        )

    if chat_session.title == "Диалог с поддержкой":
        title = payload.text.strip()
        chat_session.title = title[:47] + "…" if len(title) > 48 else title

    user_message = save_message(
        db,
        session_id=chat_session.id,
        sender="user",
        text=payload.text,
    )
    bot_message = save_message(
        db,
        session_id=chat_session.id,
        sender="bot",
        text=get_bot_reply(payload.text),
    )
    db.commit()
    db.refresh(user_message)
    db.refresh(bot_message)

    return MessagePairResponse(
        user_message=MessageResponse.model_validate(user_message),
        bot_message=MessageResponse.model_validate(bot_message),
    )


@router.get(
    "/history/{session_id}",
    response_model=HistoryResponse,
    summary="Получить историю диалога",
)
async def get_history(
    session_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> HistoryResponse:
    chat_session = get_owned_session(
        db, session_id=session_id, user_id=current_user.id
    )
    if chat_session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Диалог не найден",
        )

    messages = get_session_messages(db, session_id=session_id)
    return HistoryResponse(
        session_id=session_id,
        messages=[MessageResponse.model_validate(item) for item in messages],
    )


@router.delete(
    "/session/{session_id}/messages",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Очистить сообщения диалога",
)
async def clear_session_messages(
    session_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> None:
    chat_session = get_owned_session(
        db, session_id=session_id, user_id=current_user.id
    )
    if chat_session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Диалог не найден",
        )

    delete_session_messages(db, session_id=session_id)
    chat_session.title = "Диалог с поддержкой"
    db.commit()


@router.delete(
    "/session/{session_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Удалить диалог",
)
async def remove_session(
    session_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> None:
    chat_session = get_owned_session(
        db, session_id=session_id, user_id=current_user.id
    )
    if chat_session is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Диалог не найден",
        )

    delete_chat_session(db, chat_session=chat_session)
    db.commit()
