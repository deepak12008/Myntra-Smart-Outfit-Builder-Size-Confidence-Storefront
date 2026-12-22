import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/database";
import { isRecord, readJsonBody, RequestValidationError } from "@/lib/http";

export const runtime = "nodejs";

type ProductRow = {
  id: string;
  name: string;
  price: number;
  sizes_json: string;
};

type CartItem = {
  cartItemId?: string;
  productId: string;
  size: string;
  fit: string;
};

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
  if (!Array.isArray(body.items) || !body.items.length) {
    return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
  }
  if (!body.items.every(isRecord)) {
    return NextResponse.json({ error: "Your cart contains an unavailable product." }, { status: 400 });
  }

  const productRows = db.prepare("SELECT id, name, price, sizes_json FROM products").all() as ProductRow[];
  const productById = new Map(productRows.map((product) => [product.id, {
    ...product,
    sizes: JSON.parse(product.sizes_json) as string[],
  }]));
  const items: CartItem[] = [];
  for (const value of body.items) {
    if (typeof value.productId !== "string") {
      return NextResponse.json({ error: "Your cart contains an unavailable product." }, { status: 400 });
    }
    const productId = value.productId;
    const size = value.size;
    const fit = value.fit ?? "Regular";
    const product = productById.get(productId);
    if (!product) return NextResponse.json({ error: "Your cart contains an unavailable product." }, { status: 400 });
    if (
      typeof size !== "string"
      || !product.sizes.includes(size)
      || typeof fit !== "string"
      || !["Slim", "Regular", "Relaxed"].includes(fit)
    ) {
      return NextResponse.json({ error: "Choose a valid available size and fit for each product." }, { status: 400 });
    }
    items.push({
      ...(typeof value.cartItemId === "string" ? { cartItemId: value.cartItemId } : {}),
      productId,
      size,
      fit,
    });
  }

  if (!isRecord(body.customer)) {
    return NextResponse.json({ error: "Enter your name and a valid email address." }, { status: 400 });
  }
  const name = typeof body.customer.name === "string" ? body.customer.name.slice(0, 100) : "";
  const email = typeof body.customer.email === "string" ? body.customer.email.slice(0, 200) : "";
  if (!name || !email.includes("@")) {
    return NextResponse.json({ error: "Enter your name and a valid email address." }, { status: 400 });
  }

  const order = {
    id: randomUUID().replaceAll("-", "").slice(0, 10),
    items,
    customer: { name, email },
    total: items.reduce((sum, item) => sum + (productById.get(item.productId)?.price ?? 0), 0),
    createdAt: new Date().toISOString(),
  };
  db.prepare(`
    INSERT INTO orders (id, items_json, customer_name, customer_email, total, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(order.id, JSON.stringify(order.items), name, email, order.total, order.createdAt);
  return NextResponse.json(order, { status: 201 });
}
