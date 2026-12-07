from fastapi import APIRouter, Depends

from app.auth.deps import student_user

router = APIRouter(prefix="/api/v1/creator", tags=["creator"], dependencies=[Depends(student_user)])
