from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.deps import get_db, require_roles
from app.models import User, UserRole
from app.schemas.wallet import WalletOut
from app.services import wallet_service

router = APIRouter(prefix="/wallet", tags=["Wallet & Points"])


@router.get("", response_model=WalletOut)
def get_my_wallet(
    user: User = Depends(require_roles(UserRole.CUSTOMER, UserRole.SELLER)),
    db: Session = Depends(get_db),
):
    return wallet_service.get_wallet_summary(db, user.id)
