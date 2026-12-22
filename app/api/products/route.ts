import { NextResponse } from "next/server";
import { db } from "@/lib/database";

export const runtime = "nodejs";

type ProductRow = {
  id: string;
  name: string;
  brand: string;
  category: string;
  occasion: string;
  price: number;
  sizes_json: string;
  color: string;
  image: string;
};

export async function GET() {
  const rows = db.prepare("SELECT * FROM products ORDER BY rowid").all() as ProductRow[];
  return NextResponse.json(rows.map(({ sizes_json, ...product }) => ({
    ...product,
    sizes: JSON.parse(sizes_json) as string[],
  })));
}
