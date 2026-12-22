import { NextResponse } from "next/server";
import { db } from "@/lib/database";

export const runtime = "nodejs";

type OutfitRow = {
  id: string;
  name: string;
  items_json: string;
  profile_id: string;
  saves: number;
  created_at: string;
};

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const row = db.prepare("SELECT * FROM outfits WHERE id = ?").get(id) as OutfitRow | undefined;
  if (!row) return NextResponse.json({ error: "That outfit could not be found." }, { status: 404 });
  return NextResponse.json({
    id: row.id,
    name: row.name,
    items: JSON.parse(row.items_json) as string[],
    profileId: row.profile_id,
    saves: row.saves,
    createdAt: row.created_at,
  });
}
