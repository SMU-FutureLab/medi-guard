
import base64
import binascii
import logging
from typing import Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from services.medicine_service import (
    search_medicines,
    get_medicine_detail,
    get_medicine_contents
)
from services.photo_service import recognize_medicine

logger = logging.getLogger(__name__)


router = APIRouter(
    prefix="/api/v1/medicines",
    tags=["Medicines"]
)


@router.get("")
def get_medicines(
    keyword: str = Query(..., min_length=1, description="검색할 의약품명"),
    page: int = Query(1, ge=1, description="페이지 번호"),
    size: int = Query(10, ge=1, le=100, description="페이지당 조회 개수")
):
    try:
        return search_medicines(
            keyword=keyword,
            page=page,
            size=size
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="의약품 검색 중 오류가 발생했습니다."
        )


class PhotoRequest(BaseModel):
    # 앱이 긴 변 1280px JPEG로 줄여서 보내므로 보통 1MB 이하. 넉넉히 8MB(base64)까지 받는다
    image_base64: str = Field(..., min_length=1, max_length=8_000_000, description="약 포장 사진 (base64)")
    mime_type: Literal["image/jpeg", "image/png", "image/webp"] = "image/jpeg"


@router.post("/recognize")
def recognize_photo(body: PhotoRequest):
    """사진에서 제품명을 읽어 의약품 후보를 찾는다. 못 찾으면 items가 빈 목록이다."""
    try:
        image = base64.b64decode(body.image_base64, validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(status_code=400, detail="사진을 읽을 수 없습니다.")

    try:
        return recognize_medicine(image, body.mime_type)

    except Exception:
        logger.exception("사진 인식 실패")
        raise HTTPException(
            status_code=502,
            detail="사진을 분석하지 못했습니다. 잠시 후 다시 시도해 주세요."
        )


@router.get("/{item_seq}")
def get_medicine(item_seq: str):
    try:
        medicine = get_medicine_detail(item_seq)

        if medicine is None:
            raise HTTPException(
                status_code=404,
                detail="해당 의약품을 찾을 수 없습니다."
            )

        return medicine

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="의약품 상세 정보 조회 중 오류가 발생했습니다."
        )

@router.get("/{item_seq}/contents")
def get_medicine_original_contents(item_seq: str):
    try:
        result = get_medicine_contents(item_seq)

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="해당 의약품을 찾을 수 없습니다."
            )

        return result

    except HTTPException:
        raise

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="의약품 공식 원문 조회 중 오류가 발생했습니다."
        )