import httpx
from loguru import logger
from app.tasks.celery_app import celery_app
from app.config import settings


@celery_app.task(bind=True, max_retries=3)
def send_verification_email(self, to_email: str, username: str, code: str):
    try:
        _send_email(
            to=to_email,
            subject="Verify your Kambar account",
            html=f"""
            <h2>Welcome to Kambar, {username}!</h2>
            <p>Click the link to verify your email:</p>
            <a href="http://localhost:5173/verify-email?code={code}">Verify Email</a>
            <p>This link expires in 24 hours.</p>
            """,
        )
    except Exception as e:
        logger.error(f"Failed to send verification email: {e}")
        raise self.retry(exc=e, countdown=60)


@celery_app.task(bind=True, max_retries=3)
def send_password_reset_email(self, to_email: str, username: str, token: str):
    try:
        _send_email(
            to=to_email,
            subject="Reset your Kambar password",
            html=f"""
            <h2>Password Reset</h2>
            <p>Hi {username}, click the link to reset your password:</p>
            <a href="http://localhost:5173/reset-password?token={token}">Reset Password</a>
            <p>This link expires in 1 hour.</p>
            """,
        )
    except Exception as e:
        logger.error(f"Failed to send password reset email: {e}")
        raise self.retry(exc=e, countdown=60)


def _send_email(to: str, subject: str, html: str):
    if not settings.RESEND_API_KEY or settings.RESEND_API_KEY == "re_placeholder":
        logger.info(f"[DEV] Email to {to}: {subject}")
        return

    response = httpx.post(
        "https://api.resend.com/emails",
        headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
        json={
            "from": settings.EMAIL_FROM,
            "to": [to],
            "subject": subject,
            "html": html,
        },
        timeout=10,
    )
    response.raise_for_status()
