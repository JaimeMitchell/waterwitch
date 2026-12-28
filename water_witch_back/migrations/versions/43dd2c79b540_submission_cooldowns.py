"""Keep recent submitter positions separate from water stops."""
from alembic import op
import sqlalchemy as sa

revision = '43dd2c79b540'
down_revision = '83b95b858619'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'submission_cooldowns',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('latitude', sa.Float(), nullable=False),
        sa.Column('longitude', sa.Float(), nullable=False),
        sa.Column('expires_at', sa.DateTime(), nullable=False),
    )


def downgrade():
    op.drop_table('submission_cooldowns')
