from fastapi import APIRouter

router = APIRouter(prefix="/api/v1/public", tags=["public"])
top_level = APIRouter(include_in_schema=False)
