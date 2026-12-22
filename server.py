import json
import os
import threading
import uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse


ROOT = Path(__file__).resolve().parent
DATA_FILE = Path(os.environ.get("OUTFIT_DATA_FILE", ROOT / "data.json"))
DATA_LOCK = threading.Lock()
PORT = int(os.environ.get("PORT", "8000"))

PRODUCTS = [
    {"id": "top-01", "name": "Linen Blend Oversized Shirt", "brand": "Roadster", "category": "Top", "occasion": "Casual", "price": 1299, "sizes": ["S", "M", "L", "XL"], "color": "Sage", "image": "photo-1596755094514-f87e34085b2c"},
    {"id": "top-02", "name": "Textured Cotton Kurta", "brand": "Anouk", "category": "Top", "occasion": "Ethnic", "price": 1799, "sizes": ["S", "M", "L"], "color": "Ivory", "image": "photo-1598033129183-c4f50c736f10"},
    {"id": "top-03", "name": "Satin Cowl Neck Top", "brand": "H&M", "category": "Top", "occasion": "Party", "price": 1599, "sizes": ["S", "M", "L", "XL"], "color": "Burgundy", "image": "photo-1551163943-3f6a855d1153"},
    {"id": "top-04", "name": "Tailored Poplin Shirt", "brand": "Marks & Spencer", "category": "Top", "occasion": "Office", "price": 2299, "sizes": ["M", "L", "XL"], "color": "Blue", "image": "photo-1598033129183-c4f50c736f10"},
    {"id": "bottom-01", "name": "Straight Fit High-Rise Jeans", "brand": "Levi's", "category": "Bottom", "occasion": "Casual", "price": 2499, "sizes": ["S", "M", "L", "XL"], "color": "Indigo", "image": "photo-1541099649105-f69ad21f3246"},
    {"id": "bottom-02", "name": "Printed Wide-Leg Trousers", "brand": "Tokyo Talkies", "category": "Bottom", "occasion": "Party", "price": 1399, "sizes": ["S", "M", "L"], "color": "Black", "image": "photo-1473966968600-fa801b869a1a"},
    {"id": "bottom-03", "name": "Classic Tapered Chinos", "brand": "Arrow", "category": "Bottom", "occasion": "Office", "price": 1899, "sizes": ["M", "L", "XL"], "color": "Stone", "image": "photo-1473966968600-fa801b869a1a"},
    {"id": "bottom-04", "name": "Embroidered A-Line Skirt", "brand": "Biba", "category": "Bottom", "occasion": "Ethnic", "price": 2199, "sizes": ["S", "M", "L", "XL"], "color": "Rose", "image": "photo-1583496661160-fb5886a0aaaa"},
    {"id": "footwear-01", "name": "Retro Court Sneakers", "brand": "Puma", "category": "Footwear", "occasion": "Casual", "price": 2999, "sizes": ["S", "M", "L", "XL"], "color": "White", "image": "photo-1542291026-7eec264c27ff"},
    {"id": "footwear-02", "name": "Block Heel Mules", "brand": "Truffle Collection", "category": "Footwear", "occasion": "Party", "price": 1999, "sizes": ["S", "M", "L"], "color": "Black", "image": "photo-1543163521-1bf539c55dd2"},
    {"id": "footwear-03", "name": "Leather Loafers", "brand": "Hidesign", "category": "Footwear", "occasion": "Office", "price": 3499, "sizes": ["M", "L", "XL"], "color": "Tan", "image": "photo-1533867617858-e7b97e060509"},
    {"id": "footwear-04", "name": "Embellished Juttis", "brand": "Mochi", "category": "Footwear", "occasion": "Ethnic", "price": 1499, "sizes": ["S", "M", "L", "XL"], "color": "Gold", "image": "photo-1519741497674-611481863552"},
    {"id": "accessory-01", "name": "Minimal Gold-Tone Hoops", "brand": "Accessorize", "category": "Accessory", "occasion": "Party", "price": 799, "sizes": ["S", "M", "L", "XL"], "color": "Gold", "image": "photo-1535632066927-ab7c9ab60908"},
    {"id": "accessory-02", "name": "Structured Everyday Tote", "brand": "Lavie", "category": "Accessory", "occasion": "Office", "price": 1599, "sizes": ["S", "M", "L", "XL"], "color": "Brown", "image": "photo-1548036328-c9fa89d128fa"},
]


