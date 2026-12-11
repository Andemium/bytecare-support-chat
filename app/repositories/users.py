from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.users import User


def get_user_by_email(db: Session, email: str) -> User | None:
    result = db.execute(select(User).where(User.email == email))
    return result.scalar_one_or_none()


def get_user_by_id(db: Session, user_id: int) -> User | None:
    return db.get(User, user_id)


def create_user(
    db: Session, *, full_name: str, email: str, hashed_password: str
) -> User:
    user = User(full_name=full_name, email=email, hashed_password=hashed_password)
    db.add(user)
    db.flush()
    return user
