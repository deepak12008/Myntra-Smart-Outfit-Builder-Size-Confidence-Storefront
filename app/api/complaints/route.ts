import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/database";
import { isRecord, readJsonBody, RequestValidationError } from "@/lib/http";
import { getProductSizeAdjustment } from "@/lib/size-feedback";

export const runtime = "nodejs";

const validSizeIssues = ["Too small", "Too large", "Other"];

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

  if (
    !isRecord(body)
    || typeof body.productId !== "string"
    || typeof body.sizeIssue !== "string"
    || !validSizeIssues.includes(body.sizeIssue)
    || typeof body.comment !== "string"
  ) {
    return NextResponse.json({ error: "Select a product, choose an issue, and enter your complaint." }, { status: 400 });
  }

  const productId = body.productId;
  const comment = body.comment.trim();
  if (!db.prepare("SELECT 1 FROM products WHERE id = ?").get(productId)) {
    return NextResponse.json({ error: "Choose a product from the catalog." }, { status: 400 });
  }
  if (comment.length < 5 || comment.length > 1000) {
    return NextResponse.json({ error: "Your complaint must be between 5 and 1000 characters." }, { status: 400 });
  }

  const complaint = {
    id: randomUUID().replaceAll("-", "").slice(0, 10),
    productId,
    sizeIssue: body.sizeIssue,
    comment,
    createdAt: new Date().toISOString(),
  };
  db.prepare(`
    INSERT INTO complaints (id, product_id, size_issue, comment, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(complaint.id, complaint.productId, complaint.sizeIssue, complaint.comment, complaint.createdAt);

  return NextResponse.json({
    ...complaint,
    sizeAdjustment: getProductSizeAdjustment(complaint.productId),
  }, { status: 201 });
}
