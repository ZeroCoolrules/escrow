import os
import uuid
import json
import re
import secrets
from datetime import datetime, timezone
from typing import Optional, List

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from dotenv import load_dotenv

from database import db
from auth import (
    build_message, recover_address, create_token,
    get_current_address, get_optional_address,
)
import seed_data as seed
from emergentintegrations.llm.chat import LlmChat, UserMessage, TextDelta, StreamDone

load_dotenv()
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")

app = FastAPI(title="VelvetVault API")
api = APIRouter(prefix="/api")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def new_id():
    return str(uuid.uuid4())


def clean(doc: dict) -> dict:
    doc.pop("_id", None)
    return doc


# ----------------------- Models -----------------------
class NonceReq(BaseModel):
    address: str


class VerifyReq(BaseModel):
    address: str
    signature: str


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    city: Optional[str] = None
    bio: Optional[str] = None
    photo: Optional[str] = None
    tags: Optional[List[str]] = None
    hourly: Optional[float] = None


class SwipeReq(BaseModel):
    profile_id: str
    direction: str  # like | pass


class PostReq(BaseModel):
    text: str
    image: Optional[str] = None


class CommentReq(BaseModel):
    text: str


class TipReq(BaseModel):
    amount: float
    currency: str = "ETH"


class BidReq(BaseModel):
    amount: float


class ListingReq(BaseModel):
    title: str
    category: str
    price: float
    currency: str = "ETH"
    image: Optional[str] = None
    desc: str = ""


class ClassifiedReq(BaseModel):
    title: str
    category: str
    location: str
    price: float
    currency: str = "ETH"
    desc: str = ""


class BuyReq(BaseModel):
    item_id: str


class WithdrawReq(BaseModel):
    currency: str
    amount: float


class AutoWithdrawReq(BaseModel):
    enabled: bool
    mode: str = "threshold"
    currency: str = "ETH"
    threshold: float = 1.0


class VerifyCreatorReq(BaseModel):
    signature: Optional[str] = None


class EscrowDealReq(BaseModel):
    ref: str
    title: str = ""
    seller: str
    amount: float
    onchain_id: Optional[int] = None
    tx_hash: Optional[str] = None


class EscrowStateReq(BaseModel):
    state: str
    tx_hash: Optional[str] = None


class AIMatchReq(BaseModel):
    preferences: str


class AIBioReq(BaseModel):
    keywords: str


class AIChatReq(BaseModel):
    session_id: str
    message: str


# ----------------------- Wallet helpers -----------------------
DEFAULT_BALANCES = {"ETH": 5.0, "USDT": 2500.0, "VELVET": 5000.0}


async def get_user(address: str):
    u = await db.users.find_one({"address": address})
    return clean(u) if u else None


async def ensure_user(address: str):
    address = address.lower()
    u = await db.users.find_one({"address": address})
    if not u:
        doc = {
            "id": new_id(),
            "address": address,
            "name": f"Anon {address[2:6].upper()}",
            "age": None,
            "city": "",
            "bio": "New to VelvetVault. Say hi \U0001F44B",
            "photo": seed.IMG["p2"],
            "tags": [],
            "hourly": 0.1,
            "verified": False,
            "balances": dict(DEFAULT_BALANCES),
            "earnings": {"ETH": 0.35, "USDT": 120.0, "VELVET": 400.0},
            "auto_withdraw": {"enabled": False, "mode": "threshold", "currency": "ETH",
                              "threshold": 1.0, "last_payout": None},
            "created_at": now_iso(),
        }
        await db.users.insert_one(doc)
        return clean(doc)
    return clean(u)


async def adjust_balance(address: str, currency: str, delta: float):
    user = await db.users.find_one({"address": address})
    bal = user.get("balances", dict(DEFAULT_BALANCES))
    current = bal.get(currency, 0)
    if delta < 0 and current + delta < -1e-9:
        raise HTTPException(400, f"Insufficient {currency} balance")
    bal[currency] = round(current + delta, 6)
    await db.users.update_one({"address": address}, {"$set": {"balances": bal}})
    return bal


async def add_tx(address: str, kind: str, amount: float, currency: str, meta: str):
    await db.transactions.insert_one({
        "id": new_id(), "address": address, "kind": kind, "amount": amount,
        "currency": currency, "meta": meta, "created_at": now_iso(),
    })


async def credit_earnings(seller_address: str, currency: str, amount: float, meta: str):
    """Credit a creator's withdrawable earnings when their content is bought/tipped."""
    if not seller_address:
        return
    user = await db.users.find_one({"address": seller_address})
    if not user:
        return
    earnings = user.get("earnings", {})
    earnings[currency] = round(earnings.get(currency, 0) + amount, 6)
    await db.users.update_one({"address": seller_address}, {"$set": {"earnings": earnings}})
    await add_tx(seller_address, "earning", amount, currency, meta)
    await maybe_auto_withdraw(seller_address)


