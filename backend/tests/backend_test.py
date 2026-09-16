"""VelvetVault backend API tests. Uses public backend URL and demo auth."""
import os
import pytest
import requests

BASE = os.environ.get("REACT_APP_BACKEND_URL")
if not BASE:
    # try loading from frontend .env
    from pathlib import Path
    for line in Path("/app/frontend/.env").read_text().splitlines():
        if line.startswith("REACT_APP_BACKEND_URL="):
            BASE = line.split("=", 1)[1].strip()
BASE = BASE.rstrip("/")
API = f"{BASE}/api"


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def auth(session):
    r = session.post(f"{API}/auth/demo", timeout=30)
    assert r.status_code == 200, r.text
    data = r.json()
    token = data["token"]
    user = data["user"]
    session.headers.update({"Authorization": f"Bearer {token}"})
    return {"token": token, "user": user, "address": user["address"]}


# --- Health ---
def test_root(session):
    r = session.get(f"{API}/", timeout=10)
    assert r.status_code == 200
    assert "VelvetVault" in r.json().get("status", "")


# --- Auth ---
def test_demo_auth(auth):
    assert auth["token"]
    assert auth["user"]["balances"]["ETH"] == 5.0
    assert auth["user"]["balances"]["VELVET"] == 5000.0


def test_auth_me(session, auth):
    r = session.get(f"{API}/auth/me", timeout=10)
    assert r.status_code == 200
    assert r.json()["address"] == auth["address"]


def test_nonce(session):
    r = session.post(f"{API}/auth/nonce", json={"address": "0x0000000000000000000000000000000000000001"})
    assert r.status_code == 200
    assert "nonce" in r.json() and "message" in r.json()


# --- Dating ---
def test_dating_profiles(session, auth):
    r = session.get(f"{API}/dating/profiles", timeout=10)
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list) and len(data) > 0
    pytest.profile_id = data[0]["id"]


def test_dating_swipe_like(session, auth):
    r = session.post(f"{API}/dating/swipe", json={"profile_id": pytest.profile_id, "direction": "like"})
    assert r.status_code == 200
    assert "matched" in r.json()


def test_dating_matches(session, auth):
    r = session.get(f"{API}/dating/matches")
    assert r.status_code == 200
    assert isinstance(r.json(), list)


# --- Feed ---
def test_feed_list(session, auth):
    r = session.get(f"{API}/feed")
    assert r.status_code == 200
    posts = r.json()
    assert isinstance(posts, list) and len(posts) > 0
    pytest.post_id = posts[0]["id"]


def test_feed_create(session, auth):
    r = session.post(f"{API}/feed", json={"text": "TEST_hello world"})
    assert r.status_code == 200
    d = r.json()
    assert d["text"] == "TEST_hello world"
    pytest.my_post_id = d["id"]


def test_feed_like(session, auth):
    r = session.post(f"{API}/feed/{pytest.post_id}/like", json={})
    assert r.status_code == 200
    assert r.json()["likes"] >= 1


def test_feed_comment(session, auth):
    r = session.post(f"{API}/feed/{pytest.post_id}/comment", json={"text": "TEST_nice"})
    assert r.status_code == 200
    assert r.json()["text"] == "TEST_nice"


def test_feed_collect(session, auth):
    before = session.get(f"{API}/wallet").json()["balances"]["VELVET"]
    r = session.post(f"{API}/feed/{pytest.post_id}/collect", json={})
    assert r.status_code == 200
    after = session.get(f"{API}/wallet").json()["balances"]["VELVET"]
    assert round(before - after, 2) == 10.0


def test_feed_tip(session, auth):
    before = session.get(f"{API}/wallet").json()["balances"]["ETH"]
    r = session.post(f"{API}/feed/{pytest.post_id}/tip", json={"amount": 0.01, "currency": "ETH"})
    assert r.status_code == 200
    after = session.get(f"{API}/wallet").json()["balances"]["ETH"]
    assert round(before - after, 4) == 0.01


# --- Auctions ---
def test_auctions_list(session):
    r = session.get(f"{API}/auctions")
    assert r.status_code == 200
    a = r.json()
    assert len(a) > 0
    pytest.auction = a[0]


def test_auction_bid_too_low(session, auth):
    a = pytest.auction
    r = session.post(f"{API}/auctions/{a['id']}/bid", json={"amount": a["current_bid"]})
    assert r.status_code == 400


def test_auction_bid_valid(session, auth):
    a = pytest.auction
    new_bid = a["current_bid"] + 0.1
    r = session.post(f"{API}/auctions/{a['id']}/bid", json={"amount": new_bid})
    assert r.status_code == 200
    assert abs(r.json()["current_bid"] - new_bid) < 1e-6


