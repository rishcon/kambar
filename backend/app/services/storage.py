import io
import uuid
from typing import BinaryIO

import boto3
from botocore.exceptions import ClientError
from PIL import Image

from app.config import settings


def get_s3_client():
    return boto3.client(
        "s3",
        endpoint_url=f"{'https' if settings.MINIO_USE_SSL else 'http'}://{settings.MINIO_ENDPOINT}",
        aws_access_key_id=settings.MINIO_ACCESS_KEY,
        aws_secret_access_key=settings.MINIO_SECRET_KEY,
        region_name="us-east-1",
    )


def ensure_buckets():
    s3 = get_s3_client()
    for bucket in [settings.MINIO_BUCKET_AVATARS, settings.MINIO_BUCKET_FILES]:
        try:
            s3.head_bucket(Bucket=bucket)
        except ClientError:
            s3.create_bucket(Bucket=bucket)
            # Make bucket publicly readable
            s3.put_bucket_policy(
                Bucket=bucket,
                Policy=f'''{{
                    "Version": "2012-10-17",
                    "Statement": [{{
                        "Effect": "Allow",
                        "Principal": {{"AWS": "*"}},
                        "Action": "s3:GetObject",
                        "Resource": "arn:aws:s3:::{bucket}/*"
                    }}]
                }}''',
            )


def upload_avatar(file_data: bytes, user_id: uuid.UUID, content_type: str = "image/jpeg") -> str:
    # Resize avatar to 256x256
    img = Image.open(io.BytesIO(file_data))
    img = img.convert("RGB")
    img.thumbnail((256, 256), Image.LANCZOS)

    output = io.BytesIO()
    img.save(output, format="JPEG", quality=85)
    output.seek(0)

    s3 = get_s3_client()
    key = f"avatars/{user_id}.jpg"
    s3.upload_fileobj(
        output,
        settings.MINIO_BUCKET_AVATARS,
        key,
        ExtraArgs={"ContentType": "image/jpeg"},
    )

    if settings.MINIO_PUBLIC_URL:
        base_url = settings.MINIO_PUBLIC_URL.rstrip("/")
    else:
        base_url = f"{'https' if settings.MINIO_USE_SSL else 'http'}://{settings.MINIO_ENDPOINT}"
    return f"{base_url}/{settings.MINIO_BUCKET_AVATARS}/{key}"


def upload_group_icon(file_data: bytes, group_id: uuid.UUID, content_type: str = "image/jpeg") -> str:
    img = Image.open(io.BytesIO(file_data))
    img = img.convert("RGB")
    img.thumbnail((256, 256), Image.LANCZOS)

    output = io.BytesIO()
    img.save(output, format="JPEG", quality=85)
    output.seek(0)

    s3 = get_s3_client()
    key = f"groups/{group_id}.jpg"
    s3.upload_fileobj(
        output,
        settings.MINIO_BUCKET_AVATARS,
        key,
        ExtraArgs={"ContentType": "image/jpeg"},
    )

    if settings.MINIO_PUBLIC_URL:
        base_url = settings.MINIO_PUBLIC_URL.rstrip("/")
    else:
        base_url = f"{'https' if settings.MINIO_USE_SSL else 'http'}://{settings.MINIO_ENDPOINT}"
    return f"{base_url}/{settings.MINIO_BUCKET_AVATARS}/{key}"


def upload_file(
    file_data: bytes,
    filename: str,
    content_type: str,
    room_id: uuid.UUID,
) -> tuple[str, str]:
    """Returns (url, storage_key)"""
    unique_name = f"{uuid.uuid4()}_{filename}"
    key = f"rooms/{room_id}/{unique_name}"

    s3 = get_s3_client()
    s3.put_object(
        Bucket=settings.MINIO_BUCKET_FILES,
        Key=key,
        Body=file_data,
        ContentType=content_type,
    )

    if settings.MINIO_PUBLIC_URL:
        base_url = settings.MINIO_PUBLIC_URL.rstrip("/")
    else:
        base_url = f"{'https' if settings.MINIO_USE_SSL else 'http'}://{settings.MINIO_ENDPOINT}"
    url = f"{base_url}/{settings.MINIO_BUCKET_FILES}/{key}"
    return url, key


def delete_file(key: str, bucket: str) -> None:
    s3 = get_s3_client()
    s3.delete_object(Bucket=bucket, Key=key)