async def _do_withdraw(address: str, currency: str, amount: float, auto: bool = False):
    user = await db.users.find_one({"address": address})
    earnings = user.get("earnings", {})
    available = earnings.get(currency, 0)
    if amount <= 0 or amount > available + 1e-9:
        raise HTTPException(400, f"Insufficient {currency} earnings. Available: {available}")
    earnings[currency] = round(available - amount, 6)
    await db.users.update_one({"address": address}, {"$set": {"earnings": earnings}})
    tx_hash = "0x" + secrets.token_hex(32)
    rec = {"id": new_id(), "address": address, "currency": currency, "amount": amount,
           "tx_hash": tx_hash, "to": address, "status": "confirmed", "auto": auto,
           "created_at": now_iso()}
    await db.withdrawals.insert_one(dict(rec))
    label = "Auto-payout" if auto else "Payout"
    await add_tx(address, "withdrawal", -amount, currency, f"{label} to {address[:6]}\u2026{address[-4:]}")
    return tx_hash, earnings


async def maybe_auto_withdraw(address: str):
    user = await db.users.find_one({"address": address})
    if not user:
        return
    cfg = user.get("auto_withdraw") or {}
    if not cfg.get("enabled"):
        return
    cur = cfg.get("currency", "ETH")
    mode = cfg.get("mode", "threshold")
    available = (user.get("earnings") or {}).get(cur, 0)
    if available <= 0:
        return
    due = False
    if mode == "threshold":
        thr = float(cfg.get("threshold", 0) or 0)
        due = thr > 0 and available >= thr
    elif mode in ("daily", "weekly"):
        interval = 86400 if mode == "daily" else 604800
        last = cfg.get("last_payout")
        if not last:
            due = False  # clock starts now; first payout after one interval
        else:
            try:
                elapsed = (datetime.now(timezone.utc) - datetime.fromisoformat(last)).total_seconds()
                due = elapsed >= interval
            except Exception:
                due = False
    if due:
        try:
            await _do_withdraw(address, cur, available, auto=True)
            cfg["last_payout"] = now_iso()
            await db.users.update_one({"address": address}, {"$set": {"auto_withdraw": cfg}})
        except HTTPException:
            pass


async def notify(to_address: str, ntype: str, text: str, link: str = "", actor: str = ""):
    if not to_address:
        return
    await db.notifications.insert_one({
        "id": new_id(), "to": to_address.lower(), "type": ntype, "text": text,
        "link": link, "actor": actor, "read": False, "created_at": now_iso(),
    })


async def notify_followers(author_address: str, author_name: str, text: str, link: str):
    if not author_address:
        return
    async for f in db.follows.find({"target": author_address.lower()}):
        await notify(f["follower"], "content", text, link, author_name)


# ----------------------- Auth -----------------------
@api.post("/auth/nonce")
async def auth_nonce(body: NonceReq):
    address = body.address.lower()
    nonce = secrets.token_hex(16)
    await db.nonces.update_one(
        {"address": address},
        {"$set": {"address": address, "nonce": nonce, "created_at": now_iso()}},
        upsert=True,
    )
    return {"message": build_message(address, nonce), "nonce": nonce}


@api.post("/auth/verify")
async def auth_verify(body: VerifyReq):
    address = body.address.lower()
    rec = await db.nonces.find_one({"address": address})
    if not rec:
        raise HTTPException(400, "Request a nonce first")
    message = build_message(address, rec["nonce"])
    try:
        recovered = recover_address(message, body.signature)
    except Exception:
        raise HTTPException(401, "Signature verification failed")
    if recovered.lower() != address:
        raise HTTPException(401, "Signature does not match address")
    await db.nonces.delete_one({"address": address})
    user = await ensure_user(address)
    token = create_token(address)
    return {"token": token, "user": user}


@api.post("/auth/demo")
async def auth_demo():
    from eth_account import Account
    acct = Account.create()
    address = acct.address.lower()
    user = await ensure_user(address)
    await db.users.update_one({"address": address}, {"$set": {"is_demo": True}})
    token = create_token(address)
    user["is_demo"] = True
    return {"token": token, "user": user}


@api.get("/auth/me")
async def auth_me(address: str = Depends(get_current_address)):
    user = await get_user(address)
    if not user:
        user = await ensure_user(address)
    return user


@api.put("/profile")
async def update_profile(body: ProfileUpdate, address: str = Depends(get_current_address)):
    updates = {k: v for k, v in body.dict().items() if v is not None}
    if updates:
        await db.users.update_one({"address": address}, {"$set": updates})
    return await get_user(address)