# --- Marketplace ---
def test_marketplace_list(session):
    r = session.get(f"{API}/marketplace")
    assert r.status_code == 200
    items = r.json()
    assert len(items) > 0
    # find cheap ETH item
    eth_items = [i for i in items if i["currency"] == "ETH" and i["price"] < 1.0]
    assert eth_items, "no cheap ETH item"
    pytest.market_item = eth_items[0]


def test_marketplace_create(session, auth):
    r = session.post(f"{API}/marketplace", json={
        "title": "TEST_item", "category": "art", "price": 0.05, "currency": "ETH", "desc": "t"
    })
    assert r.status_code == 200
    assert r.json()["title"] == "TEST_item"


def test_marketplace_buy(session, auth):
    item = pytest.market_item
    before = session.get(f"{API}/wallet").json()["balances"][item["currency"]]
    r = session.post(f"{API}/marketplace/buy", json={"item_id": item["id"]})
    assert r.status_code == 200
    after = session.get(f"{API}/wallet").json()["balances"][item["currency"]]
    assert round(before - after, 4) == round(item["price"], 4)


def test_marketplace_buy_insufficient(session, auth):
    # find very expensive item
    items = session.get(f"{API}/marketplace").json()
    expensive = max(items, key=lambda x: x["price"] if x["currency"] == "ETH" else 0)
    # buy repeatedly until fail OR pick one > 100 eth
    huge = [i for i in items if i["currency"] == "ETH" and i["price"] > 100]
    if huge:
        r = session.post(f"{API}/marketplace/buy", json={"item_id": huge[0]["id"]})
        assert r.status_code == 400
    else:
        pytest.skip("no expensive item to test insufficient balance")


# --- Classifieds ---
def test_classifieds_list(session):
    r = session.get(f"{API}/classifieds")
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_classifieds_create(session, auth):
    r = session.post(f"{API}/classifieds", json={
        "title": "TEST_c", "category": "jobs", "location": "NYC", "price": 1.0, "currency": "ETH", "desc": "t"
    })
    assert r.status_code == 200


# --- Store ---
def test_store_list(session):
    r = session.get(f"{API}/store")
    assert r.status_code == 200
    items = r.json()
    assert len(items) > 0
    pytest.store_item = items[0]


def test_store_buy(session, auth):
    item = pytest.store_item
    r = session.post(f"{API}/store/buy", json={"item_id": item["id"]})
    assert r.status_code == 200
    assert "discreet" in r.json()["message"].lower()


# --- Wallet ---
def test_wallet(session, auth):
    r = session.get(f"{API}/wallet")
    assert r.status_code == 200
    d = r.json()
    assert "balances" in d and "transactions" in d and "orders" in d


def test_faucet(session, auth):
    before = session.get(f"{API}/wallet").json()["balances"]["ETH"]
    r = session.post(f"{API}/wallet/faucet", json={})
    assert r.status_code == 200
    after = r.json()["balances"]["ETH"]
    assert after - before >= 0.99


# --- Profile ---
def test_profile_update(session, auth):
    r = session.put(f"{API}/profile", json={"name": "TEST_Neo", "city": "Zion", "bio": "TEST_bio"})
    assert r.status_code == 200
    assert r.json()["name"] == "TEST_Neo"


# --- AI ---
def test_ai_bio(session, auth):
    r = session.post(f"{API}/ai/bio", json={"keywords": "crypto, art, coffee"}, timeout=60)
    assert r.status_code == 200, r.text
    assert len(r.json()["result"]) > 10


def test_ai_matchmaker(session, auth):
    r = session.post(f"{API}/ai/matchmaker", json={"preferences": "loves art & travel"}, timeout=60)
    assert r.status_code == 200, r.text
    assert len(r.json()["result"]) > 10


def test_ai_chat(session, auth):
    r = session.post(f"{API}/ai/chat", json={"session_id": "test-s1", "message": "hi"}, timeout=60)
    assert r.status_code == 200, r.text
    assert len(r.json()["reply"]) > 0


# --- Messages ---
def test_messages_flow(session, auth):
    # ensure a match exists: swipe like on all profiles until match
    profiles = session.get(f"{API}/dating/profiles").json()
    for p in profiles[:10]:
        r = session.post(f"{API}/dating/swipe", json={"profile_id": p["id"], "direction": "like"})
        if r.json().get("matched"):
            break
    matches = session.get(f"{API}/dating/matches").json()
    if not matches:
        pytest.skip("no match generated")
    mid = matches[0]["id"]
    r = session.post(f"{API}/messages/{mid}", json={"text": "hey"}, timeout=60)
    assert r.status_code == 200
    r2 = session.get(f"{API}/messages/{mid}")
    assert r2.status_code == 200
    assert len(r2.json()) >= 1
