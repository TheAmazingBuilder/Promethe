"use client";

/**
 * Gaia - ICT / SMC schema editor (tranche 4).
 *
 * Dialog editor for schema blocks, modeled on the trade screenshot
 * annotation editor (normalized 0..1 coordinates, pointer capture, drag
 * drafts) with business tools instead of generic shapes: candles, typed
 * zones (FVG, order block, supply, demand, premium, discount), liquidity
 * lines, arrows, short labels (BOS, CHoCH, EQH, EQL...) and free text.
 * Two backgrounds: a blank grid for course schemas, or an imported chart
 * screenshot (same image mechanism as image blocks) for analysis markup.
 * Markup for study only: no prediction tool, no signal.
 */
import * as React from "react";
import {
  ArrowUpRight,
  CandlestickChart,
  Check,
  Loader2,
  Minus,
  MousePointer2,
  Redo2,
  Square,
  Tag,
  Trash2,
  Type,
  Undo2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  GAIA_MAX_SCHEMA_ELEMENTS,
  GAIA_SCHEMA_ZONE_COLORS,
  GAIA_SCHEMA_ZONE_TYPES,
  gaiaSchemaCanvasSize,
  gaiaSchemaSchema,
  type GaiaSchema,
  type GaiaSchemaElement,
  type GaiaSchemaZoneType,
} from "@/lib/gaia/schema";
import { SchemaElementShape } from "./gaia-schema-diagram";
import type { GaiaT } from "./gaia-shared";

type Tool = "select" | "candle" | "zone" | "line" | "arrow" | "label" | "text";

type Snapshot = { schema: GaiaSchema; src: string | undefined };

type DragState =
  | { mode: "create"; tool: "candle" | "zone" | "line" | "arrow"; start: [number, number]; current: [number, number] }
  | { mode: "move"; id: string; start: [number, number]; original: GaiaSchemaElement }
  | { mode: "resize"; id: string; handle: string; original: GaiaSchemaElement };

