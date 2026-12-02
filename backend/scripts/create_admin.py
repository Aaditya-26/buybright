import getpass

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import User, UserRole


def main() -> None:
    email = input("Admin email: ").strip().lower()
    password = getpass.getpass("Admin password (8 to 64 characters): ")
    if not 8 <= len(password) <= 64:
        raise SystemExit("Password must be 8 to 64 characters.")

    with SessionLocal() as db:
        existing = db.scalar(select(User).where(User.email == email))
        if existing is not None:
            confirm = input(
                f"User '{email}' (role={existing.role.value}) already exists. Reset password & ensure admin role? [y/N]: "
            ).strip().lower()
            if confirm != "y":
                raise SystemExit("Aborted without changes.")
            existing.password_hash = hash_password(password)
            existing.role = UserRole.ADMIN
            existing.is_active = True
            db.commit()
            print(f"Updated password and ensured admin role for '{email}'.")
            return

        db.add(
            User(
                email=email,
                password_hash=hash_password(password),
                full_name="Platform Admin",
                role=UserRole.ADMIN,
            )
        )
        db.commit()
    print(f"Admin '{email}' created.")


if __name__ == "__main__":
    main()