@api.get("/creators/verify/nonce")
async def creator_verify_nonce(address: str = Depends(get_current_address)):
    nonce = secrets.token_hex(16)
    msg = (f"Verify you own this wallet to earn the VelvetVault gold checkmark.\n\n"
           f"Wallet: {address}\nNonce: {nonce}")
    await db.nonces.update_one({"address": f"verify:{address}"},
                               {"$set": {"address": f"verify:{address}", "nonce": nonce,
                                         "message": msg, "created_at": now_iso()}}, upsert=True)
    return {"message": msg}


@api.post("/creators/verify")
async def creator_verify(body: VerifyCreatorReq, address: str = Depends(get_current_address)):
    user = await db.users.find_one({"address": address})
    is_demo = user.get("is_demo", False)
    if body.signature:
        rec = await db.nonces.find_one({"address": f"verify:{address}"})
        if not rec:
            raise HTTPException(400, "Request a verification nonce first")
        try:
            recovered = recover_address(rec["message"], body.signature)
        except Exception:
            raise HTTPException(401, "Signature verification failed")
        if recovered.lower() != address:
            raise HTTPException(401, "Signature does not match wallet")
        await db.nonces.delete_one({"address": f"verify:{address}"})
    elif not is_demo:
        raise HTTPException(400, "A wallet signature is required to verify")
    await db.users.update_one({"address": address}, {"$set": {"verified": True}})
    # Reflect on this creator's existing content.
    name = user.get("name")
    await db.posts.update_many({"author_address": address}, {"$set": {"verified": True}})
    await db.marketplace.update_many({"seller_address": address}, {"$set": {"verified": True}})
    return await get_user(address)


# ----------------------- Dating -----------------------
@api.get("/dating/profiles")
async def dating_profiles(address: Optional[str] = Depends(get_optional_address)):
    swiped = set()
    if address:
        async for s in db.swipes.find({"address": address}):
            swiped.add(s["profile_id"])
    out = []
    async for p in db.profiles.find():
        p = clean(p)
        if p["id"] not in swiped:
            out.append(p)
    return out


@api.post("/dating/swipe")
async def dating_swipe(body: SwipeReq, address: str = Depends(get_current_address)):
    await db.swipes.insert_one({
        "id": new_id(), "address": address, "profile_id": body.profile_id,
        "direction": body.direction, "created_at": now_iso(),
    })
    matched = False
    if body.direction == "like":
        prof = await db.profiles.find_one({"id": body.profile_id})
        if prof:
            match_chance = (hash(body.profile_id + address) % 100) < 65
            if match_chance:
                matched = True
                await db.matches.insert_one({
                    "id": new_id(), "address": address, "profile_id": body.profile_id,
                    "name": prof["name"], "photo": prof["photo"], "created_at": now_iso(),
                })
    return {"matched": matched}


@api.get("/dating/matches")
async def dating_matches(address: str = Depends(get_current_address)):
    out = []
    async for m in db.matches.find({"address": address}).sort("created_at", -1):
        out.append(clean(m))
    return out


# ----------------------- Messages -----------------------
@api.get("/messages/{match_id}")
async def get_messages(match_id: str, address: str = Depends(get_current_address)):
    out = []
    async for m in db.dm.find({"match_id": match_id}).sort("created_at", 1):
        out.append(clean(m))
    return out


@api.post("/messages/{match_id}")
async def send_message(match_id: str, body: CommentReq, address: str = Depends(get_current_address)):
    match = await db.matches.find_one({"id": match_id})
    msg = {"id": new_id(), "match_id": match_id, "sender": "me",
           "text": body.text, "created_at": now_iso()}
    await db.dm.insert_one(dict(msg))
    reply_text = None
    if match and EMERGENT_LLM_KEY:
        try:
            chat = LlmChat(
                api_key=EMERGENT_LLM_KEY, session_id=f"dm-{match_id}",
                system_message=(f"You are {match['name']}, a flirty, witty match on a Web3 dating "
                                "app called VelvetVault. Keep replies short (1-2 sentences), playful and warm."),
            ).with_model("openai", "gpt-5.4")
            reply_text = await chat.send_message(UserMessage(text=body.text))
        except Exception:
            reply_text = "Hey! You've got great taste \U0001F60F"
    if reply_text:
        reply = {"id": new_id(), "match_id": match_id, "sender": "them",
                 "text": reply_text.strip(), "created_at": now_iso()}
        await db.dm.insert_one(dict(reply))
    return {"ok": True, "reply": reply_text}


# ----------------------- Social Feed -----------------------
@api.get("/feed")
async def get_feed():
    out = []
    async for p in db.posts.find().sort("created_at", -1):
        out.append(clean(p))
    return out