def load_data():
    if not DATA_FILE.exists():
        return {"outfits": [], "orders": [], "feedback": []}
    try:
        with DATA_FILE.open("r", encoding="utf-8") as data_file:
            data = json.load(data_file)
        return {
            "outfits": data.get("outfits", []),
            "orders": data.get("orders", []),
            "feedback": data.get("feedback", []),
        }
    except (OSError, json.JSONDecodeError) as error:
        raise RuntimeError(f"Could not read store data at {DATA_FILE}: {error}") from error


def save_data(data):
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    temporary_file = DATA_FILE.with_suffix(DATA_FILE.suffix + ".tmp")
    with temporary_file.open("w", encoding="utf-8") as data_file:
        json.dump(data, data_file, indent=2)
    temporary_file.replace(DATA_FILE)


def timestamp():
    return datetime.now(timezone.utc).isoformat()


class StoreHandler(BaseHTTPRequestHandler):
    def send_json(self, status, value):
        payload = json.dumps(value).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(payload)

    def read_json(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length > 1_000_000:
                raise ValueError("Request body is too large.")
            body = json.loads(self.rfile.read(length) or b"{}")
            if not isinstance(body, dict):
                raise ValueError("The JSON body must be an object.")
            return body
        except (ValueError, json.JSONDecodeError) as error:
            raise ValueError("Please send valid JSON.") from error

    def do_OPTIONS(self):
        self.send_json(204, {})

    def do_GET(self):
        path = unquote(urlparse(self.path).path)
        if path == "/api/products":
            return self.send_json(200, PRODUCTS)
        if path == "/api/outfits":
            profile_id = parse_qs(urlparse(self.path).query).get("profileId", [None])[0]
            with DATA_LOCK:
                outfits = load_data()["outfits"]
            if profile_id:
                outfits = [outfit for outfit in outfits if outfit.get("profileId") == profile_id]
            return self.send_json(200, outfits)
        if path == "/api/insights":
            with DATA_LOCK:
                data = load_data()
            popular = {}
            product_by_id = {product["id"]: product for product in PRODUCTS}
            for outfit in data["outfits"]:
                popular[outfit["id"]] = {
                    "id": outfit["id"],
                    "name": outfit["name"],
                    "saves": outfit.get("saves", 1),
                    "items": [product_by_id[item_id]["name"] for item_id in outfit["items"] if item_id in product_by_id],
                }
            issues = {}
            for entry in data["feedback"]:
                reason = entry["reason"]
                issues[reason] = issues.get(reason, 0) + 1
            return self.send_json(200, {
                "popularOutfits": sorted(popular.values(), key=lambda item: item["saves"], reverse=True)[:5],
                "sizingIssues": sorted(
                    [{"reason": reason, "count": count} for reason, count in issues.items()],
                    key=lambda item: item["count"],
                    reverse=True,
                ),
                "orders": len(data["orders"]),
                "feedbackCount": len(data["feedback"]),
            })
        if path.startswith("/api/outfits/"):
            outfit_id = path.rsplit("/", 1)[-1]
            with DATA_LOCK:
                outfit = next((item for item in load_data()["outfits"] if item["id"] == outfit_id), None)
            if outfit:
                return self.send_json(200, outfit)
            return self.send_json(404, {"error": "That outfit could not be found."})
        if path == "/" or not path.startswith("/api/"):
            file_path = ROOT / ("index.html" if path == "/" else path.lstrip("/"))
            try:
                resolved = file_path.resolve()
                if ROOT not in resolved.parents and resolved != ROOT:
                    raise FileNotFoundError
                content_type = {
                    ".html": "text/html; charset=utf-8",
                    ".css": "text/css; charset=utf-8",
                    ".js": "text/javascript; charset=utf-8",
                    ".svg": "image/svg+xml",
                }.get(resolved.suffix, "application/octet-stream")
                body = resolved.read_bytes()
                self.send_response(200)
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            except (OSError, FileNotFoundError):
                return self.send_json(404, {"error": "File not found."})
        return self.send_json(404, {"error": "Endpoint not found."})

    def do_POST(self):
        path = urlparse(self.path).path
        try:
            body = self.read_json()
            if path == "/api/outfits":
                item_ids = body.get("items", [])
                profile_id = body.get("profileId")
                if not isinstance(profile_id, str) or not profile_id or len(profile_id) > 64:
                    return self.send_json(400, {"error": "A valid local profile is required to save an outfit."})
                valid_ids = {product["id"] for product in PRODUCTS}
                if not isinstance(item_ids, list) or len(item_ids) != 3 or any(item not in valid_ids for item in item_ids):
                    return self.send_json(400, {"error": "Choose three valid products to save an outfit."})
                if len(set(item_ids)) != 3:
                    return self.send_json(400, {"error": "An outfit needs three different products."})
                categories = {next(product["category"] for product in PRODUCTS if product["id"] == item_id) for item_id in item_ids}
                if categories != {"Top", "Bottom", "Footwear"}:
                    return self.send_json(400, {"error": "Choose a top, a bottom, and footwear for your look."})
                outfit = {
                    "id": uuid.uuid4().hex[:10],
                    "name": str(body.get("name", "My look"))[:60],
                    "items": item_ids,
                    "profileId": profile_id,
                    "saves": 1,
                    "createdAt": timestamp(),
                }
                with DATA_LOCK:
                    data = load_data()
                    existing = next(
                        (
                            saved for saved in data["outfits"]
                            if saved.get("profileId") == profile_id and sorted(saved["items"]) == sorted(item_ids)
                        ),
                        None,
                    )
                    if existing:
                        existing["saves"] = existing.get("saves", 1) + 1
                        save_data(data)
                        return self.send_json(200, existing)
                    data["outfits"].append(outfit)
                    save_data(data)
                return self.send_json(201, outfit)
            if path == "/api/orders":
                items = body.get("items", [])
                if not isinstance(items, list) or not items:
                    return self.send_json(400, {"error": "Your cart is empty."})
                allowed_ids = {product["id"] for product in PRODUCTS}
                if any(not isinstance(item, dict) or item.get("productId") not in allowed_ids for item in items):
                    return self.send_json(400, {"error": "Your cart contains an unavailable product."})
                if any(
                    item.get("size") not in next(product["sizes"] for product in PRODUCTS if product["id"] == item["productId"])
                    or item.get("fit", "Regular") not in ["Slim", "Regular", "Relaxed"]
                    for item in items
                ):
                    return self.send_json(400, {"error": "Choose a valid available size and fit for each product."})
                customer = body.get("customer", {})
                if not isinstance(customer, dict):
                    return self.send_json(400, {"error": "Enter your name and a valid email address."})
                order = {
                    "id": uuid.uuid4().hex[:10],
                    "items": items,
                    "customer": {
                        "name": str(customer.get("name", ""))[:100],
                        "email": str(customer.get("email", ""))[:200],
                    },
                    "total": sum(
                        next(product["price"] for product in PRODUCTS if product["id"] == item["productId"])
                        for item in items
                    ),
                    "createdAt": timestamp(),
                }
                if not order["customer"]["name"] or "@" not in order["customer"]["email"]:
                    return self.send_json(400, {"error": "Enter your name and a valid email address."})
                with DATA_LOCK:
                    data = load_data()
                    data["orders"].append(order)
                    save_data(data)
                return self.send_json(201, order)
            if path == "/api/feedback":
                reason = body.get("reason")
                if reason not in ["Too small", "Too large", "Uncomfortable", "Style mismatch", "Other"]:
                    return self.send_json(400, {"error": "Choose a valid fit or return reason."})
                with DATA_LOCK:
                    data = load_data()
                    order = next((item for item in data["orders"] if item["id"] == body.get("orderId")), None)
                    if not order or not any(item["productId"] == body.get("productId") for item in order["items"]):
                        return self.send_json(400, {"error": "Fit feedback must be linked to one of your ordered products."})
                entry = {
                    "id": uuid.uuid4().hex[:10],
                    "orderId": str(body.get("orderId", ""))[:20],
                    "productId": str(body.get("productId", ""))[:40],
                    "size": str(body.get("size", ""))[:5],
                    "reason": reason,
                    "createdAt": timestamp(),
                }
                with DATA_LOCK:
                    data = load_data()
                    data["feedback"].append(entry)
                    save_data(data)
                return self.send_json(201, entry)
            return self.send_json(404, {"error": "Endpoint not found."})
        except ValueError as error:
            return self.send_json(400, {"error": str(error)})
        except RuntimeError as error:
            return self.send_json(500, {"error": str(error)})

    def log_message(self, format_string, *args):
        print("%s - %s" % (self.address_string(), format_string % args))


if __name__ == "__main__":
    try:
        server = ThreadingHTTPServer(("127.0.0.1", PORT), StoreHandler)
        print(f"Outfit Studio is running at http://127.0.0.1:{PORT}")
        server.serve_forever()
    except OSError as error:
        raise SystemExit(f"Could not start the storefront: {error}") from error
