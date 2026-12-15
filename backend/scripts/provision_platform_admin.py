
import argparse
import sys

from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.platform_admin import PlatformAdmin
from app.models.platform_audit_log import PlatformAuditLog
from app.models.user import User


def provision_admin(email: str) -> None:
    email = email.strip().lower()

    with SessionLocal() as db:
        try:
            # This script is strictly for the first platform admin.
            existing_admin = db.scalar(
                select(PlatformAdmin.id).limit(1)
            )

            if existing_admin is not None:
                raise ValueError(
                    "A platform admin already exists. "
                    "Use the authenticated admin management workflow "
                    "to create additional admins."
                )

            user = db.scalar(
                select(User).where(User.email == email)
            )

            if user is None:
                raise ValueError(
                    f"No StaffTrack user exists with email: {email}"
                )

            if not user.is_active:
                raise ValueError("The selected user account is inactive.")

            if not user.password_hash:
                raise ValueError(
                    "The selected user does not have a password configured."
                )

            admin = PlatformAdmin(
                user_id=user.id,
                is_active=True,
                created_by_admin_id=None,
            )

            db.add(admin)
            db.flush()

            audit_log = PlatformAuditLog(
                actor_admin_id=None,
                actor_user_id=None,
                action="platform_admin.bootstrap_created",
                entity_type="platform_admin",
                entity_id=admin.id,
                details={
                    "user_id": user.id,
                    "email": user.email,
                },
            )

            db.add(audit_log)
            db.commit()

            print("Platform admin created successfully.")
            print(f"Admin ID: {admin.id}")
            print(f"User email: {user.email}")

        except Exception:
            db.rollback()
            raise


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Provision the first StaffTrack platform admin."
    )
    parser.add_argument(
        "email",
        help="Email address of an existing StaffTrack user.",
    )

    args = parser.parse_args()

    try:
        provision_admin(args.email)
    except Exception as exc:
        print(f"Provisioning failed: {exc}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