@api.post("/feed")
async def create_post(body: PostReq, address: str = Depends(get_current_address)):
    user = await get_user(address)
    doc = {
        "id": new_id(), "author": user["name"], "author_address": address,
        "avatar": user.get("photo"), "verified": user.get("verified", False),
        "text": body.text, "image": body.image, "likes": 0, "collects": 0,
        "tips": 0.0, "comments": [], "created_at": now_iso(),
    }
    await db.posts.insert_one(dict(doc))
    await notify_followers(address, user["name"], f"{user['name']} shared a new post", "/feed")
    return clean(doc)


@api.post("/feed/{post_id}/like")
async def like_post(post_id: str, address: str = Depends(get_current_address)):
    await db.posts.update_one({"id": post_id}, {"$inc": {"likes": 1}})
    p = await db.posts.find_one({"id": post_id})
    return {"likes": p["likes"] if p else 0}


@api.post("/feed/{post_id}/collect")
async def collect_post(post_id: str, address: str = Depends(get_current_address)):
    await adjust_balance(address, "VELVET", -10)
    await add_tx(address, "collect", -10, "VELVET", f"Collected post {post_id}")
    await db.posts.update_one({"id": post_id}, {"$inc": {"collects": 1}})
    p = await db.posts.find_one({"id": post_id})
    if p and p.get("author_address"):
        await credit_earnings(p["author_address"], "VELVET", 10, f"Collect on your post")
    return {"collects": p["collects"] if p else 0}


@api.post("/feed/{post_id}/tip")
async def tip_post(post_id: str, body: TipReq, address: str = Depends(get_current_address)):
    await adjust_balance(address, body.currency, -body.amount)
    await add_tx(address, "tip", -body.amount, body.currency, f"Tipped post {post_id}")
    await db.posts.update_one({"id": post_id}, {"$inc": {"tips": body.amount}})
    p = await db.posts.find_one({"id": post_id})
    if p and p.get("author_address"):
        await credit_earnings(p["author_address"], body.currency, body.amount, "Tip on your post")
    return {"tips": p["tips"] if p else 0}


@api.post("/feed/{post_id}/comment")
async def comment_post(post_id: str, body: CommentReq, address: str = Depends(get_current_address)):
    user = await get_user(address)
    comment = {"id": new_id(), "author": user["name"], "text": body.text, "created_at": now_iso()}
    await db.posts.update_one({"id": post_id}, {"$push": {"comments": comment}})
    return comment


# ----------------------- Marketplace -----------------------
@api.get("/marketplace")
async def get_marketplace():
    out = []
    async for i in db.marketplace.find().sort("created_at", -1):
        out.append(clean(i))
    return out


@api.post("/marketplace")
async def create_listing(body: ListingReq, address: str = Depends(get_current_address)):
    user = await get_user(address)
    doc = {"id": new_id(), **body.dict(), "seller": user["name"], "seller_address": address,
           "rating": 5.0, "verified": user.get("verified", False), "created_at": now_iso()}
    await db.marketplace.insert_one(dict(doc))
    await notify_followers(address, user["name"], f"{user['name']} listed \"{body.title}\"", "/marketplace")
    return clean(doc)


@api.post("/marketplace/buy")
async def buy_item(body: BuyReq, address: str = Depends(get_current_address)):
    item = await db.marketplace.find_one({"id": body.item_id})
    if not item:
        raise HTTPException(404, "Item not found")
    await adjust_balance(address, item["currency"], -item["price"])
    await add_tx(address, "purchase", -item["price"], item["currency"], f"Bought {item['title']}")
    await db.orders.insert_one({"id": new_id(), "address": address, "item_id": body.item_id,
                                "title": item["title"], "price": item["price"],
                                "currency": item["currency"], "created_at": now_iso()})
    if item.get("seller_address"):
        await credit_earnings(item["seller_address"], item["currency"], item["price"], f"Sale: {item['title']}")
    return {"ok": True, "message": f"Purchased {item['title']}"}


# ----------------------- Auctions (virtual time) -----------------------
@api.get("/auctions")
async def get_auctions():
    out = []
    async for a in db.auctions.find().sort("hours_left", 1):
        a = clean(a)
        bids = []
        async for b in db.bids.find({"auction_id": a["id"]}).sort("amount", -1).limit(5):
            bids.append(clean(b))
        a["recent_bids"] = bids
        out.append(a)
    return out


