"""create idempotency keys table

Revision ID: 8a9b0c1d2e3f
Revises: 5f6g7h8i9j0k
Create Date: 2026-07-02 14:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8a9b0c1d2e3f'
down_revision: Union[str, None] = '5f6g7h8i9j0k'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create idempotency_keys table for API idempotency (ADR-04)."""
    op.create_table(
        'idempotency_keys',
        sa.Column('id', sa.BigInteger(), sa.Identity(), nullable=False),
        sa.Column('idempotency_key', sa.String(length=255), nullable=False),
        sa.Column('request_hash', sa.String(length=64), nullable=False),
        sa.Column('response_body', sa.Text(), nullable=False),
        sa.Column('status_code', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.TIMESTAMP(timezone=False), server_default=sa.func.now(), nullable=False),
        sa.Column('expires_at', sa.TIMESTAMP(timezone=False), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('idempotency_key', name='uq_idempotency_key')
    )
    op.create_index('ix_idempotency_keys_lookup', 'idempotency_keys', ['idempotency_key', 'expires_at'])
    op.create_index('ix_idempotency_keys_cleanup', 'idempotency_keys', ['expires_at'])


def downgrade() -> None:
    """Drop idempotency_keys table."""
    op.drop_index('ix_idempotency_keys_cleanup', table_name='idempotency_keys')
    op.drop_index('ix_idempotency_keys_lookup', table_name='idempotency_keys')
    op.drop_table('idempotency_keys')
