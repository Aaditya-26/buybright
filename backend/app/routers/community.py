from decimal import Decimal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.deps import (
    get_current_user,
    get_db,
    get_optional_current_user,
    require_roles,
)
from app.models import ReturnStatus, TicketStatus, User, UserRole
from app.schemas.community import (
    CouponCreateRequest,
    CouponOut,
    CouponValidateOut,
    OrderReturnCreate,
    OrderReturnOut,
    PlansCatalogOut,
    PrimeSubscriptionOut,
    SellerSubscriptionOut,
    SubscribePlanRequest,
    SupportTicketOut,
    TicketCreateRequest,
    TicketReplyRequest,
    TicketStatusUpdate,
    WishlistAddRequest,
    WishlistItemOut,
)
from app.services import subscription_service, support_service, wishlist_service

router = APIRouter(tags=["Wishlist, Support, Returns, Plans & Coupons"])


# ---------------- Wishlist ----------------
@router.get("/wishlist", response_model=list[WishlistItemOut])
def get_my_wishlist(
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return wishlist_service.list_wishlist(db, user.id)


@router.post("/wishlist", response_model=WishlistItemOut, status_code=status.HTTP_201_CREATED)
def add_wishlist_item(
    data: WishlistAddRequest,
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return wishlist_service.add_to_wishlist(db, user.id, data.product_id)


@router.delete("/wishlist/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_wishlist_item(
    product_id: int,
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    wishlist_service.remove_from_wishlist(db, user.id, product_id)


# ---------------- Support Tickets ----------------
@router.post("/tickets", response_model=SupportTicketOut, status_code=status.HTTP_201_CREATED)
def create_support_ticket(
    data: TicketCreateRequest,
    user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    return support_service.create_ticket(db, user, data)


@router.get("/tickets", response_model=list[SupportTicketOut])
def list_my_tickets(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return support_service.list_my_tickets(db, user)


@router.post("/tickets/{ticket_id}/messages", response_model=SupportTicketOut)
def reply_to_ticket(
    ticket_id: int,
    data: TicketReplyRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return support_service.add_ticket_reply(db, user, ticket_id, data)


@router.get("/admin/tickets", response_model=list[SupportTicketOut])
def admin_list_tickets(
    status_filter: TicketStatus | None = Query(default=None, alias="status"),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return support_service.list_all_tickets(db, status_filter)


@router.patch("/admin/tickets/{ticket_id}", response_model=SupportTicketOut)
def admin_update_ticket_status(
    ticket_id: int,
    data: TicketStatusUpdate,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return support_service.update_ticket_status(db, admin.id, ticket_id, data.status)


# ---------------- Order Returns ----------------
@router.post(
    "/orders/{order_id}/returns",
    response_model=OrderReturnOut,
    status_code=status.HTTP_201_CREATED,
)
def request_order_return(
    order_id: int,
    data: OrderReturnCreate,
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return subscription_service.create_order_return(db, user.id, order_id, data)


@router.get("/orders/returns/mine", response_model=list[OrderReturnOut])
def list_my_returns(
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return subscription_service.list_my_returns(db, user.id)


@router.get("/admin/returns", response_model=list[OrderReturnOut])
def list_admin_returns(
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return subscription_service.list_admin_returns(db)


@router.patch("/admin/returns/{return_id}", response_model=OrderReturnOut)
def admin_update_return(
    return_id: int,
    status_val: ReturnStatus = Query(..., alias="status"),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return subscription_service.update_return_status(db, admin.id, return_id, status_val)


# ---------------- Seller & Prime Plans ----------------
@router.get("/plans", response_model=PlansCatalogOut)
def list_plans(db: Session = Depends(get_db)):
    return subscription_service.list_plans(db)


@router.get("/seller/subscription", response_model=SellerSubscriptionOut | None)
def get_seller_subscription(
    user: User = Depends(require_roles(UserRole.SELLER, UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return subscription_service.get_seller_subscription_out(db, user.id)


@router.post("/seller/subscription", response_model=SellerSubscriptionOut, status_code=status.HTTP_201_CREATED)
def subscribe_seller_plan(
    data: SubscribePlanRequest,
    user: User = Depends(require_roles(UserRole.SELLER, UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return subscription_service.subscribe_seller_plan(db, user.id, data.plan_id)


@router.get("/prime/subscription", response_model=PrimeSubscriptionOut | None)
def get_prime_subscription(
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return subscription_service.get_prime_subscription_out(db, user.id)


@router.post("/prime/subscribe", response_model=PrimeSubscriptionOut, status_code=status.HTTP_201_CREATED)
def subscribe_prime_plan(
    data: SubscribePlanRequest,
    user: User = Depends(require_roles(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    return subscription_service.subscribe_prime_plan(db, user.id, data.plan_id)


# ---------------- Coupons ----------------
@router.get("/coupons/validate", response_model=CouponValidateOut)
def validate_coupon_code(
    code: str = Query(..., min_length=2, max_length=40),
    subtotal: Decimal = Query(default=Decimal("0.00"), ge=0),
    db: Session = Depends(get_db),
):
    return subscription_service.validate_coupon(db, code, subtotal)


@router.get("/admin/coupons", response_model=list[CouponOut])
def admin_list_coupons(
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return subscription_service.list_coupons(db)


@router.post("/admin/coupons", response_model=CouponOut, status_code=status.HTTP_201_CREATED)
def admin_create_coupon(
    data: CouponCreateRequest,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return subscription_service.create_coupon(db, admin.id, data)
