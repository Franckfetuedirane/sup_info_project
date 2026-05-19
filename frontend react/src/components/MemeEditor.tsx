import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Card } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Download, Share2, Save, ImagePlus, Type, Plus, Trash2,
  Pipette, AlignLeft, AlignCenter, AlignRight,
  ArrowUpToLine, AlignVerticalJustifyCenter, ArrowDownToLine,
  RotateCw,
} from "lucide-react";
import { api, type TextLayer, type Meme, type VAlign, type HAlign } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * MemeEditor
 * ---------------------------------------------------------------
 * Multi-layer canvas meme composer.
 *
 * Features
 *  - Multiple text layers, each with its own:
 *      text, font family, font size, fill color, stroke color, stroke width,
 *      vertical anchor (top / middle / bottom), horizontal anchor (left / center / right),
 *      and free offset via drag on the canvas.
 *  - EyeDropper API for picking colors anywhere on screen (Chrome/Edge).
 *  - Native color input fallback for all browsers.
 *  - Auto-save draft to localStorage (work-in-progress persistence).
 *  - Edit-mode: when `editingMeme` is provided, loads its base image + layers and
 *    saves via PATCH instead of POST.
 */

const FONT_FAMILIES = [
  { value: "Impact, Anton, sans-serif",      label: "Impact (classique)" },
  { value: "'Space Grotesk', sans-serif",    label: "Space Grotesk" },
  { value: "Inter, sans-serif",              label: "Inter" },
  { value: "Arial Black, sans-serif",        label: "Arial Black" },
  { value: "'Comic Sans MS', cursive",       label: "Comic Sans" },
  { value: "Georgia, serif",                 label: "Georgia" },
  { value: "'Courier New', monospace",       label: "Courier New" },
  { value: "Verdana, sans-serif",            label: "Verdana" },
];

function newLayer(partial: Partial<TextLayer> = {}): TextLayer {
  return {
    id: crypto.randomUUID(),
    text: "",
    fontFamily: FONT_FAMILIES[0].value,
    fontSize: 56,
    color: "#ffffff",
    strokeColor: "#000000",
    strokeWidth: 6,
    vAlign: "top",
    hAlign: "center",
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    ...partial,
  };
}

function normalizeLayer(layer: Partial<TextLayer>): TextLayer {
  return { ...newLayer(), ...layer, rotation: layer.rotation ?? 0 };
}

interface Props {
  /** When set, the editor loads this meme for modification and PATCH-saves on save. */
  editingMeme?: Meme | null;
  onSaved?: (meme: Meme) => void;
}

