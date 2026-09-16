import uuid
from datetime import datetime, timezone, timedelta

IMG = {
    "m1": "https://images.unsplash.com/photo-1580428180098-24b353d7e9d9?crop=entropy&cs=srgb&fm=jpg&q=85&w=800",
    "m2": "https://images.unsplash.com/photo-1595271444083-08084c6857c7?crop=entropy&cs=srgb&fm=jpg&q=85&w=800",
    "p1": "https://images.unsplash.com/flagged/photo-1579451443170-44b3963c3341?crop=entropy&cs=srgb&fm=jpg&q=85&w=800",
    "p2": "https://images.unsplash.com/flagged/photo-1579451442952-f0365f3f0aed?crop=entropy&cs=srgb&fm=jpg&q=85&w=800",
    "gold": "https://images.unsplash.com/photo-1625014618427-fbc980b974f5?crop=entropy&cs=srgb&fm=jpg&q=85&w=800",
    "coins": "https://images.pexels.com/photos/8048194/pexels-photo-8048194.jpeg?auto=compress&cs=tinysrgb&w=940",
    "hex": "https://images.pexels.com/photos/30869730/pexels-photo-30869730.jpeg?auto=compress&cs=tinysrgb&w=940",
}


def now():
    return datetime.now(timezone.utc).isoformat()


def _id():
    return str(uuid.uuid4())


PROFILES = [
    {"name": "Selene", "age": 27, "city": "Neo Lisbon", "photo": IMG["m1"],
     "bio": "Digital artist minting dreams on-chain. Loves late-night gallery walks and rare NFTs.",
     "tags": ["Artist", "DeFi", "Techno"], "verified": True, "hourly": 0.15},
    {"name": "Kai", "age": 31, "city": "Miami", "photo": IMG["p2"],
     "bio": "Crypto trader by day, vinyl collector by night. Ask me about Layer 2s.",
     "tags": ["Trader", "Music", "Travel"], "verified": True, "hourly": 0.22},
    {"name": "Aurora", "age": 24, "city": "Tokyo", "photo": IMG["p1"],
     "bio": "Model & metaverse fashion designer. Champagne, code, and neon.",
     "tags": ["Model", "Metaverse", "Fashion"], "verified": True, "hourly": 0.3},
    {"name": "Dante", "age": 34, "city": "Berlin", "photo": IMG["m2"],
     "bio": "Founder building the future of social. Deep talks over espresso.",
     "tags": ["Founder", "Coffee", "Books"], "verified": False, "hourly": 0.18},
    {"name": "Vera", "age": 29, "city": "Dubai", "photo": IMG["m1"],
     "bio": "Luxury lifestyle curator. Yachts, jets, and blockchain.",
     "tags": ["Lifestyle", "Luxury", "Yoga"], "verified": True, "hourly": 0.4},
    {"name": "Rowan", "age": 26, "city": "London", "photo": IMG["p2"],
     "bio": "Photographer chasing golden hour. Will trade portraits for stories.",
     "tags": ["Photo", "Coffee", "Cinema"], "verified": True, "hourly": 0.12},
]

POSTS = [
    {"author": "Selene", "avatar": IMG["m1"], "verified": True,
     "text": "Just minted my new collection 'Velvet Nights' \u2014 collectors get a private virtual date. \U0001F494",
     "image": IMG["gold"], "likes": 342, "collects": 58, "tips": 1.4},
    {"author": "Kai", "avatar": IMG["p2"], "verified": True,
     "text": "GM. Markets are green and so is my mood. Who's up for a coffee auction later? \u2615",
     "image": IMG["coins"], "likes": 121, "collects": 12, "tips": 0.3},
    {"author": "Aurora", "avatar": IMG["p1"], "verified": True,
     "text": "New metaverse runway drop this Friday. Holders get front row + backstage VC.",
     "image": IMG["hex"], "likes": 890, "collects": 210, "tips": 3.2},
]

