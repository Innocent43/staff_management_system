from fastapi import FastAPI
from app.api import (
    auth,
    employees,
    schedules,
    workplaces,
    attendance,
    audit_log,
    tasks,
    pay_summaries,
    wage_rules,
    reports,
    users,
    face,
    platform_admin_auth,
    platform_settings,
    platform_subscriptions,
    platform_payments,
    subscription_checkout,
    paystack_webhook,
    bachs_webhook,
    platform_businesses,
    platform_users,
    platform_audit,
    platform_dashboard,
    public_subscriptions,
)
from app.core.logging import setup_logging
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings

from contextlib import asynccontextmanager

from app.services.local_face_inference import close_local_face_models


setup_logging()

@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    close_local_face_models()

app: FastAPI = FastAPI(
    title="Staff Attendance Saas",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,

    allow_origins=[settings.frontend_url],
    allow_credentials=True,
    allow_methods=["GET","POST","PUT","PATCH","DELETE"],
    allow_headers=["Authorization","Content-Type"],
)
app.include_router(auth.router)
app.include_router(platform_admin_auth.router)
app.include_router(platform_dashboard.router)
app.include_router(platform_audit.router)
app.include_router(platform_settings.router)
app.include_router(platform_subscriptions.router)
app.include_router(platform_payments.router)
app.include_router(public_subscriptions.router)
app.include_router(platform_businesses.router)
app.include_router(platform_users.router)
app.include_router(subscription_checkout.router)
app.include_router(paystack_webhook.router)
app.include_router(bachs_webhook.router)
app.include_router(users.router)
app.include_router(face.router)
app.include_router(employees.router)
app.include_router(schedules.router)
app.include_router(workplaces.router)
app.include_router(attendance.router)
app.include_router(audit_log.router)
app.include_router(tasks.router)
app.include_router(wage_rules.router)
app.include_router(pay_summaries.router)
app.include_router(reports.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}

