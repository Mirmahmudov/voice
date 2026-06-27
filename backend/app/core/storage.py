"""
Audio saqlash abstraksiyasi.

Ikki backend:
- "minio"  → production (S3-mos object storage)
- "local"  → dev/test (lokal fayl tizimi)

Tashqaridan ishlatiladigan API: put_object, get_bytes, remove_object, object_url, ensure_ready.
`object_url` MinIO uchun presigned URL qaytaradi; local uchun None (caller stream endpointidan
foydalanadi).
"""
import os
from datetime import timedelta
from pathlib import Path

from app.config import settings

# --- MinIO backend ---
_minio_client = None


def _get_minio():
    global _minio_client
    if _minio_client is None:
        from minio import Minio  # lazy import — local rejimda minio kerak emas

        _minio_client = Minio(
            settings.MINIO_ENDPOINT,
            access_key=settings.MINIO_ACCESS_KEY,
            secret_key=settings.MINIO_SECRET_KEY,
            secure=settings.MINIO_SECURE,
        )
    return _minio_client


def _is_local() -> bool:
    return settings.STORAGE_BACKEND.lower() == "local"


def _local_path(key: str) -> Path:
    return Path(settings.LOCAL_STORAGE_DIR) / key


# --- Umumiy API ---
def ensure_ready() -> None:
    if _is_local():
        Path(settings.LOCAL_STORAGE_DIR).mkdir(parents=True, exist_ok=True)
    else:
        client = _get_minio()
        if not client.bucket_exists(settings.MINIO_BUCKET):
            client.make_bucket(settings.MINIO_BUCKET)


def put_object(key: str, data: bytes, content_type: str = "audio/ogg") -> None:
    if _is_local():
        path = _local_path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return
    import io

    client = _get_minio()
    client.put_object(
        settings.MINIO_BUCKET,
        key,
        io.BytesIO(data),
        length=len(data),
        content_type=content_type,
    )


def get_bytes(key: str) -> bytes:
    if _is_local():
        return _local_path(key).read_bytes()
    client = _get_minio()
    resp = client.get_object(settings.MINIO_BUCKET, key)
    try:
        return resp.read()
    finally:
        resp.close()
        resp.release_conn()


def remove_object(key: str) -> None:
    if _is_local():
        try:
            os.remove(_local_path(key))
        except FileNotFoundError:
            pass
        return
    client = _get_minio()
    client.remove_object(settings.MINIO_BUCKET, key)


def object_url(key: str, expires_seconds: int = 3600) -> str | None:
    """MinIO uchun presigned URL; local uchun None (stream endpoint ishlatiladi)."""
    if _is_local():
        return None
    client = _get_minio()
    return client.presigned_get_object(
        settings.MINIO_BUCKET, key, expires=timedelta(seconds=expires_seconds)
    )
