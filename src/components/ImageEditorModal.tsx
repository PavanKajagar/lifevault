import React, { useEffect, useRef, useState } from 'react';
import { Crop, Download, FlipHorizontal, RotateCcw, RotateCw, Save, X, ZoomIn, ZoomOut } from 'lucide-react';

interface Props {
  imageUrl: string;
  fileName: string;
  onClose: () => void;
  onSaveNewVersion: (blob: Blob, note: string) => Promise<void>;
}

export const ImageEditorModal: React.FC<Props> = ({
  imageUrl,
  fileName,
  onClose,
  onSaveNewVersion,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [zoom, setZoom] = useState(1);
  const [cropMode, setCropMode] = useState(false);
  const [cropBox, setCropBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      setLoaded(true);
    };
    img.src = imageUrl;
  }, [imageUrl]);

  useEffect(() => {
    if (!loaded || !imgRef.current || !canvasRef.current) return;
    const img = imgRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rad = (rotation * Math.PI) / 180;
    const swap = Math.abs(rotation % 180) === 90;
    const targetW = swap ? img.naturalHeight : img.naturalWidth;
    const targetH = swap ? img.naturalWidth : img.naturalHeight;

    canvas.width = targetW;
    canvas.height = targetH;
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
    ctx.save();
    ctx.translate(targetW / 2, targetH / 2);
    ctx.rotate(rad);
    ctx.scale(flipH ? -1 : 1, 1);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();
  }, [loaded, rotation, flipH, brightness, contrast]);

  const buildOutputBlob = async (): Promise<Blob> => {
    const canvas = canvasRef.current!;
    let outCanvas = canvas;
    if (cropBox && cropBox.w > 10 && cropBox.h > 10) {
      const c = document.createElement('canvas');
      c.width = Math.round(cropBox.w);
      c.height = Math.round(cropBox.h);
      const ctx = c.getContext('2d')!;
      ctx.drawImage(canvas, cropBox.x, cropBox.y, cropBox.w, cropBox.h, 0, 0, c.width, c.height);
      outCanvas = c;
    }
    return new Promise((resolve, reject) => {
      outCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Failed to render edited image.'))),
        'image/png'
      );
    });
  };

  const applyPresetCrop = (ratio: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cw = canvas.width;
    const ch = canvas.height;
    let w = cw * 0.85;
    let h = w / ratio;
    if (h > ch * 0.85) {
      h = ch * 0.85;
      w = h * ratio;
    }
    setCropBox({ x: (cw - w) / 2, y: (ch - h) / 2, w, h });
    setCropMode(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const blob = await buildOutputBlob();
      await onSaveNewVersion(blob, `Edited in Image Studio (rot ${rotation}°, contrast ${contrast}%)`);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async () => {
    const blob = await buildOutputBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `edited_${fileName.replace(/\.[^.]+$/, '')}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-navy-950/75 p-3 backdrop-blur-sm">
      <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-navy-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h3 className="text-base font-semibold">Image Studio</h3>
            <p className="text-xs text-slate-400">Rotate, crop, enhance scans & signatures — {fileName}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-navy-850 px-4 py-2.5 text-xs">
          <button onClick={() => setRotation((r) => (r - 90 + 360) % 360)} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1.5 hover:bg-slate-700">
            <RotateCcw className="h-3.5 w-3.5" /> Rotate Left
          </button>
          <button onClick={() => setRotation((r) => (r + 90) % 360)} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1.5 hover:bg-slate-700">
            <RotateCw className="h-3.5 w-3.5" /> Rotate Right
          </button>
          <button onClick={() => setFlipH((f) => !f)} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1.5 hover:bg-slate-700">
            <FlipHorizontal className="h-3.5 w-3.5" /> Flip
          </button>
          <button onClick={() => setZoom((z) => Math.max(0.4, z - 0.15))} className="rounded-lg bg-slate-800 p-1.5 hover:bg-slate-700" title="Zoom out">
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono text-slate-300">{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom((z) => Math.min(2.5, z + 0.15))} className="rounded-lg bg-slate-800 p-1.5 hover:bg-slate-700" title="Zoom in">
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <div className="mx-1 h-5 w-px bg-slate-700" />
          <button onClick={() => applyPresetCrop(3.5 / 4.5)} className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 hover:bg-slate-700">
            <Crop className="h-3.5 w-3.5" /> Passport 3.5:4.5
          </button>
          <button onClick={() => applyPresetCrop(3 / 1)} className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 hover:bg-slate-700">
            <Crop className="h-3.5 w-3.5" /> Signature 3:1
          </button>
          <button onClick={() => applyPresetCrop(1)} className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 hover:bg-slate-700">
            <Crop className="h-3.5 w-3.5" /> Square 1:1
          </button>
          {cropMode && (
            <button onClick={() => { setCropMode(false); setCropBox(null); }} className="rounded-lg bg-rose-900/50 px-2.5 py-1.5 text-rose-200 hover:bg-rose-800/60">
              Clear Crop
            </button>
          )}
        </div>

        <div className="relative flex flex-1 items-center justify-center overflow-auto bg-[#040B16] p-6">
          <div className="relative inline-block origin-center transition-transform" style={{ transform: `scale(${zoom})` }}>
            <canvas ref={canvasRef} className="max-h-[58vh] max-w-full rounded-lg shadow-2xl" />
            {cropMode && cropBox && canvasRef.current && (
              <div
                className="pointer-events-none absolute border-2 border-dashed border-teal-400 bg-teal-400/10"
                style={{
                  left: `${(cropBox.x / canvasRef.current.width) * 100}%`,
                  top: `${(cropBox.y / canvasRef.current.height) * 100}%`,
                  width: `${(cropBox.w / canvasRef.current.width) * 100}%`,
                  height: `${(cropBox.h / canvasRef.current.height) * 100}%`,
                }}
              />
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 bg-navy-850 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <label className="flex items-center gap-2">
              <span className="text-slate-400">Brightness</span>
              <input type="range" min={60} max={160} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="accent-teal-400" />
              <span className="w-8 font-mono">{brightness}%</span>
            </label>
            <label className="flex items-center gap-2">
              <span className="text-slate-400">Contrast</span>
              <input type="range" min={60} max={200} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="accent-teal-400" />
              <span className="w-8 font-mono">{contrast}%</span>
            </label>
            <button onClick={() => { setBrightness(115); setContrast(145); }} className="rounded-lg border border-teal-500/40 px-2.5 py-1 text-teal-300 hover:bg-teal-900/40">
              Enhance Scan
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleDownload} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3.5 py-2 text-sm font-medium hover:bg-slate-800">
              <Download className="h-4 w-4" /> Download PNG
            </button>
            <button onClick={handleSave} disabled={saving} className="vault-btn-primary">
              <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save as New Version'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
