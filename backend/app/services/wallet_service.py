from datetime import datetime, timezone
from decimal import ROUND_HALF_UP, Decimal

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models import (PayoutStatus, SellerPayout, SellerProfile,
                        WalletAccount, WalletTransaction)
from app.schemas.wallet import (SellerPayoutOut, SellerPayoutsSummaryOut,
                                WalletOut, WalletTransactionOut)
from app.services.seller_service import require_approved_seller
from app.services.settings_helper import get_decimal_setting, get_int_setting

TWO_PLACES = Decimal("0.01")


def _q(val: Decimal) -> Decimal:
    return val.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def get_or_create_wallet(db: Session, user_id: int, *, lock: bool = False) -> WalletAccount:
    q = db.query(WalletAccount).filter(WalletAccount.user_id == user_id)
    if lock:
        q = q.with_for_update()
    wallet = q.first()
    if wallet is None:
        wallet = WalletAccount(
            user_id=user_id,
            points_balance=0,
            cash_balance=Decimal("0.00"),
        )
        db.add(wallet)
        db.flush()
    return wallet


def get_wallet_summary(db: Session, user_id: int) -> WalletOut:
    wallet = (
        db.query(WalletAccount)
        .options(joinedload(WalletAccount.transactions))
        .filter(WalletAccount.user_id == user_id)
        .first()
    )
    point_value = _q(get_decimal_setting(db, "point_value", "1.00"))
    cap_percent = get_int_setting(db, "points_redeem_cap_percent", 20)

    if wallet is None:
        return WalletOut(
            points_balance=0,
            cash_balance=Decimal("0.00"),
            point_value=point_value,
            points_redeem_cap_percent=cap_percent,
            transactions=[],
        )

    return WalletOut(
        points_balance=wallet.points_balance,
        cash_balance=wallet.cash_balance,
        point_value=point_value,
        points_redeem_cap_percent=cap_percent,
        transactions=[WalletTransactionOut.model_validate(t) for t in wallet.transactions],
    )


def _serialize_payout(p: SellerPayout) -> SellerPayoutOut:
    return SellerPayoutOut(
        id=p.id,
        seller_id=p.seller_id,
        business_name=p.seller.business_name,
        amount=p.amount,
        status=p.status,
        notes=p.notes,
        reviewed_by_id=p.reviewed_by_id,
        reviewed_at=p.reviewed_at,
        created_at=p.created_at,
    )


def list_seller_payouts(db: Session, user_id: int) -> SellerPayoutsSummaryOut:
    seller = require_approved_seller(db, user_id)
    wallet = get_or_create_wallet(db, user_id, lock=False)
    rows = (
        db.query(SellerPayout)
        .options(joinedload(SellerPayout.seller))
        .filter(SellerPayout.seller_id == seller.id)
        .order_by(SellerPayout.id.desc())
        .all()
    )
    return SellerPayoutsSummaryOut(
        available_balance=wallet.cash_balance,
        payouts=[_serialize_payout(r) for r in rows],
    )


def request_seller_payout(
    db: Session, user_id: int, amount: Decimal, notes: str | None = None
) -> SellerPayoutOut:
    seller = require_approved_seller(db, user_id)
    req_amount = _q(amount)
    wallet = get_or_create_wallet(db, user_id, lock=True)

    if wallet.cash_balance < req_amount:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient available balance (available: INR {wallet.cash_balance})",
        )

    wallet.cash_balance = _q(wallet.cash_balance - req_amount)
    payout = SellerPayout(
        seller_id=seller.id,
        amount=req_amount,
        status=PayoutStatus.PENDING,
        notes=notes,
    )
    db.add(payout)
    db.flush()

    db.add(
        WalletTransaction(
            wallet_id=wallet.id,
            tx_type="payout_requested",
            points_delta=0,
            cash_delta=-req_amount,
            reference_type="payout",
            reference_id=payout.id,
            description=f"Payout request #{payout.id} submitted",
        )
    )
    db.commit()

    loaded = (
        db.query(SellerPayout)
        .options(joinedload(SellerPayout.seller))
        .filter(SellerPayout.id == payout.id)
        .one()
    )
    return _serialize_payout(loaded)


def list_admin_payouts(
    db: Session, status_filter: PayoutStatus | None = None
) -> list[SellerPayoutOut]:
    q = db.query(SellerPayout).options(joinedload(SellerPayout.seller))
    if status_filter is not None:
        q = q.filter(SellerPayout.status == status_filter)
    rows = q.order_by(SellerPayout.id.desc()).all()
    return [_serialize_payout(r) for r in rows]


def approve_payout(db: Session, payout_id: int, admin_id: int) -> SellerPayoutOut:
    payout = (
        db.query(SellerPayout)
        .filter(SellerPayout.id == payout_id)
        .with_for_update()
        .first()
    )
    if not payout:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Payout request not found")
    if payout.status != PayoutStatus.PENDING:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Payout request already reviewed")

    payout.status = PayoutStatus.APPROVED
    payout.reviewed_by_id = admin_id
    payout.reviewed_at = datetime.now(timezone.utc)
    from app.services.engagement_service import record_audit_log
    record_audit_log(
        db,
        actor_user_id=admin_id,
        action="payout_approved",
        entity_type="seller_payout",
        entity_id=payout.id,
        details=f"Approved payout #{payout.id} for INR {payout.amount}",
    )
    db.commit()
    loaded = (
        db.query(SellerPayout)
        .options(joinedload(SellerPayout.seller))
        .filter(SellerPayout.id == payout.id)
        .one()
    )
    return _serialize_payout(loaded)


def reject_payout(
    db: Session, payout_id: int, admin_id: int, notes: str | None = None
) -> SellerPayoutOut:
    payout = (
        db.query(SellerPayout)
        .filter(SellerPayout.id == payout_id)
        .with_for_update()
        .first()
    )
    if not payout:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Payout request not found")
    if payout.status != PayoutStatus.PENDING:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Payout request already reviewed")

    seller = db.get(SellerProfile, payout.seller_id)
    assert seller is not None
    wallet = get_or_create_wallet(db, seller.user_id, lock=True)
    wallet.cash_balance = _q(wallet.cash_balance + payout.amount)

    payout.status = PayoutStatus.REJECTED
    payout.reviewed_by_id = admin_id
    payout.reviewed_at = datetime.now(timezone.utc)
    if notes:
        payout.notes = notes

    db.add(
        WalletTransaction(
            wallet_id=wallet.id,
            tx_type="payout_rejected_refund",
            points_delta=0,
            cash_delta=payout.amount,
            reference_type="payout",
            reference_id=payout.id,
            description=f"Payout request #{payout.id} rejected; funds returned",
        )
    )
    from app.services.engagement_service import record_audit_log
    record_audit_log(
        db,
        actor_user_id=admin_id,
        action="payout_rejected",
        entity_type="seller_payout",
        entity_id=payout.id,
        details=f"Rejected payout #{payout.id} for INR {payout.amount}; refunded to seller wallet",
    )
    db.commit()
    loaded = (
        db.query(SellerPayout)
        .options(joinedload(SellerPayout.seller))
        .filter(SellerPayout.id == payout.id)
        .one()
    )
    return _serialize_payout(loaded)
