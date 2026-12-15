
from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.platform_admin import PlatformAdmin
from app.models.platform_audit_log import PlatformAuditLog
from app.models.platform_setting import PlatformSetting
from app.models.subscription_plan import SubscriptionPlan


FEATURES = {
    "face_verification": True,
    "payroll": True,
    "report_exports": True,
    "multiple_workplaces": True,
}

FREE_FEATURES = {code: False for code in FEATURES}

PLANS = [
    {
        "code": "free",
        "name": "Free",
        "description": "Free plan for small businesses.",
        "is_active": True,
        "is_public": True,
        "sort_order": 1,
        "max_employees": 5,
        "max_workplaces": 1,
        "features": FREE_FEATURES,
        "trial_days": 0,
    },
    {
        "code": "trial",
        "name": "Free Trial",
        "description": "Full-featured trial for new businesses.",
        "is_active": True,
        "is_public": True,
        "sort_order": 2,
        "max_employees": None,
        "max_workplaces": None,
        "features": FEATURES,
        "trial_days": 14,
    },
]

SETTING_KEY = "subscription_defaults"
SETTING_VALUE = {
    "trial_plan_code": "trial",
    "free_plan_code": "free",
}


def main():
    db = SessionLocal()

    try:
        admin = db.scalar(
            select(PlatformAdmin)
            .where(PlatformAdmin.is_active.is_(True))
            .order_by(PlatformAdmin.id)
        )

        if admin is None:
            raise RuntimeError(
                "No active platform admin exists. Provision one first."
            )

        for plan_data in PLANS:
            plan = db.scalar(
                select(SubscriptionPlan).where(
                    SubscriptionPlan.code == plan_data["code"]
                )
            )

            if plan is None:
                plan = SubscriptionPlan(**plan_data)
                db.add(plan)
                db.flush()

                db.add(
                    PlatformAuditLog(
                        actor_admin_id=admin.id,
                        action="subscription_plan.created",
                        entity_type="subscription_plan",
                        entity_id=plan.id,
                        details={"code": plan.code},
                    )
                )

                print(f"Created plan: {plan.code}")
            else:
                print(f"Preserved existing plan: {plan.code}")

            if not plan.is_active:
                raise RuntimeError(
                    f"The existing {plan.code} plan is inactive. "
                    "Activate it before configuring subscription defaults."
                )

            if plan.code == "trial" and plan.trial_days <= 0:
                raise RuntimeError(
                    "The trial plan must have trial_days greater than zero."
                )

        setting = db.scalar(
            select(PlatformSetting).where(
                PlatformSetting.key == SETTING_KEY
            )
        )

        if setting is None:
            setting = PlatformSetting(
                key=SETTING_KEY,
                value=SETTING_VALUE,
                description="Default trial and Free subscription plans.",
                updated_by_admin_id=admin.id,
            )
            db.add(setting)
            db.flush()

            db.add(
                PlatformAuditLog(
                    actor_admin_id=admin.id,
                    action="platform_setting.updated",
                    entity_type="platform_setting",
                    entity_id=setting.id,
                    details={
                        "key": SETTING_KEY,
                        "value": SETTING_VALUE,
                    },
                )
            )

            print("Created subscription defaults.")
        else:
            print("Preserved existing subscription defaults.")

        db.commit()
        print("Subscription seed completed successfully.")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    main()
