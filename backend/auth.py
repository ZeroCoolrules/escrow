import os
import jwt
from datetime import datetime, timezone, timedelta
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from eth_account.messages import encode_defunct
from eth_account import Account

JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALG = "HS256"
JWT_TTL_DAYS = 7

SIGN_TEMPLATE = (
    "Welcome to VelvetVault \u2014 the Web3 dating & social marketplace.\n\n"
    "Sign this message to authenticate. This will not trigger a blockchain "
    "transaction or cost any gas.\n\n"
    "Wallet: {address}\nNonce: {nonce}"
)


def build_message(address: str, nonce: str) -> str:
    return SIGN_TEMPLATE.format(address=address, nonce=nonce)


def recover_address(message: str, signature: str) -> str:
    encoded = encode_defunct(text=message)
    return Account.recover_message(encoded, signature=signature)


def create_token(address: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {"sub": address.lower(), "iat": now, "exp": now + timedelta(days=JWT_TTL_DAYS)}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


bearer = HTTPBearer(auto_error=False)


async def get_current_address(creds: HTTPAuthorizationCredentials = Depends(bearer)) -> str:
    if creds is None:
        raise HTTPException(401, "Not authenticated")
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALG])
        return payload["sub"]
    except jwt.PyJWTError:
        raise HTTPException(401, "Invalid or expired token")


async def get_optional_address(creds: HTTPAuthorizationCredentials = Depends(bearer)):
    if creds is None:
        return None
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALG])
        return payload["sub"]
    except jwt.PyJWTError:
        return None
