"""Reusable domain & HTTP exceptions for VKR36."""

from fastapi import status


class Vkr36Error(Exception):
    def __init__(
        self,
        message: str,
        *,
        code: str = "INTERNAL_ERROR",
        status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


class ValidationFailure(Vkr36Error):
    def __init__(self, message: str, code: str = "VALIDATION_ERROR") -> None:
        super().__init__(message, code=code, status_code=status.HTTP_422_UNPROCESSABLE_ENTITY)


class NotFoundError(Vkr36Error):
    def __init__(self, message: str = "Resource not found", code: str = "NOT_FOUND") -> None:
        super().__init__(message, code=code, status_code=status.HTTP_404_NOT_FOUND)


class ConflictError(Vkr36Error):
    def __init__(self, message: str, code: str = "CONFLICT") -> None:
        super().__init__(message, code=code, status_code=status.HTTP_409_CONFLICT)


class ForbiddenError(Vkr36Error):
    def __init__(self, message: str = "Forbidden", code: str = "FORBIDDEN") -> None:
        super().__init__(message, code=code, status_code=status.HTTP_403_FORBIDDEN)


class TenantResolutionError(Vkr36Error):
    def __init__(self, message: str = "Invalid or unavailable tenant") -> None:
        super().__init__(message, code="TENANT_UNAVAILABLE", status_code=status.HTTP_404_NOT_FOUND)


class InfrastructureUnavailableError(Vkr36Error):
    def __init__(self, message: str = "Required database infrastructure is unavailable") -> None:
        super().__init__(
            message,
            code="SERVICE_UNAVAILABLE",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
