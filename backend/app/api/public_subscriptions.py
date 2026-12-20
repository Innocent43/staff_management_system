
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.subscription import (
    SubscriptionPlanDetailOut,
    SubscriptionPlanOut,
)
from app.services.subscriptions.plans import (
    list_plans,
    list_plan_prices,
)

router = APIRouter(
    prefix="/subscriptions",
    tags=["Public Subscriptions"],
)


@router.get(
    "/plans",
    response_model=list[SubscriptionPlanDetailOut],
)
def get_public_subscription_plans(
    db: Session = Depends(get_db),
):
    plans = list_plans(db, include_inactive=False)

    results = []

    for plan in plans:
        plan_data = SubscriptionPlanOut.model_validate(plan).model_dump()

        plan_data["prices"] = list_plan_prices(
            db,
            plan.id,
            include_inactive=False,
        )

        results.append(plan_data)

    return results
