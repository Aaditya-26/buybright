from decimal import Decimal

from sqlalchemy.orm import Session

from app.models import Setting


def get_decimal_setting(db: Session, key: str, default: str) -> Decimal:
    row = db.get(Setting, key)
    return Decimal(row.value) if row else Decimal(default)


def get_int_setting(db: Session, key: str, default: int) -> int:
    row = db.get(Setting, key)
    return int(row.value) if row else default
