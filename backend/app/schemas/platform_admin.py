from pydantic import BaseModel, EmailStr, Field


class PlatformAdminLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)