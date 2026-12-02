import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models import Order, SupportTicket, TicketMessage, TicketStatus, User, UserRole
from app.schemas.community import SupportTicketOut, TicketCreateRequest, TicketReplyRequest
from app.services.engagement_service import record_audit_log


def create_ticket(
    db: Session, user: User | None, data: TicketCreateRequest
) -> SupportTicketOut:
    if data.order_id is not None:
        order = db.get(Order, data.order_id)
        if not order or (user and order.user_id != user.id):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Referenced order not found")

    ticket_number = f"BB-TKT-{uuid.uuid4().hex[:6].upper()}"
    ticket = SupportTicket(
        ticket_number=ticket_number,
        user_id=user.id if user else None,
        requester_name=data.requester_name.strip(),
        requester_email=data.requester_email.lower().strip(),
        category=data.category.strip(),
        subject=data.subject.strip(),
        status=TicketStatus.OPEN,
        order_id=data.order_id,
    )
    db.add(ticket)
    db.flush()

    msg = TicketMessage(
        ticket_id=ticket.id,
        sender_user_id=user.id if user else None,
        sender_role=user.role.value if user else "guest",
        message=data.message.strip(),
    )
    db.add(msg)
    db.commit()

    loaded = (
        db.query(SupportTicket)
        .options(joinedload(SupportTicket.messages))
        .filter(SupportTicket.id == ticket.id)
        .one()
    )
    return SupportTicketOut.model_validate(loaded)


def list_my_tickets(db: Session, user: User) -> list[SupportTicketOut]:
    rows = (
        db.query(SupportTicket)
        .options(joinedload(SupportTicket.messages))
        .filter(SupportTicket.user_id == user.id)
        .order_by(SupportTicket.id.desc())
        .all()
    )
    return [SupportTicketOut.model_validate(r) for r in rows]


def list_all_tickets(
    db: Session, status_filter: TicketStatus | None = None
) -> list[SupportTicketOut]:
    q = db.query(SupportTicket).options(joinedload(SupportTicket.messages))
    if status_filter is not None:
        q = q.filter(SupportTicket.status == status_filter)
    rows = q.order_by(SupportTicket.id.desc()).all()
    return [SupportTicketOut.model_validate(r) for r in rows]


def add_ticket_reply(
    db: Session, user: User, ticket_id: int, data: TicketReplyRequest
) -> SupportTicketOut:
    ticket = db.get(SupportTicket, ticket_id)
    if not ticket:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Support ticket not found")

    if user.role != UserRole.ADMIN and ticket.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Support ticket not found")

    db.add(
        TicketMessage(
            ticket_id=ticket.id,
            sender_user_id=user.id,
            sender_role=user.role.value,
            message=data.message.strip(),
        )
    )
    if user.role == UserRole.ADMIN and ticket.status == TicketStatus.OPEN:
        ticket.status = TicketStatus.IN_PROGRESS
    db.commit()

    loaded = (
        db.query(SupportTicket)
        .options(joinedload(SupportTicket.messages))
        .filter(SupportTicket.id == ticket.id)
        .one()
    )
    return SupportTicketOut.model_validate(loaded)


def update_ticket_status(
    db: Session, admin_id: int, ticket_id: int, new_status: TicketStatus
) -> SupportTicketOut:
    ticket = db.get(SupportTicket, ticket_id)
    if not ticket:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Support ticket not found")

    old_status = ticket.status.value
    ticket.status = new_status
    record_audit_log(
        db,
        actor_user_id=admin_id,
        action="ticket_status_updated",
        entity_type="support_ticket",
        entity_id=ticket.id,
        details=f"Ticket {ticket.ticket_number}: {old_status} -> {new_status.value}",
    )
    db.commit()

    loaded = (
        db.query(SupportTicket)
        .options(joinedload(SupportTicket.messages))
        .filter(SupportTicket.id == ticket.id)
        .one()
    )
    return SupportTicketOut.model_validate(loaded)
