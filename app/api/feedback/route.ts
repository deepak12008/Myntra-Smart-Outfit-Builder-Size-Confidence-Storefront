import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/database";
import { isRecord, readJsonBody, RequestValidationError } from "@/lib/http";
import { getProductSizeAdjustment } from "@/lib/size-feedback";

export const runtime = "nodejs";

const validReasons = ["Too small", "Too large", "Uncomfortable", "Style mismatch", "Other"];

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
  if (!isRecord(body) || typeof body.reason !== "string" || !validReasons.includes(body.reason)) {
    return NextResponse.json({ error: "Choose a valid fit or return reason." }, { status: 400 });
  }

  const orderId = typeof body.orderId === "string" ? body.orderId : "";
  const productId = typeof body.productId === "string" ? body.productId : "";
  const order = db.prepare("SELECT items_json FROM orders WHERE id = ?").get(orderId) as { items_json: string } | undefined;
  const orderedItems = order ? JSON.parse(order.items_json) as unknown : [];
  if (!Array.isArray(orderedItems) || !orderedItems.some((item) => isRecord(item) && item.productId === productId)) {
    return NextResponse.json({ error: "Fit feedback must be linked to one of your ordered products." }, { status: 400 });
  }

  const entry = {
    id: randomUUID().replaceAll("-", "").slice(0, 10),
    orderId: orderId.slice(0, 20),
    productId: productId.slice(0, 40),
    size: typeof body.size === "string" ? body.size.slice(0, 5) : "",
    reason: body.reason,
    createdAt: new Date().toISOString(),
  };
  db.prepare(`
    INSERT INTO feedback (id, order_id, product_id, size, reason, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(entry.id, entry.orderId, entry.productId, entry.size, entry.reason, entry.createdAt);
  return NextResponse.json({
    ...entry,
    sizeAdjustment: getProductSizeAdjustment(entry.productId),
  }, { status: 201 });
}