@api.post("/auctions/{auction_id}/bid")
async def place_bid(auction_id: str, body: BidReq, address: str = Depends(get_current_address)):
    auction = await db.auctions.find_one({"id": auction_id})
    if not auction:
        raise HTTPException(404, "Auction not found")
    if body.amount <= auction["current_bid"]:
        raise HTTPException(400, f"Bid must be higher than current bid of {auction['current_bid']} {auction['currency']}")
    await adjust_balance(address, auction["currency"], 0)  # validate currency exists
    user = await get_user(address)
    short = f"{address[:4]}...{address[-4:]}"
    await db.bids.insert_one({"id": new_id(), "auction_id": auction_id, "address": address,
                              "bidder": user["name"], "short": short, "amount": body.amount,
                              "created_at": now_iso()})
    await db.auctions.update_one({"id": auction_id}, {
        "$set": {"current_bid": body.amount, "top_bidder": short},
        "$inc": {"bids_count": 1},
    })
    a = await db.auctions.find_one({"id": auction_id})
    return {"ok": True, "current_bid": a["current_bid"], "top_bidder": a["top_bidder"]}


# ----------------------- Classifieds -----------------------
@api.get("/classifieds")
async def get_classifieds():
    out = []
    async for c in db.classifieds.find().sort("created_at", -1):
        out.append(clean(c))
    return out


@api.post("/classifieds")
async def create_classified(body: ClassifiedReq, address: str = Depends(get_current_address)):
    user = await get_user(address)
    doc = {"id": new_id(), **body.dict(), "trust_score": 80, "escrow": True,
           "verified": user.get("verified", False), "poster": user["name"],
           "poster_address": address, "created_at": now_iso()}
    await db.classifieds.insert_one(dict(doc))
    await notify_followers(address, user["name"], f"{user['name']} posted a classified: \"{body.title}\"", "/classifieds")
    return clean(doc)


# ----------------------- Adult Store -----------------------
@api.get("/store")
async def get_store(category: str = "", q: str = "", manufacturer: str = "", sort: str = "", skip: int = 0, limit: int = 24):
    query = {}
    if category and category != "All":
        query["category"] = category
    if manufacturer and manufacturer != "All":
        query["manufacturer"] = manufacturer
    if q:
        query["$or"] = [{"title": {"$regex": re.escape(q), "$options": "i"}},
                        {"manufacturer": {"$regex": re.escape(q), "$options": "i"}}]
    sort_map = {
        "price_asc": [("price", 1)],
        "price_desc": [("price", -1)],
        "manufacturer": [("manufacturer", 1), ("title", 1)],
        "name": [("title", 1)],
    }
    order = sort_map.get(sort, [("created_at", -1)])
    total = await db.store.count_documents(query)
    out = []
    cursor = db.store.find(query).sort(order).skip(int(skip)).limit(min(int(limit), 60))
    async for s in cursor:
        out.append(clean(s))
    return {"items": out, "total": total, "skip": skip, "limit": limit}


@api.get("/store/manufacturers")
async def store_manufacturers():
    pipeline = [{"$group": {"_id": "$manufacturer", "count": {"$sum": 1}}},
                {"$sort": {"count": -1}}, {"$limit": 60}]
    out = []
    async for m in db.store.aggregate(pipeline):
        if m["_id"]:
            out.append({"name": m["_id"], "count": m["count"]})
    return {"manufacturers": out}


@api.get("/store/categories")
async def store_categories():
    pipeline = [{"$group": {"_id": "$category", "count": {"$sum": 1}}}, {"$sort": {"count": -1}}]
    cats = []
    async for c in db.store.aggregate(pipeline):
        if c["_id"]:
            cats.append({"name": c["_id"], "count": c["count"]})
    total = await db.store.count_documents({})
    return {"categories": cats, "total": total}


@api.post("/store/buy")
async def store_buy(body: BuyReq, address: str = Depends(get_current_address)):
    item = await db.store.find_one({"id": body.item_id})
    if not item:
        raise HTTPException(404, "Product not found")
    await adjust_balance(address, item["currency"], -item["price"])
    await add_tx(address, "store", -item["price"], item["currency"], f"Bought {item['title']}")
    await db.orders.insert_one({"id": new_id(), "address": address, "item_id": body.item_id,
                                "title": item["title"], "price": item["price"],
                                "currency": item["currency"], "created_at": now_iso()})
    return {"ok": True, "message": f"Order placed for {item['title']} (discreet shipping)"}


# ----------------------- Wallet -----------------------
@api.get("/wallet")
async def get_wallet(address: str = Depends(get_current_address)):
    await maybe_auto_withdraw(address)  # process any due scheduled payout on access
    user = await get_user(address)
    txs = []
    async for t in db.transactions.find({"address": address}).sort("created_at", -1).limit(30):
        txs.append(clean(t))
    orders = []
    async for o in db.orders.find({"address": address}).sort("created_at", -1).limit(30):
        orders.append(clean(o))
    withdrawals = []
    async for w in db.withdrawals.find({"address": address}).sort("created_at", -1).limit(30):
        withdrawals.append(clean(w))
    return {"balances": user.get("balances", DEFAULT_BALANCES),
            "earnings": user.get("earnings", {}),
            "auto_withdraw": user.get("auto_withdraw", {"enabled": False, "mode": "threshold", "currency": "ETH", "threshold": 1.0, "last_payout": None}),
            "transactions": txs, "orders": orders, "withdrawals": withdrawals}


