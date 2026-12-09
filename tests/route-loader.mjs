import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "next/server") return nextResolve("next/server.js", context);
  if (specifier.startsWith("@/")) {
    const relativePath = specifier.slice(2);
    const filePath = path.join(projectRoot, `${relativePath}.ts`);
    return { url: pathToFileURL(filePath).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
