"""AWS side effects: S3 presigned uploads, wish emails via SES, private settings from SSM."""

from __future__ import annotations

import html
import os
import time
from email.mime.application import MIMEApplication
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

_cache: dict[str, tuple[float, object]] = {}


def ssm_value(name: str, ttl: int = 300) -> str:
    """Reads an SSM parameter (cached per Lambda container). Private values never live in the repo."""
    hit = _cache.get(name)
    if hit and time.time() - hit[0] < ttl:
        return hit[1]  # type: ignore[return-value]
    import boto3

    value = boto3.client("ssm").get_parameter(Name=name, WithDecryption=True)["Parameter"]["Value"]
    _cache[name] = (time.time(), value)
    return value


def invited_emails() -> set[str]:
    raw = ssm_value(os.environ["INVITED_EMAILS_PARAM"])
    return {e.strip().lower() for e in raw.split(",") if e.strip()}


class Aws:
    def __init__(self):
        import boto3

        self.s3 = boto3.client("s3")
        self.ses = boto3.client("sesv2")
        self.bucket = os.environ["UPLOADS_BUCKET"]

    def presign_put(self, key: str, content_type: str) -> str:
        return self.s3.generate_presigned_url(
            "put_object", Params={"Bucket": self.bucket, "Key": key, "ContentType": content_type}, ExpiresIn=600)

    def send_wish_email(self, wish: dict, author_email: str) -> None:
        to = ssm_value(os.environ["NOTIFY_EMAIL_PARAM"])
        msg = MIMEMultipart("mixed")
        msg["Subject"] = f"[gym] Пожелание от {wish['author']}"
        msg["From"] = os.environ["MAIL_FROM"]
        msg["To"] = to
        msg["Reply-To"] = author_email
        body = (f"Пожелание #{wish['id']} от {wish['author']} ({wish['createdAt']}):\n\n{wish['text'] or '(без текста)'}\n\n"
                f"Фото во вложении: {len(wish['photoKeys'])}\n")
        alt = MIMEMultipart("alternative")
        alt.attach(MIMEText(body, "plain", "utf-8"))
        alt.attach(MIMEText(f"<pre style='font:14px sans-serif;white-space:pre-wrap'>{html.escape(body)}</pre>", "html", "utf-8"))
        msg.attach(alt)
        for n, key in enumerate(wish["photoKeys"], 1):
            obj = self.s3.get_object(Bucket=self.bucket, Key=key)
            part = MIMEApplication(obj["Body"].read(), _subtype=key.rsplit(".", 1)[-1].replace("jpg", "jpeg"))
            part.add_header("Content-Disposition", "attachment", filename=f"photo-{n}.{key.rsplit('.', 1)[-1]}")
            msg.attach(part)
        self.ses.send_email(FromEmailAddress=msg["From"], Destination={"ToAddresses": [to]},
                            Content={"Raw": {"Data": msg.as_bytes()}})