@api.post("/wallet/withdraw")
async def withdraw(body: WithdrawReq, address: str = Depends(get_current_address)):
    tx_hash, earnings = await _do_withdraw(address, body.currency, body.amount)
    return {"ok": True, "tx_hash": tx_hash, "earnings": earnings}


@api.put("/wallet/auto-withdraw")
async def set_auto_withdraw(body: AutoWithdrawReq, address: str = Depends(get_current_address)):
    if body.currency not in ("ETH", "USDT", "VELVET"):
        raise HTTPException(400, "Invalid currency")
    if body.mode not in ("threshold", "daily", "weekly"):
        raise HTTPException(400, "Invalid mode")
    import math
    if body.mode == "threshold" and (body.threshold <= 0 or not math.isfinite(body.threshold)):
        raise HTTPException(400, "Threshold must be a positive number")
    existing = (await db.users.find_one({"address": address})).get("auto_withdraw") or {}
    cfg = {"enabled": body.enabled, "mode": body.mode, "currency": body.currency,
           "threshold": body.threshold,
           "last_payout": now_iso() if body.mode in ("daily", "weekly") and body.enabled else existing.get("last_payout")}
    await db.users.update_one({"address": address}, {"$set": {"auto_withdraw": cfg}})
    if body.enabled and body.mode == "threshold":
        await maybe_auto_withdraw(address)
    user = await get_user(address)
    return {"auto_withdraw": user.get("auto_withdraw"), "earnings": user.get("earnings")}


@api.post("/wallet/faucet")
async def faucet(address: str = Depends(get_current_address)):
    bal = await adjust_balance(address, "VELVET", 1000)
    await adjust_balance(address, "ETH", 1.0)
    await add_tx(address, "faucet", 1000, "VELVET", "Testnet faucet claim")
    return {"balances": (await get_user(address)).get("balances")}


# ----------------------- AI -----------------------
def _llm(session_id: str, system: str):
    return LlmChat(api_key=EMERGENT_LLM_KEY, session_id=session_id,
                   system_message=system).with_model("openai", "gpt-5.4")


