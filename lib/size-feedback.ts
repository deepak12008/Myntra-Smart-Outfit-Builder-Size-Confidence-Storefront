import { db } from "@/lib/database";

export type SizeFeedbackCounts = {
  tooSmall: number;
  tooLarge: number;
};

export type SizeAdjustment = -1 | 0 | 1;

type ProductSizeFeedbackRow = SizeFeedbackCounts & {
  product_id: string;
};

export function sizeAdjustmentFromFeedback(counts: SizeFeedbackCounts): SizeAdjustment {
  if (counts.tooSmall > counts.tooLarge) return 1;
  if (counts.tooLarge > counts.tooSmall) return -1;
  return 0;
}

export function getProductSizeAdjustments(): Map<string, SizeAdjustment> {
  const rows = db.prepare(`
    SELECT
      product_id,
      COALESCE(SUM(CASE WHEN reason = 'Too small' THEN 1 ELSE 0 END), 0) AS tooSmall,
      COALESCE(SUM(CASE WHEN reason = 'Too large' THEN 1 ELSE 0 END), 0) AS tooLarge
    FROM (
      SELECT product_id, reason FROM feedback
      UNION ALL
      SELECT product_id, size_issue AS reason FROM complaints
    ) AS product_reviews
    GROUP BY product_id
  `).all() as ProductSizeFeedbackRow[];
  const adjustments = new Map<string, SizeAdjustment>();
  for (const row of rows) {
    adjustments.set(row.product_id, sizeAdjustmentFromFeedback(row));
  }
  return adjustments;
}

export function getProductSizeAdjustment(productId: string): SizeAdjustment {
  return getProductSizeAdjustments().get(productId) ?? 0;
}
