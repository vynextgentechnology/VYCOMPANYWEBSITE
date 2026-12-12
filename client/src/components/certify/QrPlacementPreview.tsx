import { useEffect, useRef, useState } from "react";
import type { QrPlacementConfig } from "@shared/schema";
import {
  getDefaultQrPlacement,
  renderPdfPageToDataUrl,
  type ExtractedCertificateRow,
} from "@/lib/certify/pdfExtractor";
import { generateQrDataUrl } from "@/lib/certify/pdfStamper";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RotateCcw, Move, CopyCheck, ChevronLeft, ChevronRight } from "lucide-react";

interface QrPlacementPreviewProps {
  pdfBytes: ArrayBuffer;
  rows: ExtractedCertificateRow[];
  selectedPage: number;
  onSelectPage: (page: number) => void;
  applyToAllPages: boolean;
  onToggleApplyToAll: (val: boolean) => void;
  onUpdatePlacement: (pageNumber: number, placement: QrPlacementConfig) => void;
  onApplyPlacementToAll: (placement: QrPlacementConfig) => void;
}

const MM_TO_PT = 72 / 25.4;

export function QrPlacementPreview({
  pdfBytes,
  rows,
  selectedPage,
  onSelectPage,
  applyToAllPages,
  onToggleApplyToAll,
  onUpdatePlacement,
  onApplyPlacementToAll,
}: QrPlacementPreviewProps) {
  const currentRow = rows.find((r) => r.pageNumber === selectedPage) || rows[0];
  const placement =
    currentRow?.placement ||
    getDefaultQrPlacement(currentRow?.pageWidth || 842, currentRow?.pageHeight || 595);

  const [pageImage, setPageImage] = useState<{
    dataUrl: string;
    pdfWidth: number;
    pdfHeight: number;
  } | null>(null);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string>("");
  const [rendering, setRendering] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    startClientX: number;
    startClientY: number;
    startPdfX: number;
    startPdfY: number;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setRendering(true);
    renderPdfPageToDataUrl(pdfBytes, selectedPage, 1.4)
      .then((res) => {
        if (!cancelled) {
          setPageImage({
            dataUrl: res.dataUrl,
            pdfWidth: res.pdfWidth,
            pdfHeight: res.pdfHeight,
          });
        }
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pdfBytes, selectedPage]);

  useEffect(() => {
    const sampleUrl =
      currentRow?.verificationUrl ||
      "https://vynextgentechnology.in/verify/SAMPLE_VERIFICATION_TOKEN";
    generateQrDataUrl(sampleUrl, 256).then(setQrPreviewUrl);
  }, [currentRow?.verificationUrl]);

  const commitPlacement = (next: QrPlacementConfig) => {
    if (applyToAllPages) {
      onApplyPlacementToAll(next);
    } else {
      onUpdatePlacement(selectedPage, next);
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPdfX: placement.x,
      startPdfY: placement.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !containerRef.current || !pageImage) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scaleX = pageImage.pdfWidth / rect.width;
    const scaleY = pageImage.pdfHeight / rect.height;

    const dxPdf = (e.clientX - dragRef.current.startClientX) * scaleX;
    // PDF Y increases upward, screen Y increases downward
    const dyPdf = -(e.clientY - dragRef.current.startClientY) * scaleY;

    const nextX = Math.round(
      Math.max(0, Math.min(pageImage.pdfWidth - placement.size, dragRef.current.startPdfX + dxPdf))
    );
    const nextY = Math.round(
      Math.max(20, Math.min(pageImage.pdfHeight - placement.size, dragRef.current.startPdfY + dyPdf))
    );

    commitPlacement({
      ...placement,
      x: nextX,
      y: nextY,
      pageWidth: pageImage.pdfWidth,
      pageHeight: pageImage.pdfHeight,
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const pdfW = pageImage?.pdfWidth || currentRow?.pageWidth || 842;
  const pdfH = pageImage?.pdfHeight || currentRow?.pageHeight || 595;

  // Convert PDF bottom-left coordinates to CSS percentage top-left
  const leftPct = (placement.x / pdfW) * 100;
  const topPct = ((pdfH - placement.y - placement.size) / pdfH) * 100;
  const widthPct = (placement.size / pdfW) * 100;
  const heightPct = (placement.size / pdfH) * 100;

  const sizeMm = Math.round(placement.size / MM_TO_PT);
  const displayStudentId = currentRow?.publicStudentId || "VY-STU-2026-000001";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Interactive PDF Canvas Preview */}
      <div className="lg:col-span-8 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/80 border border-slate-800 rounded-xl px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Move className="w-4 h-4 text-cyan-400" />
            <span>
              Drag the QR code directly on Page {selectedPage} ({Math.round(pdfW)} × {Math.round(pdfH)} pt)
            </span>
          </div>
          {rows.length > 1 && (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 border-slate-700 bg-slate-950 text-slate-200"
                disabled={selectedPage <= 1}
                onClick={() => onSelectPage(selectedPage - 1)}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <span className="text-xs font-mono text-slate-300 px-2">
                Page {selectedPage} / {rows.length}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 border-slate-700 bg-slate-950 text-slate-200"
                disabled={selectedPage >= rows.length}
                onClick={() => onSelectPage(selectedPage + 1)}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </div>

        <div
          ref={containerRef}
          className="relative w-full overflow-hidden rounded-xl border border-slate-700 bg-slate-950 shadow-2xl select-none"
          style={{ aspectRatio: `${pdfW} / ${pdfH}` }}
        >
          {pageImage && (
            <img
              src={pageImage.dataUrl}
              alt={`Certificate Page ${selectedPage}`}
              className="w-full h-full object-contain pointer-events-none"
              draggable={false}
            />
          )}
          {rendering && (
            <div className="absolute inset-0 bg-slate-950/60 flex items-center justify-center text-xs font-mono text-cyan-400">
              Rendering PDF page...
            </div>
          )}

          {/* Draggable QR + Student ID Overlay */}
          {pageImage && (
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${widthPct}%`,
                touchAction: "none",
              }}
              className="absolute cursor-grab active:cursor-grabbing group touch-none"
              title="Drag to reposition QR code & Student ID"
            >
              <div
                style={{ aspectRatio: "1 / 1", width: "100%" }}
                className="bg-white p-[3%] ring-2 ring-cyan-400 shadow-lg rounded-[2px]"
              >
                {qrPreviewUrl && (
                  <img
                    src={qrPreviewUrl}
                    alt="QR Preview"
                    className="w-full h-full object-contain pointer-events-none"
                    draggable={false}
                  />
                )}
              </div>
              <div
                style={{
                  textAlign: placement.align,
                  fontSize: `${Math.max(8, placement.fontSize * 0.9)}px`,
                }}
                className="mt-0.5 font-bold text-slate-900 bg-white/85 px-1 rounded leading-tight whitespace-nowrap"
              >
                {displayStudentId}
                {placement.showCaption && (
                  <div className="text-[0.8em] font-medium text-slate-600">
                    {placement.captionText || "Scan to Verify"}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Placement Controls */}
      <div className="lg:col-span-4 bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-white">QR Placement Controls</h4>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs text-cyan-400 hover:text-cyan-300"
            onClick={() => commitPlacement(getDefaultQrPlacement(pdfW, pdfH))}
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1" />
            Default
          </Button>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-slate-950/70 border border-slate-800 p-2.5">
          <div className="flex items-center gap-2">
            <CopyCheck className="w-4 h-4 text-cyan-400" />
            <Label htmlFor="apply-all-pages" className="text-xs text-slate-200 cursor-pointer">
              Apply same placement to all pages
            </Label>
          </div>
          <Switch
            id="apply-all-pages"
            checked={applyToAllPages}
            onCheckedChange={onToggleApplyToAll}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs text-slate-400">QR X (pt)</Label>
            <Input
              type="number"
              min={0}
              max={Math.round(pdfW)}
              value={Math.round(placement.x)}
              onChange={(e) =>
                commitPlacement({ ...placement, x: Number(e.target.value) || 0 })
              }
              className="mt-1 h-8 bg-slate-950 border-slate-700 text-white text-xs"
            />
          </div>
          <div>
            <Label className="text-xs text-slate-400">QR Y (pt)</Label>
            <Input
              type="number"
              min={20}
              max={Math.round(pdfH)}
              value={Math.round(placement.y)}
              onChange={(e) =>
                commitPlacement({ ...placement, y: Number(e.target.value) || 20 })
              }
              className="mt-1 h-8 bg-slate-950 border-slate-700 text-white text-xs"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <Label className="text-xs text-slate-400">QR Size (default 25 mm)</Label>
            <span className="text-xs font-mono text-cyan-400">
              {sizeMm} mm ({Math.round(placement.size)} pt)
            </span>
          </div>
          <input
            type="range"
            min={42}
            max={160}
            value={Math.round(placement.size)}
            onChange={(e) =>
              commitPlacement({ ...placement, size: Number(e.target.value) })
            }
            className="w-full mt-1.5 accent-cyan-400"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs text-slate-400">ID Font Size (pt)</Label>
            <Input
              type="number"
              min={5}
              max={20}
              step={0.5}
              value={placement.fontSize}
              onChange={(e) =>
                commitPlacement({ ...placement, fontSize: Number(e.target.value) || 8 })
              }
              className="mt-1 h-8 bg-slate-950 border-slate-700 text-white text-xs"
            />
          </div>
          <div>
            <Label className="text-xs text-slate-400">ID Alignment</Label>
            <Select
              value={placement.align}
              onValueChange={(val: "left" | "center" | "right") =>
                commitPlacement({ ...placement, align: val })
              }
            >
              <SelectTrigger className="mt-1 h-8 bg-slate-950 border-slate-700 text-white text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="left">Left</SelectItem>
                <SelectItem value="center">Center</SelectItem>
                <SelectItem value="right">Right</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2 pt-1 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <Label htmlFor="show-caption" className="text-xs text-slate-300 cursor-pointer">
              Show &ldquo;Scan to Verify&rdquo; caption
            </Label>
            <Switch
              id="show-caption"
              checked={placement.showCaption}
              onCheckedChange={(checked) =>
                commitPlacement({ ...placement, showCaption: checked })
              }
            />
          </div>
          {placement.showCaption && (
            <Input
              value={placement.captionText}
              maxLength={40}
              onChange={(e) =>
                commitPlacement({ ...placement, captionText: e.target.value })
              }
              placeholder="Scan to Verify"
              className="h-8 bg-slate-950 border-slate-700 text-white text-xs"
            />
          )}
        </div>
      </div>
    </div>
  );
}
