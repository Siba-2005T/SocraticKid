# =============================================================================
# SocraticKid Backend — Xác thực JWT từ NextAuth
# Python giải mã token mà Next.js phát ra để biết học sinh nào đang gọi
# =============================================================================

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from config import settings

security = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> dict:
    """
    Giải mã JWT Token từ NextAuth.
    Frontend phải gửi header: Authorization: Bearer <token>
    Trả về dict chứa thông tin user: id, email, role, gradeLevel
    """
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Chưa đăng nhập. Vui lòng đăng nhập để tiếp tục.",
        )

    token = credentials.credentials
    try:
        # NextAuth ký token bằng NEXTAUTH_SECRET với thuật toán HS256
        payload = jwt.decode(
            token,
            settings.NEXTAUTH_SECRET,
            algorithms=["HS256"],
        )
        user_id: str = payload.get("id") or payload.get("sub")
        if user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token không hợp lệ.",
            )
        return {
            "id": user_id,
            "email": payload.get("email", ""),
            "role": payload.get("role", "STUDENT"),
            "gradeLevel": payload.get("gradeLevel", 6),
        }
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.",
        )


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> dict | None:
    """
    Giống get_current_user nhưng không bắt buộc đăng nhập.
    Dùng cho các endpoint cho phép cả khách vãng lai.
    """
    try:
        return get_current_user(credentials)
    except HTTPException:
        return None


def get_user_from_proxy_header(request: Request) -> dict | None:
    """
    Đọc user info từ header X-User-Id do Next.js proxy gắn vào.
    Next.js đã xác thực user server-side trước khi forward sang Python.
    Đây là cách đơn giản và đáng tin cậy nhất khi dùng Next.js làm proxy.
    """
    user_id = request.headers.get("X-User-Id", "").strip()
    user_role = request.headers.get("X-User-Role", "STUDENT").strip()
    if not user_id:
        return None
    return {
        "id": user_id,
        "role": user_role,
        "email": "",
        "gradeLevel": 6,
    }

