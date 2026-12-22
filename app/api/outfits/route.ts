import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/database";
import { isRecord, readJsonBody, RequestValidationError } from "@/lib/http";

export const runtime = "nodejs";

type OutfitRow = {
  id: string;
  name: string;
  items_json: string;
  profile_id: string;
  saves: number;
  created_at: string;
};

type Outfit = {
  id: string;
  name: string;
  items: string[];
  profileId: string;
  saves: number;
  createdAt: string;
};

function toOutfit(row: OutfitRow): Outfit {
  return {
    id: row.id,
    name: row.name,
    items: JSON.parse(row.items_json) as string[],
    profileId: row.profile_id,
    saves: row.saves,
    createdAt: row.created_at,
  };
}

export async function GET(request: Request) {
  const profileId = new URL(request.url).searchParams.get("profileId");
  const rows = (profileId
    ? db.prepare("SELECT * FROM outfits WHERE profile_id = ? ORDER BY created_at DESC").all(profileId)
    : db.prepare("SELECT * FROM outfits ORDER BY created_at DESC").all()) as OutfitRow[];
  return NextResponse.json(rows.map(toOutfit));
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    if (error instanceof RequestValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
  if (!isRecord(body)) return NextResponse.json({ error: "Please send a JSON object." }, { status: 400 });

  const profileId = body.profileId;
  const itemIds = body.items;
  if (typeof profileId !== "string" || !profileId || profileId.length > 64) {
    return NextResponse.json({ error: "A valid local profile is required to save an outfit." }, { status: 400 });
  }
  if (!Array.isArray(itemIds) || itemIds.length !== 3 || itemIds.some((item) => typeof item !== "string")) {
    return NextResponse.json({ error: "Choose three valid products to save an outfit." }, { status: 400 });
  }
  const ids = itemIds as string[];
  if (new Set(ids).size !== 3) {
    return NextResponse.json({ error: "An outfit needs three different products." }, { status: 400 });
  }

  const categoryForId = db.prepare("SELECT category FROM products WHERE id = ?");
  const categories = ids.map((id) => (categoryForId.get(id) as { category: string } | undefined)?.category);
  if (categories.some((category) => !category)) {
    return NextResponse.json({ error: "Choose three valid products to save an outfit." }, { status: 400 });
  }
  const categorySet = new Set(categories);
  if (
    !categorySet.has("Top")
    || !categorySet.has("Bottom")
    || categorySet.size !== 3
    || !categorySet.has("Footwear") && !categorySet.has("Accessory")
  ) {
    return NextResponse.json({ error: "Choose a top, a bottom, and footwear or an accessory for your look." }, { status: 400 });
  }

  const createdAt = new Date().toISOString();
  const name = typeof body.name === "string" ? body.name.slice(0, 60) : "My look";
  const saveOutfit = db.transaction(() => {
    const existingRows = db.prepare("SELECT * FROM outfits WHERE profile_id = ?").all(profileId) as OutfitRow[];
    const existing = existingRows.find((row) => {
      const savedItems = JSON.parse(row.items_json) as string[];
      return savedItems.slice().sort().join("|") === ids.slice().sort().join("|");
    });
    if (existing) {
      db.prepare("UPDATE outfits SET saves = saves + 1 WHERE id = ?").run(existing.id);
      return { outfit: toOutfit({ ...existing, saves: existing.saves + 1 }), status: 200 };
    }

    const outfit: Outfit = {
      id: randomUUID().replaceAll("-", "").slice(0, 10),
      name,
      items: ids,
      profileId,
      saves: 1,
      createdAt,
    };
    db.prepare(`
      INSERT INTO outfits (id, name, items_json, profile_id, saves, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(outfit.id, outfit.name, JSON.stringify(outfit.items), outfit.profileId, outfit.saves, outfit.createdAt);
    return { outfit, status: 201 };
  });

  const result = saveOutfit();
  return NextResponse.json(result.outfit, { status: result.status });
}
