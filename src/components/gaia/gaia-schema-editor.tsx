"use client";

/**
 * Gaia - ICT / SMC schema editor (tranche 4, V2).
 *
 * Dialog editor for schema blocks, modeled on the trade screenshot
 * annotation editor (normalized 0..1 coordinates, pointer capture, drag
 * drafts) with business tools instead of generic shapes: candles, typed
 * zones (FVG, order block, supply, demand, premium, discount), liquidity
 * lines, arrows, short labels (BOS, CHoCH, EQH, EQL...) and free text.
 * Two backgrounds: a blank grid for course schemas, or an imported chart
 * screenshot (same image mechanism as image blocks) for analysis markup.
 * V2 adds zoom and pan, a cursor section (arrow, hand, crosshair, dot,
 * eraser), layer ordering, multi-selection, grid snapping, adjustable
 * candle width, rotation, background cropping and PNG export.
 * Markup for study only: no prediction tool, no signal.
 */
import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BringToFront,
  CandlestickChart,
  Check,
  ChevronDown,
  CircleDot,
  Crop,
  Crosshair,
  Download,
  Eraser,
  Hand,
  Loader2,
  Magnet,
  Maximize,
  Minus,
  MousePointer2,
  Redo2,
  RotateCcw,
  RotateCw,
  SendToBack,
  Square,
  Tag,
  Trash2,
  Type,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  GAIA_MAX_SCHEMA_ELEMENTS,
  GAIA_SCHEMA_GRID_COLS,
  GAIA_SCHEMA_GRID_ROWS,
  GAIA_SCHEMA_ZONE_COLORS,
  GAIA_SCHEMA_ZONE_TYPES,
  gaiaSchemaCanvasSize,
  gaiaSchemaCropOf,
  gaiaSchemaElementBounds,
  gaiaSchemaElementCenter,
  gaiaSchemaSchema,
  gaiaSchemaSourceSize,
  reorderGaiaSchemaElement,
  reorderGaiaSchemaElements,
  rotateGaiaSchemaPoint,
  snapGaiaSchemaValue,
  type GaiaSchema,
  type GaiaSchemaCrop,
  type GaiaSchemaElement,
  type GaiaSchemaZoneType,
} from "@/lib/gaia/schema";
import { SchemaElementShape, schemaElementRotation } from "./gaia-schema-diagram";
import { downloadGaiaSchemaPng } from "./gaia-schema-export";
import type { GaiaT } from "./gaia-shared";

type Tool = "select" | "candle" | "zone" | "line" | "arrow" | "label" | "text";
type CursorMode = "arrow" | "hand" | "crosshair" | "dot" | "eraser";

const CURSOR_OPTIONS: { value: CursorMode; icon: typeof Square; labelKey: string }[] = [
  { value: "arrow", icon: MousePointer2, labelKey: "gaia.schema.cursor.arrow" },
  { value: "hand", icon: Hand, labelKey: "gaia.schema.cursor.hand" },
  { value: "crosshair", icon: Crosshair, labelKey: "gaia.schema.cursor.crosshair" },
  { value: "dot", icon: CircleDot, labelKey: "gaia.schema.cursor.dot" },
  { value: "eraser", icon: Eraser, labelKey: "gaia.schema.cursor.eraser" },
];

type Snapshot = { schema: GaiaSchema; src: string | undefined };
type View = { scale: number; tx: number; ty: number };

type DragState =
  | { mode: "create"; tool: "candle" | "zone" | "line" | "arrow"; start: [number, number]; current: [number, number] }
  | { mode: "move"; ids: string[]; start: [number, number]; originals: GaiaSchemaElement[]; before: GaiaSchemaElement[] }
  | { mode: "resize"; id: string; handle: string; original: GaiaSchemaElement; before: GaiaSchemaElement[] }
  | { mode: "rotate"; id: string; center: { x: number; y: number }; startAngle: number; originalRotation: number; before: GaiaSchemaElement[] }
  | { mode: "pan"; startClient: [number, number]; startView: View }
  | { mode: "marquee"; start: [number, number]; current: [number, number]; additive: boolean }
  | { mode: "crop"; start: [number, number]; current: [number, number] };

