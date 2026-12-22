import { readFile } from "node:fs/promises";
import path from "node:path";

export default async function Storefront() {
  const html = await readFile(path.join(process.cwd(), "index.html"), "utf8");
  const body = html.match(/<body>([\s\S]*?)<\/body>/i)?.[1];
  if (!body) throw new Error("The storefront HTML is missing its body.");

  return <div dangerouslySetInnerHTML={{ __html: body }} />;
}
