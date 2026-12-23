"""Pydantic schemas for employee invitations and workspace memberships."""

from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class CreateInvitationRequest(BaseModel):
    email: EmailStr
    role_code: str = Field(..., min_length=2, max_length=48)


class AcceptInvitationRequest(BaseModel):
    token: str = Field(..., min_length=16, max_length=256)


class UpdateEmployeeRoleRequest(BaseModel):
    role_code: str = Field(..., min_length=2, max_length=48)


class EmployeeOut(BaseModel):
    membership_id: str
    user_id: str
    full_name: str
    email: str
    role_code: str
    status: str
    joined_at: datetime | None = None
    created_at: datetime


class InvitationOut(BaseModel):
    id: str
    email: str
    role_code: str
    status: str
    expires_at: datetime
    accepted_at: datetime | None = None
    created_at: datetime
