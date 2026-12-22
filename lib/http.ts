export class RequestValidationError extends Error {}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function readJsonBody(request: Request): Promise<unknown> {
  const body = await request.text();
  if (new TextEncoder().encode(body).byteLength > 1_000_000) {
    throw new RequestValidationError("Request body is too large.");
  }
  try {
    return JSON.parse(body || "{}");
  } catch (error) {
    if (error instanceof SyntaxError) throw new RequestValidationError("Please send valid JSON.");
    throw error;
  }
}
