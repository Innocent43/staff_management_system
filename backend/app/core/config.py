from typing import Literal
from pydantic_settings import BaseSettings,SettingsConfigDict

class Settings(BaseSettings):
    database_url: str
    secret_key: str
    access_token_expire_minute: int = 15
    refresh_token_expire_days: int = 30
    refresh_cookie_name: str = "stafftrack_refresh"
    platform_admin_refresh_cookie_name: str = "stafftrack_platform_admin_refresh"
    cookie_secure: bool = False
    redis_url: str = "redis://localhost:6379/0"
    frontend_url: str = "http://localhost:3000"

    
    brevo_api_key: str | None = None
    geoapify_api_key: str | None = None
    
    
    email_from: str = "no-reply@localhost"
    
    #cloudflare R2 storage
    r2_endpoint_url: str | None = None
    r2_access_key_id: str | None = None
    r2_secret_access_key: str | None = None
    r2_bucket_name: str | None = None

    # Employee biometric template encryption
    face_encryption_key: str | None = None
    face_encryption_key_version: int = 1

    # External face-processing service
    face_inference_url: str | None = None
    face_inference_api_key: str | None = None
    face_inference_timeout_seconds: float = 15.0


    # Payment providers
    paystack_secret_key: str | None = None
    paystack_webhook_secret: str | None = None

    bachs_api_key: str | None = None
    bachs_webhook_secret: str | None = None
    bachs_environment: Literal["sandbox", "live"] = "sandbox"

    payment_request_timeout_seconds: float = 15.0

    @property
    def bachs_api_base_url(self) -> str:
        if self.bachs_environment == "live":
            return "https://api.bachs.io"
        return "https://sandbox-api.bachs.io"


    model_config = SettingsConfigDict(env_file=".env")


settings = Settings()

