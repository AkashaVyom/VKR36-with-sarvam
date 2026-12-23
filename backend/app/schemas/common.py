"""Standardized API response envelopes."""

from typing import Any, Generic, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class ApiErrorDetail(BaseModel):
    code: str
    message: str
    details: Any | None = None


class ApiSuccessResponse(BaseModel, Generic[T]):
    success: bool = True
    data: T
    request_id: str


class ApiErrorResponse(BaseModel):
    success: bool = False
    error: ApiErrorDetail
    request_id: str
