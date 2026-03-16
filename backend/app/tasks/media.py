from loguru import logger
from app.tasks.celery_app import celery_app


@celery_app.task
def process_uploaded_image(file_key: str, bucket: str):
    """Post-process uploaded images (thumbnail generation, etc.)"""
    logger.info(f"Processing image: {bucket}/{file_key}")
    # Future: generate thumbnails, extract metadata
