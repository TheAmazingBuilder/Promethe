/**
 * Gaia - client-side PNG export of a schema.
 *
 * Serializes the schema to a standalone SVG (buildGaiaSchemaSvg),
 * rasterizes it on a canvas at 2x, and downloads the PNG. No server
 * call: a remote background image is fetched to a data URL first so the
 * canvas stays readable; when that fetch fails the export aborts.
 */
import { gaiaSchemaCanvasSize, type GaiaSchema } from "@/lib/gaia/schema";
import { buildGaiaSchemaSvg } from "@/lib/gaia/schema-svg";

const MAX_EXPORT_WIDTH = 4000;

async function toDataUrl(src: string): Promise<string | null> {
  if (src.startsWith("data:")) return src;
  try {
    const response = await fetch(src);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Download the schema as a PNG. Returns false when export is impossible. */
export async function downloadGaiaSchemaPng(
  schema: GaiaSchema,
  src: string | undefined,
  filename = "gaia-schema.png",
): Promise<boolean> {
  let exportSrc = src;
  if (schema.background.kind === "image") {
    if (!src) return false;
    exportSrc = (await toDataUrl(src)) ?? undefined;
    if (!exportSrc) return false;
  }
  const svg = buildGaiaSchemaSvg(schema, exportSrc);
  const { width, height } = gaiaSchemaCanvasSize(schema);
  const scale = Math.min(2, MAX_EXPORT_WIDTH / Math.max(width, 1));
  const svgUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = svgUrl;
    });
    if (!image) return false;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) return false;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
