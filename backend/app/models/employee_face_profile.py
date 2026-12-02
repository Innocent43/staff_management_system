
from datetime import datetime

from sqlalchemy import (
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    LargeBinary,
    func,String,Text
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.models.enums import FaceEnrollmentStatus
from app.models.membership import Membership


class EmployeeFaceProfile(Base):
    __tablename__ = "employee_face_profiles"

    id: Mapped[int] = mapped_column(primary_key=True)

    membership_id: Mapped[int] = mapped_column(
        ForeignKey("memberships.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )

    encrypted_template: Mapped[bytes] = mapped_column(
        LargeBinary,
        nullable=False,
    )

    encryption_key_version: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=1,
    )

    status: Mapped[FaceEnrollmentStatus] = mapped_column(
        Enum(FaceEnrollmentStatus, native_enum=False, length=20),
        nullable=False,
        default=FaceEnrollmentStatus.active,
    )

    consented_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    consent_version: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
    )

    consent_text: Mapped[str] = mapped_column(Text, nullable=True)


    revoked_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    membership: Mapped[Membership] = relationship(
        foreign_keys=[membership_id],
    )

  
