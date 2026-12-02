"""make face consent text nullable

Revision ID: 3ce748cbba08
Revises: 765cb934f325
Create Date: 2026-11-28 23:29:26.355705

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '3ce748cbba08'
down_revision: Union[str, Sequence[str], None] = '765cb934f325'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "employee_face_profiles",
        "consent_text",
        existing_type=sa.Text(),
        nullable=True,
    )


def downgrade() -> None:
    op.alter_column(
        "employee_face_profiles",
        "consent_text",
        existing_type=sa.Text(),
        nullable=False,
    )