import csv, re, uuid, random, sys
from datetime import datetime, timezone
from pymongo import MongoClient
import os
from dotenv import load_dotenv

load_dotenv()
client = MongoClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]

TAG = re.compile(r"<[^>]+>")
WS = re.compile(r"\s+")

def clean_html(html):
    if not html:
        return ""
    txt = html.replace("<br>", " ").replace("<br/>", " ").replace("</p>", " ")
    txt = TAG.sub(" ", txt)
    txt = txt.replace("&nbsp;", " ").replace("&amp;", "&").replace("&quot;", '"')
    txt = WS.sub(" ", txt).strip()
    return txt[:500]

def to_price(row):
    try:
        msrp = float(row.get("MSRP") or 0)
    except ValueError:
        msrp = 0
    if msrp <= 0:
        try:
            msrp = round(float(row.get("Wholesale Price") or 0) * 2.5, 2)
        except ValueError:
            msrp = 9.99
    return round(msrp or 9.99, 2)

def main(path):
    rows = []
    with open(path, newline="", encoding="utf-8", errors="replace") as f:
        for row in csv.DictReader(f):
            title = (row.get("Product Title") or "").strip()
            img = (row.get("Image 1") or "").strip()
            if not title or not img:
                continue
            cat = (row.get("Category") or "").strip() or "Novelties"
            images = [row.get(f"Image {i}", "").strip() for i in range(1, 11)]
            images = [x for x in images if x]
            try:
                inv = int(float(row.get("Current Inventory") or 0))
            except ValueError:
                inv = 0
            rows.append({
                "id": str(uuid.uuid4()),
                "title": title,
                "sku": (row.get("SKU") or "").strip(),
                "category": cat,
                "manufacturer": (row.get("Manufacturer") or "").strip(),
                "price": to_price(row),
                "currency": "USDT",
                "image": img,
                "images": images,
                "desc": clean_html(row.get("Body HTML")),
                "inventory": inv,
                "in_stock": inv > 0,
                "rating": round(random.uniform(4.2, 5.0), 1),
                "discreet": True,
                "kind": "store",
                "created_at": datetime.now(timezone.utc).isoformat(),
            })
    db.store.delete_many({})
    if rows:
        db.store.insert_many(rows)
    db.store.create_index("category")
    db.store.create_index("title")
    print("Imported", len(rows), "products")
    print("Categories:", len(db.store.distinct("category")))

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "/tmp/Inventory.csv")
