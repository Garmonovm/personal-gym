"""Cognito Pre sign-up trigger: only emails from the SSM allowlist may create an account."""

from __future__ import annotations

from .aws import invited_emails


def handler(event: dict, _context: object = None) -> dict:
    if event.get("triggerSource") != "PreSignUp_ExternalProvider":
        raise Exception("INVITE_ONLY")  # only Google sign-in; no native username/password accounts
    email = str(event.get("request", {}).get("userAttributes", {}).get("email", "")).strip().lower()
    if not email or email not in invited_emails():
        # Cognito shows this text in the redirect error; the app turns it into "Доступ по приглашению".
        raise Exception("INVITE_ONLY")
    return event