const LABEL_PRESETS = ["BOS", "CHoCH", "MSS", "EQH", "EQL", "BSL", "SSL", "FVG", "OB"];
const MAX_IMAGE_BYTES = 2_000_000;

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function newElementId(): string {
  return `el-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

function moveElement(element: GaiaSchemaElement, dx: number, dy: number): GaiaSchemaElement {
  switch (element.kind) {
    case "candle":
      return {
        ...element,
        x: clamp(element.x + dx),
        bodyTop: clamp(element.bodyTop + dy),
        bodyBottom: clamp(element.bodyBottom + dy),
        wickTop: clamp(element.wickTop + dy),
        wickBottom: clamp(element.wickBottom + dy),
      };
    case "zone":
      return { ...element, x: clamp(element.x + dx), y: clamp(element.y + dy) };
    case "line":
    case "arrow":
      return {
        ...element,
        x1: clamp(element.x1 + dx),
        y1: clamp(element.y1 + dy),
        x2: clamp(element.x2 + dx),
        y2: clamp(element.y2 + dy),
      };
    case "label":
    case "text":
      return { ...element, x: clamp(element.x + dx), y: clamp(element.y + dy) };
  }
}

export function GaiaSchemaEditor({
  open,
  onOpenChange,
  initialSchema,
  initialSrc,
  initialCaption,
  onSave,
  t,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialSchema: GaiaSchema;
  initialSrc?: string;
  initialCaption?: string;
  onSave: (schema: GaiaSchema, src: string | undefined, caption: string) => void;
  t: GaiaT;
}) {
  const { toast } = useToast();
  const [schema, setSchema] = React.useState<GaiaSchema>(initialSchema);
  const [src, setSrc] = React.useState<string | undefined>(initialSrc);
  const [caption, setCaption] = React.useState(initialCaption ?? "");
  const [tool, setTool] = React.useState<Tool>("select");
  const [zoneType, setZoneType] = React.useState<GaiaSchemaZoneType>("fvg");
  const [noteText, setNoteText] = React.useState("");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [drag, setDrag] = React.useState<DragState | null>(null);
  const [undoStack, setUndoStack] = React.useState<Snapshot[]>([]);
  const [redoStack, setRedoStack] = React.useState<Snapshot[]>([]);
  const [imageLoading, setImageLoading] = React.useState(false);
  const [chartUrl, setChartUrl] = React.useState("");
  const fileRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    setSchema(initialSchema);
    setSrc(initialSrc);
    setCaption(initialCaption ?? "");
    setTool("select");
    setSelectedId(null);
    setDrag(null);
    setUndoStack([]);
    setRedoStack([]);
    setNoteText("");
    setChartUrl("");
  }, [open, initialSchema, initialSrc, initialCaption]);

  const { width, height } = gaiaSchemaCanvasSize(schema);
  const isImage = schema.background.kind === "image";
  const selected = schema.elements.find((e) => e.id === selectedId) ?? null;

  const commit = React.useCallback(
    (next: GaiaSchema, nextSrc: string | undefined) => {
      setUndoStack((stack) => [...stack.slice(-49), { schema, src }]);
      setRedoStack([]);
      setSchema(next);
      setSrc(nextSrc);
    },
    [schema, src],
  );

  const setElements = (elements: GaiaSchemaElement[]) => commit({ ...schema, elements }, src);

  const undo = () => {
    const previous = undoStack[undoStack.length - 1];
    if (!previous) return;
    setUndoStack((stack) => stack.slice(0, -1));
    setRedoStack((stack) => [...stack, { schema, src }]);
    setSchema(previous.schema);
    setSrc(previous.src);
    setSelectedId(null);
  };

  const redo = () => {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    setRedoStack((stack) => stack.slice(0, -1));
    setUndoStack((stack) => [...stack, { schema, src }]);
    setSchema(next.schema);
    setSrc(next.src);
    setSelectedId(null);
  };

  React.useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if ((event.key === "Delete" || event.key === "Backspace") && selectedId) {
        event.preventDefault();
        setElements(schema.elements.filter((e) => e.id !== selectedId));
        setSelectedId(null);
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const pointFromEvent = (event: React.PointerEvent<SVGSVGElement>): [number, number] => {
    const rect = event.currentTarget.getBoundingClientRect();
    return [
      clamp((event.clientX - rect.left) / Math.max(rect.width, 1)),
      clamp((event.clientY - rect.top) / Math.max(rect.height, 1)),
    ];
  };

  const addElement = (element: GaiaSchemaElement) => {
    if (schema.elements.length >= GAIA_MAX_SCHEMA_ELEMENTS) {
      toast({ title: t("gaia.schema.limit"), variant: "destructive" });
      return;
    }
    setElements([...schema.elements, element]);
    setSelectedId(element.id);
  };

  const updateElement = (id: string, patch: Partial<GaiaSchemaElement>, commitHistory = true) => {
    const elements = schema.elements.map((e) => (e.id === id ? ({ ...e, ...patch } as GaiaSchemaElement) : e));
    if (commitHistory) setElements(elements);
    else setSchema({ ...schema, elements });
  };

  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    const [x, y] = pointFromEvent(event);
    if (tool === "label" || tool === "text") {
      const text = noteText.trim();
      if (!text) return;
      addElement(
        tool === "label"
          ? { id: newElementId(), kind: "label", x, y, text: text.slice(0, 24) }
          : { id: newElementId(), kind: "text", x, y, text: text.slice(0, 200) },
      );
      if (tool === "text") setNoteText("");
      return;
    }
    if (tool === "select") {
      setSelectedId(null);
      return;
    }
    setSelectedId(null);
    setDrag({ mode: "create", tool, start: [x, y], current: [x, y] });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onElementPointerDown = (element: GaiaSchemaElement) => (event: React.PointerEvent<SVGElement>) => {
    if (tool !== "select") return;
    event.stopPropagation();
    setSelectedId(element.id);
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const start: [number, number] = [
      clamp((event.clientX - rect.left) / Math.max(rect.width, 1)),
      clamp((event.clientY - rect.top) / Math.max(rect.height, 1)),
    ];
    setDrag({ mode: "move", id: element.id, start, original: element });
    svg.setPointerCapture(event.pointerId);
  };

  const onHandlePointerDown = (element: GaiaSchemaElement, handle: string) => (event: React.PointerEvent<SVGElement>) => {
    event.stopPropagation();
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;
    setDrag({ mode: "resize", id: element.id, handle, original: element });
    svg.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    const [x, y] = pointFromEvent(event);
    if (drag.mode === "create") {
      setDrag({ ...drag, current: [x, y] });
      return;
    }
    if (drag.mode === "move") {
      const moved = moveElement(drag.original, x - drag.start[0], y - drag.start[1]);
      updateElement(drag.id, moved, false);
      return;
    }
    // resize
    const original = drag.original;
    if (original.kind === "zone" && drag.handle === "se") {
      updateElement(drag.id, {
        w: Math.max(0.004, x - original.x),
        h: Math.max(0.004, y - original.y),
      }, false);
    } else if (original.kind === "candle" && drag.handle === "top") {
      const bodyTop = Math.min(y, original.bodyBottom - 0.004);
      updateElement(drag.id, { bodyTop, wickTop: Math.min(original.wickTop, bodyTop) }, false);
    } else if (original.kind === "candle" && drag.handle === "bottom") {
      const bodyBottom = Math.max(y, original.bodyTop + 0.004);
      updateElement(drag.id, { bodyBottom, wickBottom: Math.max(original.wickBottom, bodyBottom) }, false);
    } else if ((original.kind === "line" || original.kind === "arrow") && drag.handle === "p1") {
      updateElement(drag.id, { x1: x, y1: y }, false);
    } else if ((original.kind === "line" || original.kind === "arrow") && drag.handle === "p2") {
      updateElement(drag.id, { x2: x, y2: y }, false);
    }
  };

  const onPointerUp = () => {
    if (!drag) return;
    if (drag.mode === "create") {
      const [x1, y1] = drag.start;
      const [x2, y2] = drag.current;
      if (drag.tool === "candle") {
        const bodyTop = Math.min(y1, y2);
        const bodyBottom = Math.max(y1, y2);
        if (bodyBottom - bodyTop >= 0.004) {
          const wick = (bodyBottom - bodyTop) * 0.3;
          addElement({
            id: newElementId(),
            kind: "candle",
            x: x1,
            w: 0.02,
            bodyTop,
            bodyBottom,
            wickTop: clamp(bodyTop - wick),
            wickBottom: clamp(bodyBottom + wick),
            bullish: true,
          });
        }
      } else if (drag.tool === "zone") {
        const x = Math.min(x1, x2);
        const y = Math.min(y1, y2);
        const w = Math.abs(x2 - x1);
        const h = Math.abs(y2 - y1);
        if (w >= 0.004 && h >= 0.004) {
          addElement({ id: newElementId(), kind: "zone", zoneType, x, y, w, h });
        }
      } else if (drag.tool === "line") {
        if (Math.hypot(x2 - x1, y2 - y1) >= 0.004) {
          const snappedY2 = Math.abs(y2 - y1) < 0.01 ? y1 : y2;
          addElement({ id: newElementId(), kind: "line", x1, y1, x2, y2: snappedY2 });
        }
      } else if (drag.tool === "arrow") {
        if (Math.hypot(x2 - x1, y2 - y1) >= 0.004) {
          addElement({ id: newElementId(), kind: "arrow", x1, y1, x2, y2 });
        }
      }
    } else {
      // move or resize finished: record one history entry with the
      // pre-drag snapshot so a single undo reverts the whole gesture.
      setUndoStack((stack) => [
        ...stack.slice(-49),
        {
          schema: {
            ...schema,
            elements: schema.elements.map((e) => (e.id === drag.id ? drag.original : e)),
          },
          src,
        },
      ]);
      setRedoStack([]);
    }
    setDrag(null);
  };

  const draftElement: GaiaSchemaElement | null = React.useMemo(() => {
    if (!drag || drag.mode !== "create") return null;
    const [x1, y1] = drag.start;
    const [x2, y2] = drag.current;
    if (drag.tool === "candle") {
      const bodyTop = Math.min(y1, y2);
      const bodyBottom = Math.max(y1, y2);
      const wick = (bodyBottom - bodyTop) * 0.3;
      return {
        id: "draft",
        kind: "candle",
        x: x1,
        w: 0.02,
        bodyTop,
        bodyBottom,
        wickTop: clamp(bodyTop - wick),
        wickBottom: clamp(bodyBottom + wick),
        bullish: true,
      };
    }
    if (drag.tool === "zone") {
      return {
        id: "draft",
        kind: "zone",
        zoneType,
        x: Math.min(x1, x2),
        y: Math.min(y1, y2),
        w: Math.abs(x2 - x1),
        h: Math.abs(y2 - y1),
      };
    }
    if (drag.tool === "line") return { id: "draft", kind: "line", x1, y1, x2, y2 };
    return { id: "draft", kind: "arrow", x1, y1, x2, y2 };
  }, [drag, zoneType]);

  const loadImageSource = (source: string) => {
    setImageLoading(true);
    const img = new Image();
    img.onload = () => {
      setImageLoading(false);
      if (img.naturalWidth < 1 || img.naturalHeight < 1) {
        toast({ title: t("gaia.schema.imageInvalid"), variant: "destructive" });
        return;
      }
      commit(
        { ...schema, background: { kind: "image", width: img.naturalWidth, height: img.naturalHeight } },
        source,
      );
    };
    img.onerror = () => {
      setImageLoading(false);
      toast({ title: t("gaia.schema.imageInvalid"), variant: "destructive" });
    };
    img.src = source;
  };

  const loadFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    if (file.size > MAX_IMAGE_BYTES) {
      toast({ title: t("gaia.schema.imageTooLarge"), variant: "destructive" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") loadImageSource(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    const parsed = gaiaSchemaSchema.safeParse(schema);
    if (!parsed.success || (isImage && !src)) {
      toast({ title: t("gaia.schema.invalid"), variant: "destructive" });
      return;
    }
    onSave(parsed.data, isImage ? src : undefined, caption.trim());
    onOpenChange(false);
  };

  const handleRadius = Math.max(5, width * 0.008);
  const gridId = React.useId().replace(/[^a-zA-Z0-9]/g, "");

  const renderHandles = (element: GaiaSchemaElement) => {
    const handle = (hx: number, hy: number, name: string) => (
      <circle
        key={name}
        cx={hx * width}
        cy={hy * height}
        r={handleRadius}
        fill="#0ea5e9"
        stroke="#ffffff"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
        style={{ cursor: "nwse-resize" }}
        onPointerDown={onHandlePointerDown(element, name)}
      />
    );
    if (element.kind === "zone") return handle(element.x + element.w, element.y + element.h, "se");
    if (element.kind === "candle") {
      return (
        <>
          {handle(element.x, element.bodyTop, "top")}
          {handle(element.x, element.bodyBottom, "bottom")}
        </>
      );
    }
    if (element.kind === "line" || element.kind === "arrow") {
      return (
        <>
          {handle(element.x1, element.y1, "p1")}
          {handle(element.x2, element.y2, "p2")}
        </>
      );
    }
    return null;
  };

  const toolButton = (value: Tool, icon: typeof Square, labelKey: string) => (
    <Button
      key={value}
      size="sm"
      variant={tool === value ? "default" : "outline"}
      onClick={() => setTool(value)}
      data-testid={`gaia-schema-tool-${value}`}
    >
      {React.createElement(icon, { className: "mr-1.5 h-3.5 w-3.5" })}
      {t(labelKey)}
    </Button>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-5xl" data-testid="gaia-schema-editor">
        <DialogHeader>
          <DialogTitle>{t("gaia.schema.title")}</DialogTitle>
          <DialogDescription>{t("gaia.schema.description")}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          {toolButton("select", MousePointer2, "gaia.schema.tools.select")}
          {toolButton("candle", CandlestickChart, "gaia.schema.tools.candle")}
          {toolButton("zone", Square, "gaia.schema.tools.zone")}
          {toolButton("line", Minus, "gaia.schema.tools.line")}
          {toolButton("arrow", ArrowUpRight, "gaia.schema.tools.arrow")}
          {toolButton("label", Tag, "gaia.schema.tools.label")}
          {toolButton("text", Type, "gaia.schema.tools.text")}
          <div className="ml-auto flex items-center gap-2">
            <Button size="sm" variant="ghost" disabled={undoStack.length === 0} onClick={undo}>
              <Undo2 className="mr-1 h-3.5 w-3.5" />
              {t("gaia.schema.undo")}
            </Button>
            <Button size="sm" variant="ghost" disabled={redoStack.length === 0} onClick={redo}>
              <Redo2 className="mr-1 h-3.5 w-3.5" />
              {t("gaia.schema.redo")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={!selectedId}
              onClick={() => {
                if (!selectedId) return;
                setElements(schema.elements.filter((e) => e.id !== selectedId));
                setSelectedId(null);
              }}
            >
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              {t("gaia.schema.deleteElement")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={schema.elements.length === 0}
              onClick={() => {
                setElements([]);
                setSelectedId(null);
              }}
            >
              {t("gaia.schema.clear")}
            </Button>
          </div>
        </div>

        {tool === "zone" ? (
          <div className="flex flex-wrap items-center gap-1.5" data-testid="gaia-schema-zone-types">
            {GAIA_SCHEMA_ZONE_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setZoneType(type)}
                aria-pressed={zoneType === type}
                className={`flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs ${
                  zoneType === type ? "border-foreground bg-muted font-semibold" : "border-border text-muted-foreground"
                }`}
              >
                <span className="size-2.5 rounded-sm" style={{ background: GAIA_SCHEMA_ZONE_COLORS[type] }} aria-hidden="true" />
                {t(`gaia.schema.zoneTypes.${type}`)}
              </button>
            ))}
          </div>
        ) : null}

        {tool === "label" || tool === "text" ? (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={noteText}
              onChange={(event) => setNoteText(event.target.value)}
              maxLength={tool === "label" ? 24 : 200}
              placeholder={tool === "label" ? t("gaia.schema.labelPlaceholder") : t("gaia.schema.textPlaceholder")}
              className="max-w-sm"
            />
            {tool === "label"
              ? LABEL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setNoteText(preset)}
                    className="h-7 rounded-md border border-border px-2 font-mono text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    {preset}
                  </button>
                ))
              : null}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">{t("gaia.schema.background")}</span>
          <Button
            size="sm"
            variant={!isImage ? "default" : "outline"}
            onClick={() => commit({ ...schema, background: { kind: "blank" } }, undefined)}
          >
            {t("gaia.schema.blank")}
          </Button>
          <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()} disabled={imageLoading}>
            {imageLoading ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Upload className="mr-1.5 h-3.5 w-3.5" />}
            {t("gaia.schema.uploadChart")}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              loadFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <Input
            value={chartUrl}
            onChange={(event) => setChartUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && chartUrl.trim() !== "") {
                event.preventDefault();
                loadImageSource(chartUrl.trim());
                setChartUrl("");
              }
            }}
            placeholder={t("gaia.schema.chartUrlPlaceholder")}
            aria-label={t("gaia.schema.chartUrlLabel")}
            className="h-8 max-w-xs text-xs"
          />
          {isImage ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => commit({ ...schema, background: { kind: "blank" } }, undefined)}
            >
              {t("gaia.schema.removeChart")}
            </Button>
          ) : null}
        </div>

        <div className="rounded-lg border bg-muted/20 p-2">
          <div className="flex min-h-40 items-center justify-center overflow-hidden">
            <div className="relative inline-block w-full max-w-full">
              {isImage && src ? (
                <img
                  src={src}
                  alt={caption || t("gaia.blocks.schemaAlt")}
                  className="block max-h-[60vh] w-full rounded-md object-contain"
                />
              ) : null}
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className={`${isImage && src ? "absolute inset-0 h-full w-full" : "block h-auto w-full max-h-[60vh]"} touch-none`}
                role="img"
                aria-label={t("gaia.schema.canvasLabel")}
                data-testid="gaia-schema-canvas"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={() => setDrag(null)}
              >
                {!isImage ? (
                  <>
                    <defs>
                      <pattern id={`schema-editor-grid-${gridId}`} width={width / 20} height={height / 12} patternUnits="userSpaceOnUse">
                        <path
                          d={`M ${width / 20} 0 L 0 0 0 ${height / 12}`}
                          fill="none"
                          stroke="currentColor"
                          strokeOpacity={0.12}
                          strokeWidth={1}
                        />
                      </pattern>
                    </defs>
                    <rect x={0} y={0} width={width} height={height} fill={`url(#schema-editor-grid-${gridId})`} />
                  </>
                ) : null}
                {schema.elements.map((element) => (
                  <SchemaElementShape
                    key={element.id}
                    element={element}
                    width={width}
                    height={height}
                    selected={selectedId === element.id}
                    onPointerDown={tool === "select" ? onElementPointerDown(element) : undefined}
                  />
                ))}
                {draftElement ? (
                  <SchemaElementShape element={draftElement} width={width} height={height} />
                ) : null}
                {selected ? renderHandles(selected) : null}
              </svg>
            </div>
          </div>
        </div>

        {selected ? (
          <div className="flex flex-wrap items-center gap-2 rounded-md border bg-card p-2" data-testid="gaia-schema-properties">
            {selected.kind === "zone" ? (
              <>
                {GAIA_SCHEMA_ZONE_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => updateElement(selected.id, { zoneType: type })}
                    aria-pressed={selected.zoneType === type}
                    className={`flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs ${
                      selected.zoneType === type ? "border-foreground bg-muted font-semibold" : "border-border text-muted-foreground"
                    }`}
                  >
                    <span className="size-2.5 rounded-sm" style={{ background: GAIA_SCHEMA_ZONE_COLORS[type] }} aria-hidden="true" />
                    {t(`gaia.schema.zoneTypes.${type}`)}
                  </button>
                ))}
                <Input
                  defaultValue={selected.label ?? ""}
                  key={selected.id}
                  onChange={(event) => updateElement(selected.id, { label: event.target.value.slice(0, 24) || undefined }, false)}
                  onBlur={() => setElements(schema.elements)}
                  placeholder={t("gaia.schema.zoneLabelPlaceholder")}
                  className="h-8 max-w-44 text-xs"
                />
              </>
            ) : null}
            {selected.kind === "candle" ? (
              <>
                <Button size="sm" variant={selected.bullish ? "default" : "outline"} onClick={() => updateElement(selected.id, { bullish: true })}>
                  {t("gaia.schema.bullish")}
                </Button>
                <Button size="sm" variant={!selected.bullish ? "default" : "outline"} onClick={() => updateElement(selected.id, { bullish: false })}>
                  {t("gaia.schema.bearish")}
                </Button>
              </>
            ) : null}
            {selected.kind === "line" ? (
              <>
                <Button size="sm" variant={!selected.dashed ? "default" : "outline"} onClick={() => updateElement(selected.id, { dashed: false })}>
                  {t("gaia.schema.solid")}
                </Button>
                <Button size="sm" variant={selected.dashed ? "default" : "outline"} onClick={() => updateElement(selected.id, { dashed: true })}>
                  {t("gaia.schema.dashed")}
                </Button>
                <Input
                  defaultValue={selected.label ?? ""}
                  key={selected.id}
                  onChange={(event) => updateElement(selected.id, { label: event.target.value.slice(0, 24) || undefined }, false)}
                  onBlur={() => setElements(schema.elements)}
                  placeholder={t("gaia.schema.lineLabelPlaceholder")}
                  className="h-8 max-w-44 text-xs"
                />
              </>
            ) : null}
            {selected.kind === "label" || selected.kind === "text" ? (
              <Input
                defaultValue={selected.text}
                key={selected.id}
                onChange={(event) =>
                  updateElement(selected.id, { text: event.target.value.slice(0, selected.kind === "label" ? 24 : 200) }, false)
                }
                onBlur={() => setElements(schema.elements)}
                placeholder={selected.kind === "label" ? t("gaia.schema.labelPlaceholder") : t("gaia.schema.textPlaceholder")}
                className="h-8 max-w-56 text-xs"
              />
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{t("gaia.schema.emptyHint")}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Input
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            placeholder={t("gaia.schema.captionPlaceholder")}
            aria-label={t("gaia.schema.captionLabel")}
            className="h-8 max-w-sm text-xs"
          />
          <Badge variant="outline">
            {schema.elements.length}/{GAIA_MAX_SCHEMA_ELEMENTS} {t("gaia.schema.elements")}
          </Badge>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("gaia.schema.cancel")}
          </Button>
          <Button onClick={handleSave} data-testid="gaia-schema-save">
            <Check className="mr-2 h-4 w-4" />
            {t("gaia.schema.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
