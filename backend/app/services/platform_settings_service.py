
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from fastapi import HTTPException, status

from app.models.platform_setting import PlatformSetting
from app.models.platform_admin import PlatformAdmin
from app.models.platform_audit_log import PlatformAuditLog
from app.models.subscription_plan import SubscriptionPlan


SUBSCRIPTION_DEFAULTS_KEY = "subscription_defaults"
MANUAL_PAYMENT_BANK_ACCOUNTS_KEY = "manual_payment_bank_accounts"

ALLOWED_PLATFORM_SETTING_KEYS = {
    SUBSCRIPTION_DEFAULTS_KEY,
    MANUAL_PAYMENT_BANK_ACCOUNTS_KEY,
}


def list_platform_settings(db: Session) -> list[PlatformSetting]:
    return list(
        db.scalars(
            select(PlatformSetting).order_by(PlatformSetting.key)
        ).all()
    )


def get_platform_setting(
    db: Session,
    key: str,
) -> PlatformSetting:
    setting = db.scalar(
        select(PlatformSetting).where(PlatformSetting.key == key)
    )

    if setting is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Platform setting not found.",
        )

    return setting


def _validate_subscription_defaults(
    db: Session,
    value: dict,
) -> None:
    trial_code = value.get("trial_plan_code")
    free_code = value.get("free_plan_code")

    allowed_fields = {"trial_plan_code", "free_plan_code"}

    if set(value.keys()) != allowed_fields:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Only trial_plan_code and free_plan_code are allowed.",
        )

    trial_code = trial_code.strip() if isinstance(trial_code, str) else trial_code
    free_code = free_code.strip() if isinstance(free_code, str) else free_code

    if not isinstance(trial_code, str) or not trial_code.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A valid trial_plan_code is required.",
        )

    if not isinstance(free_code, str) or not free_code.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A valid free_plan_code is required.",
        )

    if trial_code == free_code:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Trial and Free plans must be different.",
        )

    plans = db.scalars(
        select(SubscriptionPlan).where(
            SubscriptionPlan.code.in_([trial_code, free_code]),
            SubscriptionPlan.is_active.is_(True),
        )
    ).all()

    active_codes = {plan.code for plan in plans}

    if trial_code not in active_codes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="The selected trial plan does not exist or is inactive.",
        )

    if free_code not in active_codes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="The selected Free plan does not exist or is inactive.",
        )



def _validate_manual_payment_bank_accounts(value: dict) -> None:
    if set(value.keys()) != {"accounts"}:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Only accounts is allowed.",
        )

    accounts = value.get("accounts")

    if not isinstance(accounts, list):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Accounts must be a list.",
        )

    allowed_fields = {
        "currency",
        "bank_name",
        "account_name",
        "account_number",
        "instructions",
        "is_active",
    }

    seen_accounts = set()

    for account in accounts:
        if not isinstance(account, dict) or set(account.keys()) != allowed_fields:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Each bank account must contain exactly the supported fields.",
            )

        currency = account["currency"]
        bank_name = account["bank_name"]
        account_name = account["account_name"]
        account_number = account["account_number"]
        instructions = account["instructions"]
        is_active = account["is_active"]

        if not isinstance(currency, str) or len(currency.strip()) != 3:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Currency must be a valid three-letter code.",
            )

        if any(
            not isinstance(field, str) or not field.strip()
            for field in (bank_name, account_name, account_number)
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Bank name, account name and account number are required.",
            )

        if not isinstance(instructions, str):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Instructions must be text.",
            )

        if not isinstance(is_active, bool):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="is_active must be true or false.",
            )

        account["currency"] = currency.strip().upper()
        account["bank_name"] = bank_name.strip()
        account["account_name"] = account_name.strip()
        account["account_number"] = account_number.strip()
        account["instructions"] = instructions.strip()

        identity = (
            account["currency"],
            account["account_number"],
        )

        if identity in seen_accounts:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Duplicate bank account configuration.",
            )

        seen_accounts.add(identity)

def update_platform_setting(
    db: Session,
    admin_id: int,
    key: str,
    value: dict,
    description: str | None = None,
) -> PlatformSetting:
    if key not in ALLOWED_PLATFORM_SETTING_KEYS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This platform setting key is not supported.",
        )
    if key == SUBSCRIPTION_DEFAULTS_KEY:
        _validate_subscription_defaults(db, value)

    elif key == MANUAL_PAYMENT_BANK_ACCOUNTS_KEY:
        _validate_manual_payment_bank_accounts(value)

    setting = db.scalar(
        select(PlatformSetting)
        .where(PlatformSetting.key == key)
        .with_for_update()
    )

    if setting is None:
        setting = PlatformSetting(
            key=key,
            value=value,
            description=description,
            updated_by_admin_id=admin_id,
        )
        db.add(setting)
        db.flush()
    else:
        setting.value = value
        setting.updated_by_admin_id = admin_id

        if description is not None:
            setting.description = description

    audit_log = PlatformAuditLog(
        actor_admin_id=admin_id,
        action="platform_setting.updated",
        entity_type="platform_setting",
        entity_id=setting.id,
        details={
            "key": key,
            "value": value,
        },
    )

    db.add(audit_log)

    try:
        db.commit()
        db.refresh(setting)
        return setting

    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Platform setting could not be saved due to a conflict.",
        ) from exc

    except Exception:
        db.rollback()
        raise