const LABEL_PRESETS = ["BOS", "CHoCH", "MSS", "EQH", "EQL", "BSL", "SSL", "FVG", "OB"];
const MAX_IMAGE_BYTES = 2_000_000;
const MIN_SCALE = 0.25;
const MAX_SCALE = 8;

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function clampRange(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeAngle(degrees: number): number {
  let angle = degrees % 360;
  if (angle > 180) angle -= 360;
  if (angle < -180) angle += 360;
  return Math.round(angle * 10) / 10;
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
  const [cursorMode, setCursorMode] = React.useState<CursorMode>("arrow");
  const [zoneType, setZoneType] = React.useState<GaiaSchemaZoneType>("fvg");
  const [noteText, setNoteText] = React.useState("");
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [drag, setDrag] = React.useState<DragState | null>(null);
  const [view, setView] = React.useState<View>({ scale: 1, tx: 0, ty: 0 });
  const [snap, setSnap] = React.useState(false);
  const [pointerPos, setPointerPos] = React.useState<[number, number] | null>(null);
  const [cropMode, setCropMode] = React.useState(false);
  const [cropDraft, setCropDraft] = React.useState<GaiaSchemaCrop | null>(null);
  const [undoStack, setUndoStack] = React.useState<Snapshot[]>([]);
  const [redoStack, setRedoStack] = React.useState<Snapshot[]>([]);
  const [imageLoading, setImageLoading] = React.useState(false);
  const [exporting, setExporting] = React.useState(false);
  const [chartUrl, setChartUrl] = React.useState("");
  const fileRef = React.useRef<HTMLInputElement>(null);
  const viewportRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    setSchema(initialSchema);
    setSrc(initialSrc);
    setCaption(initialCaption ?? "");
    setTool("select");
    setCursorMode("arrow");
    setSelectedIds([]);
    setDrag(null);
    setView({ scale: 1, tx: 0, ty: 0 });
    setSnap(false);
    setPointerPos(null);
    setCropMode(false);
    setCropDraft(null);
    setUndoStack([]);
    setRedoStack([]);
    setNoteText("");
    setChartUrl("");
  }, [open, initialSchema, initialSrc, initialCaption]);

  const canvas = gaiaSchemaCanvasSize(schema);
  const source = gaiaSchemaSourceSize(schema);
  const crop = gaiaSchemaCropOf(schema);
  const width = cropMode ? source.width : canvas.width;
  const height = cropMode ? source.height : canvas.height;
  const isImage = schema.background.kind === "image";
  const selected =
    selectedIds.length === 1
      ? (schema.elements.find((e) => e.id === selectedIds[0]) ?? null)
      : null;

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
    setSelectedIds([]);
  };

  const redo = () => {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    setRedoStack((stack) => stack.slice(0, -1));
    setUndoStack((stack) => [...stack, { schema, src }]);
    setSchema(next.schema);
    setSrc(next.src);
    setSelectedIds([]);
  };

  const deleteSelected = () => {
    if (selectedIds.length === 0) return;
    const ids = new Set(selectedIds);
    setElements(schema.elements.filter((e) => !ids.has(e.id)));
    setSelectedIds([]);
  };

  React.useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if ((event.key === "Delete" || event.key === "Backspace") && selectedIds.length > 0) {
        event.preventDefault();
        deleteSelected();
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
        event.preventDefault();
        setSelectedIds(schema.elements.map((e) => e.id));
      }
      if (event.key === "Escape") {
        setSelectedIds([]);
        setCropMode(false);
        setCropDraft(null);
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

  // Wheel zoom toward the cursor (non-passive so the page does not scroll).
  React.useEffect(() => {
    const viewport = viewportRef.current;
    if (!open || !viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const cx = event.clientX - rect.left;
      const cy = event.clientY - rect.top;
      setView((current) => {
        const factor = event.deltaY < 0 ? 1.1 : 0.9;
        const scale = clampRange(current.scale * factor, MIN_SCALE, MAX_SCALE);
        const ratio = scale / current.scale;
        return {
          scale,
          tx: cx - (cx - current.tx) * ratio,
          ty: cy - (cy - current.ty) * ratio,
        };
      });
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [open]);

  const zoomBy = (factor: number) => {
    const viewport = viewportRef.current;
    const rect = viewport?.getBoundingClientRect();
    const cx = rect ? rect.width / 2 : 0;
    const cy = rect ? rect.height / 2 : 0;
    setView((current) => {
      const scale = clampRange(current.scale * factor, MIN_SCALE, MAX_SCALE);
      const ratio = scale / current.scale;
      return { scale, tx: cx - (cx - current.tx) * ratio, ty: cy - (cy - current.ty) * ratio };
    });
  };

  const snapPoint = (x: number, y: number): [number, number] => {
    if (!snap) return [x, y];
    return [
      clamp(snapGaiaSchemaValue(x, GAIA_SCHEMA_GRID_COLS)),
      clamp(snapGaiaSchemaValue(y, GAIA_SCHEMA_GRID_ROWS)),
    ];
  };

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
    setSelectedIds([element.id]);
  };

  const updateElement = (id: string, patch: Partial<GaiaSchemaElement>, commitHistory = true) => {
    const elements = schema.elements.map((e) => (e.id === id ? ({ ...e, ...patch } as GaiaSchemaElement) : e));
    if (commitHistory) setElements(elements);
    else setSchema({ ...schema, elements });
  };

  const updateElements = (updates: Map<string, GaiaSchemaElement>, commitHistory = false) => {
    const elements = schema.elements.map((e) => updates.get(e.id) ?? e);
    if (commitHistory) setElements(elements);
    else setSchema({ ...schema, elements });
  };

  const pushDragHistory = (before: GaiaSchemaElement[]) => {
    setUndoStack((stack) => [...stack.slice(-49), { schema: { ...schema, elements: before }, src }]);
    setRedoStack([]);
  };

  const onPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (cropMode) {
      const [x, y] = pointFromEvent(event);
      setDrag({ mode: "crop", start: [x, y], current: [x, y] });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    if (cursorMode === "hand") {
      setDrag({ mode: "pan", startClient: [event.clientX, event.clientY], startView: view });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    const [rawX, rawY] = pointFromEvent(event);
    const [x, y] = snapPoint(rawX, rawY);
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
      setDrag({ mode: "marquee", start: [rawX, rawY], current: [rawX, rawY], additive: event.shiftKey });
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    setSelectedIds([]);
    setDrag({ mode: "create", tool, start: [x, y], current: [x, y] });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onElementPointerDown = (element: GaiaSchemaElement) => (event: React.PointerEvent<SVGElement>) => {
    if (cropMode) return;
    if (cursorMode === "eraser") {
      event.stopPropagation();
      setElements(schema.elements.filter((e) => e.id !== element.id));
      setSelectedIds((ids) => ids.filter((id) => id !== element.id));
      return;
    }
    if (tool !== "select" || cursorMode === "hand") return;
    event.stopPropagation();
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;
    if (event.shiftKey) {
      setSelectedIds((ids) =>
        ids.includes(element.id) ? ids.filter((id) => id !== element.id) : [...ids, element.id],
      );
      return;
    }
    const rect = svg.getBoundingClientRect();
    const start: [number, number] = [
      clamp((event.clientX - rect.left) / Math.max(rect.width, 1)),
      clamp((event.clientY - rect.top) / Math.max(rect.height, 1)),
    ];
    const ids = selectedIds.includes(element.id) ? selectedIds : [element.id];
    if (!selectedIds.includes(element.id)) setSelectedIds([element.id]);
    const originals = schema.elements.filter((e) => ids.includes(e.id));
    setDrag({ mode: "move", ids, start, originals, before: schema.elements });
    svg.setPointerCapture(event.pointerId);
  };

  const onHandlePointerDown = (element: GaiaSchemaElement, handle: string) => (event: React.PointerEvent<SVGElement>) => {
    event.stopPropagation();
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;
    if (handle === "rotate") {
      const rect = svg.getBoundingClientRect();
      const px = clamp((event.clientX - rect.left) / Math.max(rect.width, 1)) * width;
      const py = clamp((event.clientY - rect.top) / Math.max(rect.height, 1)) * height;
      const center = gaiaSchemaElementCenter(element);
      const startAngle = (Math.atan2(py - center.y * height, px - center.x * width) * 180) / Math.PI;
      setDrag({
        mode: "rotate",
        id: element.id,
        center,
        startAngle,
        originalRotation: schemaElementRotation(element),
        before: schema.elements,
      });
    } else {
      setDrag({ mode: "resize", id: element.id, handle, original: element, before: schema.elements });
    }
    svg.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.pointerType !== "touch") {
      setPointerPos(pointFromEvent(event));
    }
    if (!drag) return;
    if (drag.mode === "pan") {
      setView({
        ...drag.startView,
        tx: drag.startView.tx + (event.clientX - drag.startClient[0]),
        ty: drag.startView.ty + (event.clientY - drag.startClient[1]),
      });
      return;
    }
    const [rawX, rawY] = pointFromEvent(event);
    if (drag.mode === "crop") {
      setDrag({ ...drag, current: [rawX, rawY] });
      return;
    }
    if (drag.mode === "marquee") {
      setDrag({ ...drag, current: [rawX, rawY] });
      return;
    }
    const [x, y] = snapPoint(rawX, rawY);
    if (drag.mode === "create") {
      setDrag({ ...drag, current: [x, y] });
      return;
    }
    if (drag.mode === "move") {
      let dx = rawX - drag.start[0];
      let dy = rawY - drag.start[1];
      if (snap && drag.originals.length > 0) {
        const bounds = gaiaSchemaElementBounds(drag.originals[0]);
        dx = snapGaiaSchemaValue(bounds.x + dx, GAIA_SCHEMA_GRID_COLS) - bounds.x;
        dy = snapGaiaSchemaValue(bounds.y + dy, GAIA_SCHEMA_GRID_ROWS) - bounds.y;
      }
      const updates = new Map<string, GaiaSchemaElement>();
      for (const original of drag.originals) {
        updates.set(original.id, moveElement(original, dx, dy));
      }
      updateElements(updates);
      return;
    }
    if (drag.mode === "rotate") {
      const px = rawX * width;
      const py = rawY * height;
      const angle = (Math.atan2(py - drag.center.y * height, px - drag.center.x * width) * 180) / Math.PI;
      let rotation = normalizeAngle(drag.originalRotation + (angle - drag.startAngle));
      if (snap || event.shiftKey) rotation = normalizeAngle(Math.round(rotation / 15) * 15);
      updateElement(drag.id, { rotation: rotation === 0 ? undefined : rotation } as Partial<GaiaSchemaElement>, false);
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
    } else if (original.kind === "candle" && drag.handle === "width") {
      let w = clampRange(2 * Math.abs(rawX - original.x), 0.004, 0.25);
      if (snap) w = clampRange(snapGaiaSchemaValue(w, GAIA_SCHEMA_GRID_COLS), 0.004, 0.25);
      updateElement(drag.id, { w }, false);
    } else if ((original.kind === "line" || original.kind === "arrow") && (drag.handle === "p1" || drag.handle === "p2")) {
      const rotation = schemaElementRotation(original);
      let px = x;
      let py = y;
      if (rotation !== 0) {
        const center = gaiaSchemaElementCenter(original);
        const unrotated = rotateGaiaSchemaPoint(
          x * width,
          y * height,
          center.x * width,
          center.y * height,
          -rotation,
        );
        px = clamp(unrotated.x / width);
        py = clamp(unrotated.y / height);
      }
      if (drag.handle === "p1") updateElement(drag.id, { x1: px, y1: py }, false);
      else updateElement(drag.id, { x2: px, y2: py }, false);
    }
  };

  const onPointerUp = () => {
    if (!drag) return;
    if (drag.mode === "crop") {
      const x = Math.min(drag.start[0], drag.current[0]);
      const y = Math.min(drag.start[1], drag.current[1]);
      const w = Math.abs(drag.current[0] - drag.start[0]);
      const h = Math.abs(drag.current[1] - drag.start[1]);
      if (w >= 0.01 && h >= 0.01) setCropDraft({ x, y, w, h });
    } else if (drag.mode === "marquee") {
      const x = Math.min(drag.start[0], drag.current[0]);
      const y = Math.min(drag.start[1], drag.current[1]);
      const w = Math.abs(drag.current[0] - drag.start[0]);
      const h = Math.abs(drag.current[1] - drag.start[1]);
      if (w < 0.004 && h < 0.004) {
        if (!drag.additive) setSelectedIds([]);
      } else {
        const hit = schema.elements
          .filter((element) => {
            const b = gaiaSchemaElementBounds(element);
            return b.x < x + w && b.x + b.w > x && b.y < y + h && b.y + b.h > y;
          })
          .map((element) => element.id);
        setSelectedIds((ids) => (drag.additive ? [...new Set([...ids, ...hit])] : hit));
      }
    } else if (drag.mode === "create") {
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
    } else if (drag.mode === "move" || drag.mode === "resize" || drag.mode === "rotate") {
      // Record one history entry with the pre-drag snapshot so a single
      // undo reverts the whole gesture.
      pushDragHistory(drag.before);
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
      setView({ scale: 1, tx: 0, ty: 0 });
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

  const applyCrop = () => {
    if (schema.background.kind !== "image" || !cropDraft) return;
    const isFull = cropDraft.x <= 0.001 && cropDraft.y <= 0.001 && cropDraft.w >= 0.999 && cropDraft.h >= 0.999;
    commit(
      {
        ...schema,
        background: {
          kind: "image",
          width: schema.background.width,
          height: schema.background.height,
          ...(isFull ? {} : { crop: cropDraft }),
        },
      },
      src,
    );
    setCropMode(false);
    setCropDraft(null);
    setView({ scale: 1, tx: 0, ty: 0 });
  };

  const resetCrop = () => {
    if (schema.background.kind !== "image") return;
    commit(
      {
        ...schema,
        background: { kind: "image", width: schema.background.width, height: schema.background.height },
      },
      src,
    );
    setCropMode(false);
    setCropDraft(null);
    setView({ scale: 1, tx: 0, ty: 0 });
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

  const handleExport = async () => {
    setExporting(true);
    const ok = await downloadGaiaSchemaPng(schema, isImage ? src : undefined);
    setExporting(false);
    if (!ok) toast({ title: t("gaia.schema.exportFailed"), variant: "destructive" });
  };

  const handleRadius = Math.max(5, width * 0.008) / view.scale;
  const gridId = React.useId().replace(/[^a-zA-Z0-9]/g, "");

  const renderHandles = (element: GaiaSchemaElement) => {
    const handle = (hx: number, hy: number, name: string, cursor = "nwse-resize") => (
      <circle
        key={name}
        cx={hx}
        cy={hy}
        r={handleRadius}
        fill="#0ea5e9"
        stroke="#ffffff"
        strokeWidth={1.5}
        vectorEffect="non-scaling-stroke"
        style={{ cursor }}
        onPointerDown={onHandlePointerDown(element, name)}
      />
    );
    const rotation = schemaElementRotation(element);
    const center = gaiaSchemaElementCenter(element);
    const rotatedPoint = (nx: number, ny: number) => {
      if (rotation === 0) return { x: nx * width, y: ny * height };
      return rotateGaiaSchemaPoint(nx * width, ny * height, center.x * width, center.y * height, rotation);
    };
    const rotateHandle = () => {
      const offset = Math.max(18, height * 0.05) / view.scale;
      const top = rotatedPoint(center.x, center.y - offset / height);
      return (
        <g key="rotate">
          <line
            x1={center.x * width}
            y1={center.y * height}
            x2={top.x}
            y2={top.y}
            stroke="#0ea5e9"
            strokeWidth={1}
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
          {handle(top.x, top.y, "rotate", "grab")}
        </g>
      );
    };
    if (element.kind === "zone") {
      return handle((element.x + element.w) * width, (element.y + element.h) * height, "se");
    }
    if (element.kind === "candle") {
      const midBody = ((element.bodyTop + element.bodyBottom) / 2) * height;
      return (
        <>
          {handle(element.x * width, element.bodyTop * height, "top", "ns-resize")}
          {handle(element.x * width, element.bodyBottom * height, "bottom", "ns-resize")}
          {handle((element.x + element.w / 2) * width, midBody, "width", "ew-resize")}
        </>
      );
    }
    if (element.kind === "line" || element.kind === "arrow") {
      const p1 = rotatedPoint(element.x1, element.y1);
      const p2 = rotatedPoint(element.x2, element.y2);
      return (
        <>
          {handle(p1.x, p1.y, "p1", "move")}
          {handle(p2.x, p2.y, "p2", "move")}
          {rotateHandle()}
        </>
      );
    }
    return rotateHandle();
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

  const activeCursor = CURSOR_OPTIONS.find((option) => option.value === cursorMode) ?? CURSOR_OPTIONS[0];

  const canvasCursor =
    cursorMode === "hand"
      ? drag?.mode === "pan"
        ? "grabbing"
        : "grab"
      : cursorMode === "crosshair"
        ? "crosshair"
        : cursorMode === "dot"
          ? "none"
          : cursorMode === "eraser"
            ? "pointer"
            : undefined;

  const cropRect =
    drag?.mode === "crop"
      ? {
          x: Math.min(drag.start[0], drag.current[0]),
          y: Math.min(drag.start[1], drag.current[1]),
          w: Math.abs(drag.current[0] - drag.start[0]),
          h: Math.abs(drag.current[1] - drag.start[1]),
        }
      : cropDraft;

  const marqueeRect =
    drag?.mode === "marquee"
      ? {
          x: Math.min(drag.start[0], drag.current[0]),
          y: Math.min(drag.start[1], drag.current[1]),
          w: Math.abs(drag.current[0] - drag.start[0]),
          h: Math.abs(drag.current[1] - drag.start[1]),
        }
      : null;

  const layerButtons = (ids: string[]) => {
    const single = ids.length === 1;
    return (
      <>
        <span className="text-xs font-medium text-muted-foreground">{t("gaia.schema.layers.label")}</span>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            setElements(
              single
                ? reorderGaiaSchemaElement(schema.elements, ids[0], "front")
                : reorderGaiaSchemaElements(schema.elements, new Set(ids), "front"),
            )
          }
        >
          <BringToFront className="mr-1 h-3.5 w-3.5" />
          {t("gaia.schema.layers.front")}
        </Button>
        {single ? (
          <>
            <Button size="sm" variant="outline" onClick={() => setElements(reorderGaiaSchemaElement(schema.elements, ids[0], "up"))}>
              <ArrowUp className="mr-1 h-3.5 w-3.5" />
              {t("gaia.schema.layers.up")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setElements(reorderGaiaSchemaElement(schema.elements, ids[0], "down"))}>
              <ArrowDown className="mr-1 h-3.5 w-3.5" />
              {t("gaia.schema.layers.down")}
            </Button>
          </>
        ) : null}
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            setElements(
              single
                ? reorderGaiaSchemaElement(schema.elements, ids[0], "back")
                : reorderGaiaSchemaElements(schema.elements, new Set(ids), "back"),
            )
          }
        >
          <SendToBack className="mr-1 h-3.5 w-3.5" />
          {t("gaia.schema.layers.back")}
        </Button>
      </>
    );
  };

  const rotationButtons = (element: GaiaSchemaElement) => {
    const rotation = schemaElementRotation(element);
    const setRotation = (value: number) =>
      updateElement(element.id, {
        rotation: value === 0 ? undefined : value,
      } as Partial<GaiaSchemaElement>);
    return (
      <>
        <span className="text-xs font-medium text-muted-foreground">
          {t("gaia.schema.rotate.label")} {rotation}°
        </span>
        <Button size="sm" variant="outline" onClick={() => setRotation(normalizeAngle(rotation - 15))}>
          <RotateCcw className="mr-1 h-3.5 w-3.5" />
          -15°
        </Button>
        <Button size="sm" variant="outline" onClick={() => setRotation(normalizeAngle(rotation + 15))}>
          <RotateCw className="mr-1 h-3.5 w-3.5" />
          +15°
        </Button>
        <Button size="sm" variant="ghost" disabled={rotation === 0} onClick={() => setRotation(0)}>
          {t("gaia.schema.rotate.reset")}
        </Button>
      </>
    );
  };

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
            <Button size="sm" variant="ghost" disabled={selectedIds.length === 0} onClick={deleteSelected}>
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              {t("gaia.schema.deleteElement")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={schema.elements.length === 0}
              onClick={() => {
                setElements([]);
                setSelectedIds([]);
              }}
            >
              {t("gaia.schema.clear")}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" data-testid="gaia-schema-cursors">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                variant="outline"
                aria-label={t("gaia.schema.cursorLabel")}
                data-testid="gaia-schema-cursor-select"
              >
                {React.createElement(activeCursor.icon, { className: "mr-1.5 h-3.5 w-3.5" })}
                {t("gaia.schema.cursorLabel")}
                <ChevronDown className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuRadioGroup
                value={cursorMode}
                onValueChange={(value) => setCursorMode(value as CursorMode)}
              >
                {CURSOR_OPTIONS.map((option) => (
                  <DropdownMenuRadioItem
                    key={option.value}
                    value={option.value}
                    data-testid={`gaia-schema-cursor-${option.value}`}
                  >
                    {React.createElement(option.icon, { className: "h-3.5 w-3.5" })}
                    {t(option.labelKey)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="ml-auto flex items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={() => zoomBy(0.8)} aria-label={t("gaia.schema.zoomOut")}>
              <ZoomOut className="h-3.5 w-3.5" />
            </Button>
            <span className="min-w-12 text-center text-xs tabular-nums text-muted-foreground">
              {Math.round(view.scale * 100)}%
            </span>
            <Button size="sm" variant="outline" onClick={() => zoomBy(1.25)} aria-label={t("gaia.schema.zoomIn")}>
              <ZoomIn className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setView({ scale: 1, tx: 0, ty: 0 })}>
              <Maximize className="mr-1 h-3.5 w-3.5" />
              {t("gaia.schema.resetView")}
            </Button>
            <Button
              size="sm"
              variant={snap ? "default" : "outline"}
              aria-pressed={snap}
              onClick={() => setSnap((value) => !value)}
              data-testid="gaia-schema-snap"
            >
              <Magnet className="mr-1 h-3.5 w-3.5" />
              {t("gaia.schema.snap")}
            </Button>
            <Button size="sm" variant="outline" disabled={exporting} onClick={() => void handleExport()} data-testid="gaia-schema-export">
              {exporting ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-1 h-3.5 w-3.5" />}
              {t("gaia.schema.exportPng")}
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
            onClick={() => {
              commit({ ...schema, background: { kind: "blank" } }, undefined);
              setView({ scale: 1, tx: 0, ty: 0 });
            }}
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
            <>
              <Button
                size="sm"
                variant={cropMode ? "default" : "outline"}
                onClick={() => {
                  setCropMode((value) => !value);
                  setCropDraft(null);
                  setView({ scale: 1, tx: 0, ty: 0 });
                }}
                data-testid="gaia-schema-crop"
              >
                <Crop className="mr-1 h-3.5 w-3.5" />
                {t("gaia.schema.crop.label")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  commit({ ...schema, background: { kind: "blank" } }, undefined);
                  setView({ scale: 1, tx: 0, ty: 0 });
                }}
              >
                {t("gaia.schema.removeChart")}
              </Button>
            </>
          ) : null}
        </div>

        {cropMode ? (
          <div className="flex flex-wrap items-center gap-2 rounded-md border bg-card p-2" data-testid="gaia-schema-crop-bar">
            <span className="text-xs text-muted-foreground">{t("gaia.schema.crop.hint")}</span>
            <div className="ml-auto flex items-center gap-2">
              <Button size="sm" disabled={!cropDraft} onClick={applyCrop}>
                <Check className="mr-1 h-3.5 w-3.5" />
                {t("gaia.schema.crop.apply")}
              </Button>
              <Button size="sm" variant="outline" onClick={resetCrop}>
                {t("gaia.schema.crop.reset")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setCropMode(false);
                  setCropDraft(null);
                }}
              >
                {t("gaia.schema.crop.cancel")}
              </Button>
            </div>
          </div>
        ) : null}

        <div className="rounded-lg border bg-muted/20 p-2">
          <div
            ref={viewportRef}
            className="relative mx-auto w-full overflow-hidden"
            style={{ aspectRatio: `${width} / ${height}`, maxHeight: "60vh" }}
          >
            <div
              className="relative h-full w-full"
              style={{
                transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`,
                transformOrigin: "0 0",
              }}
            >
              {isImage && src ? (
                <img
                  src={src}
                  alt={caption || t("gaia.blocks.schemaAlt")}
                  className="absolute rounded-md"
                  style={
                    cropMode
                      ? { inset: 0, width: "100%", height: "100%", objectFit: "fill" }
                      : {
                          width: `${100 / crop.w}%`,
                          height: `${100 / crop.h}%`,
                          left: `${(-crop.x / crop.w) * 100}%`,
                          top: `${(-crop.y / crop.h) * 100}%`,
                          maxWidth: "none",
                        }
                  }
                  draggable={false}
                />
              ) : null}
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="absolute inset-0 h-full w-full touch-none"
                style={{ cursor: canvasCursor }}
                role="img"
                aria-label={t("gaia.schema.canvasLabel")}
                data-testid="gaia-schema-canvas"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={() => setDrag(null)}
                onPointerLeave={() => setPointerPos(null)}
              >
                {!isImage || snap ? (
                  <>
                    <defs>
                      <pattern id={`schema-editor-grid-${gridId}`} width={width / GAIA_SCHEMA_GRID_COLS} height={height / GAIA_SCHEMA_GRID_ROWS} patternUnits="userSpaceOnUse">
                        <path
                          d={`M ${width / GAIA_SCHEMA_GRID_COLS} 0 L 0 0 0 ${height / GAIA_SCHEMA_GRID_ROWS}`}
                          fill="none"
                          stroke="currentColor"
                          strokeOpacity={isImage ? 0.08 : 0.12}
                          strokeWidth={1}
                        />
                      </pattern>
                    </defs>
                    <rect x={0} y={0} width={width} height={height} fill={`url(#schema-editor-grid-${gridId})`} />
                  </>
                ) : null}
                {!cropMode
                  ? schema.elements.map((element) => (
                      <SchemaElementShape
                        key={element.id}
                        element={element}
                        width={width}
                        height={height}
                        selected={selectedIds.includes(element.id)}
                        onPointerDown={
                          tool === "select" || cursorMode === "eraser" ? onElementPointerDown(element) : undefined
                        }
                      />
                    ))
                  : null}
                {!cropMode && draftElement ? (
                  <SchemaElementShape element={draftElement} width={width} height={height} />
                ) : null}
                {!cropMode && selected ? renderHandles(selected) : null}
                {marqueeRect ? (
                  <rect
                    x={marqueeRect.x * width}
                    y={marqueeRect.y * height}
                    width={marqueeRect.w * width}
                    height={marqueeRect.h * height}
                    fill="#0ea5e9"
                    fillOpacity={0.12}
                    stroke="#0ea5e9"
                    strokeWidth={1}
                    strokeDasharray="4 3"
                    vectorEffect="non-scaling-stroke"
                  />
                ) : null}
                {cropMode && cropRect ? (
                  <g>
                    <rect x={0} y={0} width={width} height={cropRect.y * height} fill="#000000" fillOpacity={0.45} />
                    <rect x={0} y={(cropRect.y + cropRect.h) * height} width={width} height={(1 - cropRect.y - cropRect.h) * height} fill="#000000" fillOpacity={0.45} />
                    <rect x={0} y={cropRect.y * height} width={cropRect.x * width} height={cropRect.h * height} fill="#000000" fillOpacity={0.45} />
                    <rect x={(cropRect.x + cropRect.w) * width} y={cropRect.y * height} width={(1 - cropRect.x - cropRect.w) * width} height={cropRect.h * height} fill="#000000" fillOpacity={0.45} />
                    <rect
                      x={cropRect.x * width}
                      y={cropRect.y * height}
                      width={cropRect.w * width}
                      height={cropRect.h * height}
                      fill="none"
                      stroke="#0ea5e9"
                      strokeWidth={2}
                      vectorEffect="non-scaling-stroke"
                    />
                  </g>
                ) : null}
                {!cropMode && pointerPos && cursorMode === "crosshair" ? (
                  <g pointerEvents="none">
                    <line x1={0} y1={pointerPos[1] * height} x2={width} y2={pointerPos[1] * height} stroke="#0ea5e9" strokeWidth={1} strokeOpacity={0.7} vectorEffect="non-scaling-stroke" />
                    <line x1={pointerPos[0] * width} y1={0} x2={pointerPos[0] * width} y2={height} stroke="#0ea5e9" strokeWidth={1} strokeOpacity={0.7} vectorEffect="non-scaling-stroke" />
                    <circle cx={pointerPos[0] * width} cy={pointerPos[1] * height} r={Math.max(3, width * 0.004) / view.scale} fill="none" stroke="#0ea5e9" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
                  </g>
                ) : null}
                {!cropMode && pointerPos && cursorMode === "dot" ? (
                  <circle
                    cx={pointerPos[0] * width}
                    cy={pointerPos[1] * height}
                    r={Math.max(2.5, width * 0.003) / view.scale}
                    fill="#0ea5e9"
                    stroke="#ffffff"
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                    pointerEvents="none"
                  />
                ) : null}
              </svg>
            </div>
          </div>
        </div>

        {selectedIds.length > 1 ? (
          <div className="flex flex-wrap items-center gap-2 rounded-md border bg-card p-2" data-testid="gaia-schema-properties">
            <span className="text-xs font-medium">
              {selectedIds.length} {t("gaia.schema.selected")}
            </span>
            {layerButtons(selectedIds)}
            <Button size="sm" variant="ghost" onClick={deleteSelected}>
              <Trash2 className="mr-1 h-3.5 w-3.5" />
              {t("gaia.schema.deleteElement")}
            </Button>
          </div>
        ) : selected ? (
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
            {selected.kind === "line" || selected.kind === "arrow" || selected.kind === "label" || selected.kind === "text"
              ? rotationButtons(selected)
              : null}
            {layerButtons([selected.id])}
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