export function MemeEditor({ editingMeme, onSaved }: Props) {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [title, setTitle] = useState("");
  const [hasImage, setHasImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const { data: auth } = useQuery({
    queryKey: ["auth"],
    queryFn: () => api.me(),
  });
  const [layers, setLayers] = useState<TextLayer[]>([
    newLayer({ vAlign: "middle" }),
  ]);
  const [selectedId, setSelectedId] = useState<string>(layers[0].id);
  const selected = useMemo(() => layers.find((l) => l.id === selectedId) ?? null, [layers, selectedId]);

  // ------------------------- Load editing meme -------------------------
  useEffect(() => {
    if (!editingMeme) return;
    const url = editingMeme.base_image_url || editingMeme.image_url;
    if (!url) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imgRef.current = img;
      const canvas = canvasRef.current!;
      const maxDim = 1080;
      const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
      canvas.width = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      setHasImage(true);
      const ls = editingMeme.layers && editingMeme.layers.length
        ? editingMeme.layers
        : [
            newLayer({ text: editingMeme.top_text ?? "", vAlign: "top" }),
            newLayer({ text: editingMeme.bottom_text ?? "", vAlign: "bottom" }),
          ].filter((l) => l.text);
      if (ls.length) {
        const normalized = ls.map(normalizeLayer);
        setLayers(normalized);
        setSelectedId(normalized[0].id);
      }
      setTitle(editingMeme.title || "");
    };
    img.src = url;
  }, [editingMeme]);

  // ------------------------- Draft auto-save -------------------------
  useEffect(() => {
    if (editingMeme) return; // do not overwrite a draft while editing an existing meme
    const t = setTimeout(() => {
      api.saveDraft({ title, layers });
    }, 400);
    return () => clearTimeout(t);
  }, [title, layers, editingMeme]);

  useEffect(() => {
    if (editingMeme) return;
    const draft = api.readDraft<{ title?: string; layers?: TextLayer[] }>();
    if (draft?.layers?.length) {
      const normalized = draft.layers.map(normalizeLayer);
      setLayers(normalized);
      setSelectedId(normalized[0].id);
      if (draft.title) setTitle(draft.title);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ------------------------- Drawing -------------------------
  const computeLayerPosition = (canvas: HTMLCanvasElement, layer: TextLayer) => {
    const W = canvas.width;
    const H = canvas.height;
    const margin = 30;
    let x = W / 2;
    let y = H / 2;
    if (layer.hAlign === "left") x = margin;
    else if (layer.hAlign === "right") x = W - margin;
    if (layer.vAlign === "top") y = margin + layer.fontSize;
    else if (layer.vAlign === "bottom") y = H - margin;
    return { x: x + layer.offsetX, y: y + layer.offsetY };
  };

  const prepareTextContext = (ctx: CanvasRenderingContext2D, layer: TextLayer) => {
    ctx.font = `900 ${layer.fontSize}px ${layer.fontFamily}`;
    ctx.textAlign = layer.hAlign === "left" ? "left" : layer.hAlign === "right" ? "right" : "center";
    ctx.textBaseline =
      layer.vAlign === "top" ? "alphabetic" : layer.vAlign === "bottom" ? "alphabetic" : "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(1, layer.strokeWidth);
    ctx.strokeStyle = layer.strokeColor;
    ctx.fillStyle = layer.color;
  };

  /** Computes text bounds in local layer coordinates so drag and rotation share one geometry model. */
  const getLayerMetrics = (ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, layer: TextLayer) => {
    prepareTextContext(ctx, layer);
    const text = layer.text.toUpperCase();
    const lines = wrap(ctx, text, canvas.width - 40);
    const widths = lines.map((line) => ctx.measureText(line).width);
    const tw = Math.max(...widths, 10);
    const lh = layer.fontSize + 6;
    const th = lines.length * lh;
    const startY = layer.vAlign === "bottom" ? -(lines.length - 1) * lh : 0;
    let bx = 0;
    if (layer.hAlign === "center") bx = -tw / 2;
    else if (layer.hAlign === "right") bx = -tw;
    let by = startY - layer.fontSize;
    if (layer.vAlign === "middle") by = startY - layer.fontSize / 2;
    return { lines, lh, tw, th, startY, bx, by };
  };

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    if (img) {
      const ratio = Math.min(W / img.width, H / img.height);
      const w = img.width * ratio;
      const h = img.height * ratio;
      ctx.fillStyle = "#0b1224";
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    } else {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "#1e3a8a");
      g.addColorStop(1, "#3b82f6");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "600 28px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Téléchargez une image pour commencer", W / 2, H / 2);
    }

    for (const layer of layers) {
      if (!layer.text) continue;
      drawLayer(ctx, canvas, layer, layer.id === selectedId);
    }
  }, [layers, selectedId]);

  useEffect(() => { draw(); }, [draw]);

  function drawLayer(
    ctx: CanvasRenderingContext2D,
    canvas: HTMLCanvasElement,
    layer: TextLayer,
    isSelected: boolean,
  ) {
    const { x, y } = computeLayerPosition(canvas, layer);
    const metrics = getLayerMetrics(ctx, canvas, layer);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((layer.rotation ?? 0) * Math.PI) / 180);
    prepareTextContext(ctx, layer);

    metrics.lines.forEach((line, i) => {
      const yy = metrics.startY + i * metrics.lh;
      if (layer.strokeWidth > 0) ctx.strokeText(line, 0, yy);
      ctx.fillText(line, 0, yy);
    });

    if (isSelected) {
      ctx.strokeStyle = "rgba(59,130,246,0.9)";
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2;
      ctx.strokeRect(metrics.bx - 8, metrics.by - 4, metrics.tw + 16, metrics.th + 8);
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(0, metrics.by - 4);
      ctx.lineTo(0, metrics.by - 28);
      ctx.stroke();
      ctx.fillStyle = "#3b82f6";
      ctx.beginPath();
      ctx.arc(0, metrics.by - 32, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ------------------------- Drag on canvas -------------------------
  const dragRef = useRef<
    | { mode: "move"; id: string; startX: number; startY: number; baseX: number; baseY: number }
    | { mode: "rotate"; id: string; centerX: number; centerY: number }
    | null
  >(null);

  const canvasToInternal = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current!;
    const rect = c.getBoundingClientRect();
    const sx = c.width / rect.width;
    const sy = c.height / rect.height;
    return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
  };

  const toLocalPoint = (px: number, py: number, x: number, y: number, rotation: number) => {
    const dx = px - x;
    const dy = py - y;
    const angle = (-rotation * Math.PI) / 180;
    return {
      x: dx * Math.cos(angle) - dy * Math.sin(angle),
      y: dx * Math.sin(angle) + dy * Math.cos(angle),
    };
  };

  const normalizeAngle = (angle: number) => ((((angle + 180) % 360) + 360) % 360) - 180;

  /** Finds whether the pointer targets a text layer body or its rotation handle. */
  const hitTest = (px: number, py: number): { layer: TextLayer; mode: "move" | "rotate" } | null => {
    const c = canvasRef.current;
    if (!c) return null;
    const ctx = c.getContext("2d")!;
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i];
      if (!l.text) continue;
      const { x, y } = computeLayerPosition(c, l);
      const p = toLocalPoint(px, py, x, y, l.rotation ?? 0);
      const metrics = getLayerMetrics(ctx, c, l);
      const handleY = metrics.by - 32;
      const handleHit = Math.hypot(p.x, p.y - handleY) <= 13;
      if (handleHit) return { layer: l, mode: "rotate" };
      if (
        p.x >= metrics.bx - 8 &&
        p.x <= metrics.bx + metrics.tw + 8 &&
        p.y >= metrics.by - 4 &&
        p.y <= metrics.by + metrics.th + 8
      ) {
        return { layer: l, mode: "move" };
      }
    }
    return null;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = canvasToInternal(e);
    const hit = hitTest(x, y);
    if (!hit) return;
    setSelectedId(hit.layer.id);
    const position = computeLayerPosition(canvasRef.current!, hit.layer);
    dragRef.current = hit.mode === "rotate"
      ? { mode: "rotate", id: hit.layer.id, centerX: position.x, centerY: position.y }
      : { mode: "move", id: hit.layer.id, startX: x, startY: y, baseX: hit.layer.offsetX, baseY: hit.layer.offsetY };
    (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const { x, y } = canvasToInternal(e);
    const d = dragRef.current;
    if (d.mode === "rotate") {
      const degrees = normalizeAngle((Math.atan2(y - d.centerY, x - d.centerX) * 180) / Math.PI + 90);
      setLayers((ls) => ls.map((l) => (l.id === d.id ? { ...l, rotation: Math.round(degrees) } : l)));
      return;
    }
    const dx = x - d.startX;
    const dy = y - d.startY;
    setLayers((ls) => ls.map((l) => (l.id === d.id ? { ...l, offsetX: d.baseX + dx, offsetY: d.baseY + dy } : l)));
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = null;
    try { (e.target as HTMLCanvasElement).releasePointerCapture(e.pointerId); } catch { /* noop */ }
  };

  // ------------------------- File / export -------------------------
  const handleFile = (file: File) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      const canvas = canvasRef.current!;
      const maxDim = 1080;
      const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
      canvas.width = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      setHasImage(true);
      draw();
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const exportComposite = (): Promise<Blob> =>
    new Promise((resolve, reject) => {
      const canvas = canvasRef.current;
      if (!canvas) return reject(new Error("Canvas indisponible"));
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Contexte indisponible"));
      // Redraw without the selection overlay synchronously
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const img = imgRef.current;
      if (img) {
        const ratio = Math.min(canvas.width / img.width, canvas.height / img.height);
        const w = img.width * ratio;
        const h = img.height * ratio;
        ctx.fillStyle = "#0b1224";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      }
      for (const layer of layers) {
        if (!layer.text) continue;
        drawLayer(ctx, canvas, layer, false);
      }
      canvas.toBlob(
        (b) => {
          // Restore selection visuals
          draw();
          b ? resolve(b) : reject(new Error("Échec de l'export"));
        },
        "image/png",
        0.95,
      );
    });

  const exportBaseImage = (): Promise<Blob> =>
    new Promise((resolve, reject) => {
      const img = imgRef.current;
      const canvas = canvasRef.current;
      if (!img || !canvas) return reject(new Error("Aucune image"));
      const tmp = document.createElement("canvas");
      tmp.width = canvas.width;
      tmp.height = canvas.height;
      const ctx = tmp.getContext("2d")!;
      const ratio = Math.min(tmp.width / img.width, tmp.height / img.height);
      const w = img.width * ratio;
      const h = img.height * ratio;
      ctx.fillStyle = "#0b1224";
      ctx.fillRect(0, 0, tmp.width, tmp.height);
      ctx.drawImage(img, (tmp.width - w) / 2, (tmp.height - h) / 2, w, h);
      tmp.toBlob((b) => (b ? resolve(b) : reject(new Error("Échec"))), "image/png", 0.95);
    });

  const handleDownload = async () => {
    const blob = await exportComposite();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(title || "meme").replace(/\s+/g, "-")}.png`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Mème téléchargé !");
  };

  const handleShare = async () => {
    try {
      const blob = await exportComposite();
      const file = new File([blob], "meme.png", { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: title || "Mon mème", text: "Créé avec memesGen" });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.success("Lien copié");
      }
    } catch {
      toast.error("Partage annulé");
    }
  };

  /** Publishes immediately when authenticated, otherwise stores the rendered image until login completes. */
  const handleSave = async () => {
    try {
      setSaving(true);
      const [composite, base] = await Promise.all([exportComposite(), exportBaseImage()]);
      const payload = {
        title: title || `Mème ${new Date().toLocaleDateString("fr-FR")}`,
        top_text: "",
        bottom_text: "",
        image: composite,
        base_image: base,
        layers,
      };

      if (!auth?.authenticated) {
        await api.savePendingPublish(payload);
        toast.message("Connectez-vous pour publier ce meme.");
        navigate({ to: "/auth" });
        return;
      }

      const meme = editingMeme
        ? await api.updateMeme(editingMeme.id, payload)
        : await api.createMeme(payload);
      toast.success(editingMeme ? "Mème mis à jour" : "Sauvegardé dans la galerie");
      if (!editingMeme) api.clearDraft();
      onSaved?.(meme);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  // ------------------------- Layer mutators -------------------------
  const updateSelected = (patch: Partial<TextLayer>) =>
    setLayers((ls) => ls.map((l) => (l.id === selectedId ? { ...l, ...patch } : l)));
  const addLayer = () => {
    const l = newLayer({ vAlign: "middle" });
    setLayers((ls) => [...ls, l]);
    setSelectedId(l.id);
  };
  const removeSelected = () => {
    setLayers((ls) => {
      const filtered = ls.filter((l) => l.id !== selectedId);
      if (filtered.length) setSelectedId(filtered[0].id);
      return filtered;
    });
  };

  // ------------------------- Eyedropper -------------------------
  const pickColorWithEyedropper = async (target: "color" | "strokeColor") => {
    const w = window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } };
    if (!w.EyeDropper) {
      toast.error("Pipette indisponible — utilisez Chrome/Edge ou le sélecteur de couleur.");
      return;
    }
    try {
      const ed = new w.EyeDropper();
      const result = await ed.open();
      updateSelected({ [target]: result.sRGBHex } as Partial<TextLayer>);
    } catch { /* user cancelled */ }
  };

  // ------------------------- Render -------------------------
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      {/* Canvas preview */}
      <Card className="overflow-hidden border-border/60 bg-gradient-card p-4 shadow-card">
        <div className="rounded-lg bg-[#0b1224] p-2">
          <canvas
            ref={canvasRef}
            width={800}
            height={800}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="mx-auto block h-auto w-full max-w-full cursor-move touch-none rounded-md"
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="gap-2">
            <ImagePlus className="h-4 w-4" />
            {hasImage ? "Changer l'image" : "Importer une image"}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
          <Button variant="secondary" onClick={handleDownload} className="gap-2" disabled={!hasImage}>
            <Download className="h-4 w-4" /> Télécharger
          </Button>
          <Button variant="secondary" onClick={handleShare} className="gap-2" disabled={!hasImage}>
            <Share2 className="h-4 w-4" /> Partager
          </Button>
          <Button onClick={handleSave} disabled={!hasImage || saving} className="gap-2 ml-auto">
            <Save className="h-4 w-4" />
            {saving ? "Sauvegarde…" : editingMeme ? "Enregistrer" : "Sauvegarder"}
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Astuce : cliquez sur un texte dans l'image et faites-le glisser pour l'ajuster au pixel près.
        </p>
      </Card>

      {/* Controls */}
      <Card className="space-y-5 border-border/60 p-5 shadow-card">
        {/* Title */}
        <div className="space-y-2">
          <Label htmlFor="title" className="text-xs uppercase tracking-wider text-muted-foreground">
            Titre du mème
          </Label>
          <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Mon meilleur mème" />
        </div>

        {/* Layers list */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Calques de texte</Label>
            <Button size="sm" variant="outline" className="gap-1.5 h-7 px-2 text-xs" onClick={addLayer}>
              <Plus className="h-3.5 w-3.5" /> Ajouter un texte
            </Button>
          </div>
          <div className="space-y-1.5 max-h-40 overflow-auto pr-1">
            {layers.map((l) => (
              <button
                key={l.id}
                onClick={() => setSelectedId(l.id)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors",
                  l.id === selectedId
                    ? "border-primary/60 bg-primary/10"
                    : "border-border/60 hover:bg-secondary/60",
                )}
              >
                <Type className="h-3 w-3 shrink-0 text-muted-foreground" />
                <span className="truncate flex-1">{l.text || "(vide)"}</span>
                <span className="text-[10px] uppercase text-muted-foreground">
                  {l.vAlign[0]}/{l.hAlign[0]}
                </span>
              </button>
            ))}
          </div>
        </div>

        {selected && (
          <>
            {/* Text */}
            <div className="space-y-2">
              <Label htmlFor="text" className="text-xs uppercase tracking-wider text-muted-foreground">
                Texte
              </Label>
              <Input
                id="text"
                value={selected.text}
                onChange={(e) => updateSelected({ text: e.target.value })}
                placeholder="Votre texte…"
              />
            </div>

            {/* Position */}
            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">Position</Label>
              <div className="grid grid-cols-2 gap-2">
                <Select value={selected.vAlign} onValueChange={(v) => updateSelected({ vAlign: v as VAlign, offsetY: 0 })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="top"><span className="flex items-center gap-2"><ArrowUpToLine className="h-3.5 w-3.5" /> Haut</span></SelectItem>
                    <SelectItem value="middle"><span className="flex items-center gap-2"><AlignVerticalJustifyCenter className="h-3.5 w-3.5" /> Milieu</span></SelectItem>
                    <SelectItem value="bottom"><span className="flex items-center gap-2"><ArrowDownToLine className="h-3.5 w-3.5" /> Bas</span></SelectItem>
                  </SelectContent>
                </Select>
                <Select value={selected.hAlign} onValueChange={(v) => updateSelected({ hAlign: v as HAlign, offsetX: 0 })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="left"><span className="flex items-center gap-2"><AlignLeft className="h-3.5 w-3.5" /> Gauche</span></SelectItem>
                    <SelectItem value="center"><span className="flex items-center gap-2"><AlignCenter className="h-3.5 w-3.5" /> Centre</span></SelectItem>
                    <SelectItem value="right"><span className="flex items-center gap-2"><AlignRight className="h-3.5 w-3.5" /> Droite</span></SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Font */}
            <div className="space-y-2">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">Police</Label>
              <Select value={selected.fontFamily} onValueChange={(v) => updateSelected({ fontFamily: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FONT_FAMILIES.map((f) => (
                    <SelectItem key={f.value} value={f.value}>
                      <span style={{ fontFamily: f.value }}>{f.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Font size */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">Taille</Label>
                <span className="text-sm font-medium tabular-nums">{selected.fontSize}px</span>
              </div>
              <Slider
                value={[selected.fontSize]} min={16} max={160} step={2}
                onValueChange={(v) => updateSelected({ fontSize: v[0] })}
              />
            </div>

            {/* Colors */}
            <ColorRow
              label="Couleur du texte"
              value={selected.color}
              onChange={(c) => updateSelected({ color: c })}
              onPick={() => pickColorWithEyedropper("color")}
            />
            <ColorRow
              label="Couleur du cadre"
              value={selected.strokeColor}
              onChange={(c) => updateSelected({ strokeColor: c })}
              onPick={() => pickColorWithEyedropper("strokeColor")}
            />

            {/* Stroke width */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs uppercase tracking-wider text-muted-foreground">Épaisseur du cadre</Label>
                <span className="text-sm font-medium tabular-nums">{selected.strokeWidth}px</span>
              </div>
              <Slider
                value={[selected.strokeWidth]} min={0} max={20} step={1}
                onValueChange={(v) => updateSelected({ strokeWidth: v[0] })}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-muted-foreground">
                  <RotateCw className="h-3.5 w-3.5" /> Rotation
                </Label>
                <span className="text-sm font-medium tabular-nums">{selected.rotation ?? 0} deg</span>
              </div>
              <Slider
                value={[selected.rotation ?? 0]} min={-180} max={180} step={1}
                onValueChange={(v) => updateSelected({ rotation: v[0] })}
              />
            </div>

            <div className="flex gap-2">
              <Button variant="ghost" size="sm" className="gap-1.5 text-destructive hover:text-destructive" onClick={removeSelected}>
                <Trash2 className="h-3.5 w-3.5" /> Supprimer ce calque
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

// ------------------------- Sub-components -------------------------

function ColorRow({
  label, value, onChange, onPick,
}: { label: string; value: string; onChange: (c: string) => void; onPick: () => void }) {
  return (
    <div className="space-y-2">
      <Label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</Label>
      <div className="flex items-center gap-2">
        <label
          className="relative h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-md border border-border shadow-soft"
          style={{ backgroundColor: value }}
          title="Choisir une couleur"
        >
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 font-mono text-xs"
        />
        <Button
          type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0"
          onClick={onPick} title="Pipette (sélectionner une couleur à l'écran)"
        >
          <Pipette className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

// ------------------------- Helpers -------------------------

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}
