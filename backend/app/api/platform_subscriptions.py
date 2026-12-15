
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.platform_admin import PlatformAdmin
from app.schemas.subscription import (
    SubscriptionPlanCreate,
    SubscriptionPlanOut,
    SubscriptionPlanUpdate,
    SubscriptionPriceCreate,
    SubscriptionPriceOut,
    SubscriptionPriceUpdate,
)
from app.security.platform_admin_dependencies import (
    get_current_platform_admin,
)
from app.services.subscriptions.feature_catalog import get_feature_catalog
from app.services.subscriptions.plans import (
    create_plan,
    create_plan_price,
    get_plan,
    list_plan_prices,
    list_plans,
    update_plan,
    update_plan_price,
)

router = APIRouter(
    prefix="/platform-admin/subscriptions",
    tags=["Platform Admin Subscriptions"],
)


@router.get("/features")
def get_subscription_features(
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return get_feature_catalog()


@router.get("/plans", response_model=list[SubscriptionPlanOut])
def get_subscription_plans(
    db: Session = Depends(get_db),
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return list_plans(db, include_inactive=True)


@router.post(
    "/plans",
    response_model=SubscriptionPlanOut,
    status_code=status.HTTP_201_CREATED,
)
def add_subscription_plan(
    payload: SubscriptionPlanCreate,
    db: Session = Depends(get_db),
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return create_plan(db, admin.id, payload)


@router.get("/plans/{plan_id}", response_model=SubscriptionPlanOut)
def get_subscription_plan(
    plan_id: int,
    db: Session = Depends(get_db),
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return get_plan(db, plan_id)


@router.patch("/plans/{plan_id}", response_model=SubscriptionPlanOut)
def edit_subscription_plan(
    plan_id: int,
    payload: SubscriptionPlanUpdate,
    db: Session = Depends(get_db),
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return update_plan(db, admin.id, plan_id, payload)


@router.get(
    "/plans/{plan_id}/prices",
    response_model=list[SubscriptionPriceOut],
)
def get_subscription_plan_prices(
    plan_id: int,
    db: Session = Depends(get_db),
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return list_plan_prices(db, plan_id, include_inactive=True)


@router.post(
    "/plans/{plan_id}/prices",
    response_model=SubscriptionPriceOut,
    status_code=status.HTTP_201_CREATED,
)
def add_subscription_plan_price(
    plan_id: int,
    payload: SubscriptionPriceCreate,
    db: Session = Depends(get_db),
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return create_plan_price(db, admin.id, plan_id, payload)


@router.patch(
    "/prices/{price_id}",
    response_model=SubscriptionPriceOut,
)
def edit_subscription_plan_price(
    price_id: int,
    payload: SubscriptionPriceUpdate,
    db: Session = Depends(get_db),
    admin: PlatformAdmin = Depends(get_current_platform_admin),
):
    return update_plan_price(db, admin.id, price_id, payload)