@api.post("/ai/matchmaker")
async def ai_matchmaker(body: AIMatchReq, address: str = Depends(get_current_address)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(503, "AI not configured")
    profiles = []
    async for p in db.profiles.find():
        profiles.append(f"{p['name']} ({p['age']}, {p['city']}): {p['bio']} tags={p.get('tags')}")
    system = ("You are VelvetVault's AI matchmaker. Given a user's preferences and a list of "
              "candidate profiles, pick the 3 best matches. For each, give a compatibility score "
              "(0-100) and a one-line reason. Be warm and concise. Format as a numbered list.")
    text = f"User preferences: {body.preferences}\n\nCandidates:\n" + "\n".join(profiles)
    try:
        reply = await _llm(f"match-{address}", system).send_message(UserMessage(text=text))
        return {"result": reply}
    except Exception as e:
        raise HTTPException(500, f"AI error: {e}")


@api.post("/ai/bio")
async def ai_bio(body: AIBioReq, address: str = Depends(get_current_address)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(503, "AI not configured")
    system = ("You write flirty, classy dating profile bios for a Web3 luxury dating app. "
              "Return exactly 3 distinct options, each under 200 characters, numbered 1-3. No preamble.")
    try:
        reply = await _llm(f"bio-{address}", system).send_message(
            UserMessage(text=f"Write bios based on: {body.keywords}"))
        return {"result": reply}
    except Exception as e:
        raise HTTPException(500, f"AI error: {e}")


@api.post("/ai/chat")
async def ai_chat(body: AIChatReq, address: str = Depends(get_current_address)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(503, "AI not configured")
    system = ("You are Velvet, the friendly AI concierge for VelvetVault, a Web3 dating, social "
              "and crypto marketplace app. Help users with dating tips, how to bid, buy NFTs, "
              "manage their wallet, and stay safe. Keep answers concise and helpful.")
    await db.ai_messages.insert_one({"id": new_id(), "address": address, "session": body.session_id,
                                     "role": "user", "text": body.message, "created_at": now_iso()})
    try:
        reply = await _llm(f"chat-{body.session_id}", system).send_message(UserMessage(text=body.message))
    except Exception as e:
        raise HTTPException(500, f"AI error: {e}")
    await db.ai_messages.insert_one({"id": new_id(), "address": address, "session": body.session_id,
                                     "role": "assistant", "text": reply, "created_at": now_iso()})
    return {"reply": reply}


def _sse(chunk: str) -> str:
    return f"data: {json.dumps({'delta': chunk})}\n\n"


@api.post("/ai/chat/stream")
async def ai_chat_stream(body: AIChatReq, address: str = Depends(get_current_address)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(503, "AI not configured")
    system = ("You are Velvet, the friendly AI concierge for VelvetVault, a Web3 dating, social "
              "and crypto marketplace app. Help users with dating tips, how to bid, buy NFTs, "
              "manage their wallet, and stay safe. Keep answers concise and helpful.")
    await db.ai_messages.insert_one({"id": new_id(), "address": address, "session": body.session_id,
                                     "role": "user", "text": body.message, "created_at": now_iso()})

    async def gen():
        full = ""
        chat = _llm(f"chat-{body.session_id}", system)
        try:
            async for ev in chat.stream_message(UserMessage(text=body.message)):
                if isinstance(ev, TextDelta):
                    full += ev.content
                    yield _sse(ev.content)
                elif isinstance(ev, StreamDone):
                    break
        except Exception as e:
            yield _sse(f"\n[error: {e}]")
        await db.ai_messages.insert_one({"id": new_id(), "address": address, "session": body.session_id,
                                         "role": "assistant", "text": full, "created_at": now_iso()})
        yield "data: [DONE]\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no",
                                      "Connection": "keep-alive"})


@api.post("/messages/{match_id}/stream")
async def send_message_stream(match_id: str, body: CommentReq, address: str = Depends(get_current_address)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(503, "AI not configured")
    match = await db.matches.find_one({"id": match_id})
    await db.dm.insert_one({"id": new_id(), "match_id": match_id, "sender": "me",
                            "text": body.text, "created_at": now_iso()})
    name = match["name"] if match else "your match"
    system = (f"You are {name}, a flirty, witty match on a Web3 dating app called VelvetVault. "
              "Keep replies short (1-2 sentences), playful and warm.")

    async def gen():
        full = ""
        chat = _llm(f"dm-{match_id}", system)
        try:
            async for ev in chat.stream_message(UserMessage(text=body.text)):
                if isinstance(ev, TextDelta):
                    full += ev.content
                    yield _sse(ev.content)
                elif isinstance(ev, StreamDone):
                    break
        except Exception:
            full = "Hey! You've got great taste \U0001F60F"
            yield _sse(full)
        await db.dm.insert_one({"id": new_id(), "match_id": match_id, "sender": "them",
                                "text": full.strip(), "created_at": now_iso()})
        yield "data: [DONE]\n\n"

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no",
                                      "Connection": "keep-alive"})


@api.get("/escrow/config")
async def escrow_config():
    import pathlib
    f = pathlib.Path(__file__).parent / "escrow_deployment.json"
    if f.exists():
        d = json.loads(f.read_text())
        return {"deployed": True, "address": d["address"], "abi": d["abi"],
                "chainId": d.get("chainId", 11155111)}
    return {"deployed": False, "chainId": 11155111}


@api.post("/escrow/deals")
async def create_escrow_deal(body: EscrowDealReq, address: str = Depends(get_current_address)):
    doc = {"id": new_id(), "ref": body.ref, "title": body.title, "buyer": address,
           "seller": body.seller.lower(), "amount": body.amount, "currency": "ETH",
           "onchain_id": body.onchain_id, "tx_hash": body.tx_hash, "state": "Awaiting",
           "buyer_confirmed": False, "seller_confirmed": False, "created_at": now_iso()}
    await db.escrow_deals.insert_one(dict(doc))
    return clean(doc)


@api.get("/escrow/deals")
async def list_escrow_deals(address: str = Depends(get_current_address)):
    out = []
    async for d in db.escrow_deals.find({"$or": [{"buyer": address}, {"seller": address}]}).sort("created_at", -1):
        out.append(clean(d))
    return out


@api.patch("/escrow/deals/{deal_id}")
async def update_escrow_deal(deal_id: str, body: EscrowStateReq, address: str = Depends(get_current_address)):
    if body.state not in ("Awaiting", "Released", "Refunded"):
        raise HTTPException(400, "Invalid state")
    deal = await db.escrow_deals.find_one({"id": deal_id})
    if not deal:
        raise HTTPException(404, "Deal not found")
    if address not in (deal["buyer"], deal["seller"]):
        raise HTTPException(403, "Not a party to this deal")

    updates = {}
    if body.state == "Refunded":
        updates["state"] = "Refunded"
    else:
        # Record this party's confirmation, then derive the real state.
        buyer_ok = deal.get("buyer_confirmed", False) or address == deal["buyer"]
        seller_ok = deal.get("seller_confirmed", False) or address == deal["seller"]
        updates["buyer_confirmed"] = buyer_ok
        updates["seller_confirmed"] = seller_ok
        updates["state"] = "Released" if (buyer_ok and seller_ok) else "Awaiting"
    if body.tx_hash:
        updates["last_tx"] = body.tx_hash
    await db.escrow_deals.update_one({"id": deal_id}, {"$set": updates})
    return clean(await db.escrow_deals.find_one({"id": deal_id}))


@api.get("/creators/{handle}")
async def get_creator(handle: str, viewer: Optional[str] = Depends(get_optional_address)):
    h = handle.strip()
    hl = h.lower()
    # Resolve creator profile: by wallet address, else by display name from seeded profiles.
    prof = await db.users.find_one({"address": hl})
    if prof:
        prof = clean(prof)
        prof.pop("balances", None); prof.pop("earnings", None); prof.pop("auto_withdraw", None)
    else:
        p = await db.profiles.find_one({"name": h})
        prof = clean(p) if p else {"name": h, "bio": "", "photo": seed.IMG["p2"],
                                   "tags": [], "verified": False}
    name = prof.get("name", h)
    target = prof.get("address") or f"name:{name}"

    posts = []
    async for x in db.posts.find({"$or": [{"author": name}, {"author_address": hl}]}).sort("created_at", -1):
        posts.append(clean(x))
    listings = []
    async for x in db.marketplace.find({"$or": [{"seller": name}, {"seller_address": hl}]}).sort("created_at", -1):
        listings.append(clean(x))
    auctions = []
    async for x in db.auctions.find({"$or": [{"host": name}, {"host_address": hl}]}).sort("hours_left", 1):
        auctions.append(clean(x))
    classifieds = []
    async for x in db.classifieds.find({"$or": [{"poster": name}, {"poster_address": hl}]}).sort("created_at", -1):
        classifieds.append(clean(x))

    followers = await db.follows.count_documents({"target": target})
    is_following = bool(viewer and await db.follows.find_one({"target": target, "follower": viewer}))

    return {"creator": prof, "handle": h, "target": target, "posts": posts, "listings": listings,
            "auctions": auctions, "classifieds": classifieds,
            "is_following": is_following, "followers": followers,
            "stats": {"posts": len(posts), "listings": len(listings), "auctions": len(auctions), "followers": followers}}


@api.post("/creators/{handle}/follow")
async def toggle_follow(handle: str, address: str = Depends(get_current_address)):
    h = handle.strip()
    hl = h.lower()
    prof = await db.users.find_one({"address": hl})
    name = prof["name"] if prof else h
    target = (prof["address"] if prof else f"name:{name}")
    existing = await db.follows.find_one({"target": target, "follower": address})
    if existing:
        await db.follows.delete_one({"target": target, "follower": address})
        following = False
    else:
        await db.follows.insert_one({"id": new_id(), "target": target, "follower": address,
                                     "handle": name, "created_at": now_iso()})
        following = True
        await notify(address, "follow", f"You're now following {name}. You'll be notified of new posts, listings & auctions.",
                     f"/creator/{name}", name)
    followers = await db.follows.count_documents({"target": target})
    return {"following": following, "followers": followers}


@api.get("/notifications")
async def get_notifications(address: str = Depends(get_current_address)):
    out = []
    async for n in db.notifications.find({"to": address}).sort("created_at", -1).limit(50):
        out.append(clean(n))
    unread = await db.notifications.count_documents({"to": address, "read": False})
    return {"notifications": out, "unread": unread}


@api.post("/notifications/read")
async def mark_notifications_read(address: str = Depends(get_current_address)):
    await db.notifications.update_many({"to": address, "read": False}, {"$set": {"read": True}})
    return {"ok": True}


@api.get("/follows")
async def my_follows(address: str = Depends(get_current_address)):
    out = []
    async for f in db.follows.find({"follower": address}).sort("created_at", -1):
        out.append(clean(f))
    return out


@api.get("/")
async def root():
    return {"status": "VelvetVault API live"}


# ----------------------- Seeding -----------------------
@app.on_event("startup")
async def seed_db():
    if await db.profiles.count_documents({}) == 0:
        await db.profiles.insert_many(seed.with_meta(seed.PROFILES, "profile"))
    if await db.posts.count_documents({}) == 0:
        posts = seed.with_meta(seed.POSTS, "post")
        for p in posts:
            p["comments"] = []
        await db.posts.insert_many(posts)
    if await db.marketplace.count_documents({}) == 0:
        await db.marketplace.insert_many(seed.with_meta(seed.MARKET, "market"))
    if await db.auctions.count_documents({}) == 0:
        await db.auctions.insert_many(seed.with_meta(seed.AUCTIONS, "auction"))
    if await db.classifieds.count_documents({}) == 0:
        await db.classifieds.insert_many(seed.with_meta(seed.CLASSIFIEDS, "classified"))
    if await db.store.count_documents({}) == 0:
        await db.store.insert_many(seed.with_meta(seed.STORE, "store"))


app.include_router(api)
