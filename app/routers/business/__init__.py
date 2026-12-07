from fastapi import APIRouter, Depends

from app.auth.deps import business_user

router = APIRouter(prefix="/api/v1/business", tags=["business"], dependencies=[Depends(business_user)])