MARKET = [
    {"title": "Velvet Nights #012 (1/1)", "category": "NFT Art", "price": 0.85, "currency": "ETH",
     "image": IMG["gold"], "seller": "Selene", "rating": 4.9, "verified": True,
     "desc": "Exclusive 1-of-1 generative artwork with unlockable private content."},
    {"title": "VIP Membership Pass", "category": "Membership", "price": 250, "currency": "VELVET",
     "image": IMG["hex"], "seller": "VelvetVault", "rating": 5.0, "verified": True,
     "desc": "Unlock premium feeds, priority bidding, and reduced fees for 30 days."},
    {"title": "Signed Digital Portrait", "category": "Collectible", "price": 0.2, "currency": "ETH",
     "image": IMG["p1"], "seller": "Rowan", "rating": 4.8, "verified": True,
     "desc": "Custom AI-enhanced portrait, signed on-chain by the creator."},
    {"title": "Neon Dreams Music Pack", "category": "Audio", "price": 45, "currency": "USDT",
     "image": IMG["coins"], "seller": "Kai", "rating": 4.7, "verified": False,
     "desc": "10 exclusive techno tracks with commercial license."},
]

AUCTIONS = [
    {"title": "1 Hour Virtual Date with Selene", "host": "Selene", "avatar": IMG["m1"],
     "desc": "Private video call \u2014 art, wine talk, and a personalized digital sketch.",
     "start_bid": 0.15, "current_bid": 0.42, "currency": "ETH", "top_bidder": "0x9a...3f21",
     "bids_count": 14, "verified": True, "hours_left": 6},
    {"title": "30 Min Trading Strategy Session with Kai", "host": "Kai", "avatar": IMG["p2"],
     "desc": "Live portfolio review + Layer 2 alpha. Not financial advice \U0001F609.",
     "start_bid": 0.1, "current_bid": 0.28, "currency": "ETH", "top_bidder": "0x14...ab90",
     "bids_count": 9, "verified": True, "hours_left": 12},
    {"title": "Metaverse Styling Consult with Aurora", "host": "Aurora", "avatar": IMG["p1"],
     "desc": "Design your avatar's runway look. Includes 1 wearable NFT.",
     "start_bid": 0.2, "current_bid": 0.55, "currency": "ETH", "top_bidder": "0x77...ee01",
     "bids_count": 21, "verified": True, "hours_left": 3},
]

CLASSIFIEDS = [
    {"title": "VIP Companionship \u2014 Gala Evening", "category": "Companionship", "location": "Monaco",
     "price": 1.2, "currency": "ETH", "trust_score": 96, "escrow": True, "verified": True,
     "desc": "Elegant plus-one for a charity gala. Discretion guaranteed."},
    {"title": "Private Yacht Sunset Meetup", "category": "Experience", "location": "Ibiza",
     "price": 0.9, "currency": "ETH", "trust_score": 88, "escrow": True, "verified": True,
     "desc": "Sunset cruise for two. Champagne included. Escrow protected."},
    {"title": "Photography Muse Session", "category": "Creative", "location": "Paris",
     "price": 300, "currency": "USDT", "trust_score": 91, "escrow": True, "verified": False,
     "desc": "Collaborate on an artistic boudoir shoot. Portfolio provided."},
]

STORE = [
    {"title": "Silk & Velvet Intimacy Set", "category": "Apparel", "price": 120, "currency": "USDT",
     "image": IMG["p1"], "rating": 4.8, "discreet": True,
     "desc": "Premium adult apparel, shipped in unmarked discreet packaging."},
    {"title": "Aurora Pleasure Device (Smart)", "category": "Wellness", "price": 180, "currency": "USDT",
     "image": IMG["hex"], "rating": 4.9, "discreet": True,
     "desc": "App-controlled wellness device with private pairing."},
    {"title": "Exclusive Content Vault Access", "category": "Digital", "price": 60, "currency": "VELVET",
     "image": IMG["gold"], "rating": 4.7, "discreet": False,
     "desc": "30-day access to premium adult creator content vault."},
    {"title": "Massage & Aroma Luxury Kit", "category": "Wellness", "price": 75, "currency": "USDT",
     "image": IMG["coins"], "rating": 4.6, "discreet": True,
     "desc": "Curated sensual wellness kit for couples."},
]


def with_meta(items, kind):
    out = []
    for i in items:
        d = dict(i)
        d["id"] = _id()
        d["created_at"] = now()
        d["kind"] = kind
        out.append(d)
    return out
