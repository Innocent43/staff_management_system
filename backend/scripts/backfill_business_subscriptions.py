
import logging

from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.business import Business
from app.models.business_subscription import BusinessSubscription
from app.models.platform_audit_log import PlatformAuditLog
from app.models.platform_setting import PlatformSetting
from app.models.subscription_plan import SubscriptionPlan
from app.models.enums import SubscriptionStatus

logger = logging.getLogger(__name__)

SETTING_KEY = "subscription_defaults"


def backfill_business_subscriptions() -> int:
    db = SessionLocal()

    try:
        # 1. Read the configured Free plan code.
        setting = db.scalar(
            select(PlatformSetting).where(
                PlatformSetting.key == SETTING_KEY
            )
        )

        if setting is None or not isinstance(setting.value, dict):
            raise RuntimeError(
                "Subscription defaults are missing or invalid."
            )

        free_plan_code = setting.value.get("free_plan_code")

        if not isinstance(free_plan_code, str) or not free_plan_code.strip():
            raise RuntimeError("Free plan code is not configured.")

        # 2. Find the active Free plan.
        free_plan = db.scalar(
            select(SubscriptionPlan).where(
                SubscriptionPlan.code == free_plan_code,
                SubscriptionPlan.is_active.is_(True),
            )
        )

        if free_plan is None:
            raise RuntimeError(
                f"Active Free plan '{free_plan_code}' was not found."
            )

        # 3. Find businesses without any subscription.
        missing_business_ids = db.scalars(
            select(Business.id)
            .where(
                ~select(BusinessSubscription.id)
                .where(
                    BusinessSubscription.business_id == Business.id
                )
                .exists()
            )
            .order_by(Business.id)
        ).all()

        created_count = 0

        # 4. Give each missing business the Free plan.
        for business_id in missing_business_ids:
            subscription = BusinessSubscription(
                business_id=business_id,
                plan_id=free_plan.id,
                status=SubscriptionStatus.active,
            )

            db.add(subscription)
            db.flush()

            # 5. Record the change for platform auditing.
            db.add(
                PlatformAuditLog(
                    actor_admin_id=None,
                    action="subscription.backfilled",
                    entity_type="business_subscription",
                    entity_id=subscription.id,
                    details={
                        "business_id": business_id,
                        "plan_id": free_plan.id,
                        "plan_code": free_plan.code,
                        "reason": "Existing business missing subscription",
                    },
                )
            )

            created_count += 1

        # 6. Save all changes together.
        db.commit()

        logger.info(
            "Subscription backfill completed. Created: %s",
            created_count,
        )

        return created_count

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)

    count = backfill_business_subscriptions()
    print(f"Backfill completed. Subscriptions created: {count}")
