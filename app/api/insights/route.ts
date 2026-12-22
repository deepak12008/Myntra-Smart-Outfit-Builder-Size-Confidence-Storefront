import { NextResponse } from "next/server";
import { db } from "@/lib/database";

export const runtime = "nodejs";

type OutfitRow = {
  id: string;
  name: string;
  items_json: string;
  saves: number;
};

type ProductNameRow = { id: string; name: string };
type IssueRow = { reason: string; count: number };

export async function GET() {
  const popularRows = db.prepare(`
    SELECT id, name, items_json, saves
    FROM outfits
    ORDER BY saves DESC, created_at DESC
    LIMIT 5
  `).all() as OutfitRow[];
  const productNames = new Map(
    (db.prepare("SELECT id, name FROM products").all() as ProductNameRow[]).map((product) => [product.id, product.name]),
  );
  const sizingIssues = db.prepare(`
    SELECT reason, COUNT(*) AS count
    FROM feedback
    GROUP BY reason
    ORDER BY count DESC
  `).all() as IssueRow[];
  const orders = db.prepare("SELECT COUNT(*) AS count FROM orders").get() as { count: number };
  const feedback = db.prepare("SELECT COUNT(*) AS count FROM feedback").get() as { count: number };

  return NextResponse.json({
    popularOutfits: popularRows.map((outfit) => ({
      id: outfit.id,
      name: outfit.name,
      saves: outfit.saves,
      items: (JSON.parse(outfit.items_json) as string[]).flatMap((id) => {
        const name = productNames.get(id);
        return name ? [name] : [];
      }),
    })),
    sizingIssues,
    orders: orders.count,
    feedbackCount: feedback.count,
  });
}
