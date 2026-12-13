"""Structured domain exceptions mapped to consistent JSON API errors."""

from __future__ import annotations


class AppError(Exception):
    """Base application exception with HTTP status and machine error code."""

    def __init__(self, message: str, *, code: str = "APP_ERROR", status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


class ValidationError(AppError):
    """Raised when client input fails business or schema validation."""

    def __init__(self, message: str, *, code: str = "VALIDATION_ERROR") -> None:
        super().__init__(message, code=code, status_code=422)


class NotFoundError(AppError):
    """Raised when a requested record does not exist."""

    def __init__(self, message: str, *, code: str = "NOT_FOUND") -> None:
        super().__init__(message, code=code, status_code=404)


class ConflictError(AppError):
    """Raised on uniqueness conflicts such as duplicate SKU or barcode."""

    def __init__(self, message: str, *, code: str = "CONFLICT") -> None:
        super().__init__(message, code=code, status_code=409)


class InsufficientStockError(AppError):
    """Raised when an operation would reduce product stock below zero."""

    def __init__(self, message: str) -> None:
        super().__init__(message, code="INSUFFICIENT_STOCK", status_code=409)
