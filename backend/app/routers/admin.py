from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.deps import get_db, require_roles
from app.models import SellerStatus, User, UserRole
from app.schemas.admin import (AdminDashboardOut, AdminSellerOut, SettingOut,
                               SettingUpdate)
from app.services import admin_service

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/sellers", response_model=list[AdminSellerOut])
def list_sellers(
    status: SellerStatus | None = Query(default=None),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return admin_service.list_sellers(db, status)


@router.post("/sellers/{seller_id}/approve", response_model=AdminSellerOut)
def approve_seller(
    seller_id: int,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return admin_service.approve_seller(db, seller_id, admin.id)


@router.post("/sellers/{seller_id}/suspend", response_model=AdminSellerOut)
def suspend_seller(
    seller_id: int,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return admin_service.suspend_seller(db, seller_id)


@router.get("/settings", response_model=list[SettingOut])
def list_settings(
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return admin_service.list_settings(db)


@router.put("/settings/{key}", response_model=SettingOut)
def update_setting(
    key: str,
    data: SettingUpdate,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return admin_service.update_setting(db, key, data.value, admin.id)


@router.get("/dashboard", response_model=AdminDashboardOut)
def get_dashboard(
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return admin_service.get_dashboard_analytics(db)
