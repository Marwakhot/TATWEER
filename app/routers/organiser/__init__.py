from fastapi import APIRouter, Depends

from app.auth.deps import organiser_user

router = APIRouter(prefix="/api/v1/organiser", tags=["organiser"], dependencies=[Depends(organiser_user)])
