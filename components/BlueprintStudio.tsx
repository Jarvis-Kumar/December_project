import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Compass,
  Upload,
  Layers,
  Download,
  Printer,
  Trash2,
  ArrowUp,
  ArrowDown,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Columns2,
  Maximize2,
  Save,
  FolderOpen,
  Coins,
  Plus,
  RefreshCw,
  FileImage,
  Ruler,
  Grid3X3,
} from 'lucide-react';
import { Asset, OnNavigateType, PreloadedAssetState, User } from '../types';
import { authFetch } from '../utils/auth';
import {
  BLUEPRINT_DISCIPLINES,
  BLUEPRINT_THEMES,
  BLUEPRINT_TOKENS_PER_PAGE,
  type BlueprintDiscipline,
  type BlueprintPageAnalysis,
  type BlueprintPageItem,
  type BlueprintProjectRecord,
  type BlueprintTheme,
} from '../services/blueprintTypes';
import { useToast } from './ui/Toast';

interface BlueprintStudioProps {
  user: User | null;
  onNavigate: OnNavigateType;
  requireSignIn: () => boolean;
  userTokens: number;
  hasTokens: (amount: number) => boolean;
  deductTokens: (amount: number, description?: string) => boolean;
  onMediaGenerated: (name: string, type: Asset['type'], size: number, url: string) => void;
  preloadedAssetState?: PreloadedAssetState | null;
}

function readFileAsDataUrl(file: File): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Failed to read file ${file.name}`));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => resolve({ dataUrl, width: img.naturalWidth || 1200, height: img.naturalHeight || 900 });
      img.onerror = () => reject(new Error(`Invalid image file ${file.name}`));
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Deterministic High-Resolution CAD Cyanotype & Sobel Edge Blueprint Renderer.
 * Converts ANY uploaded image into an authentic engineering blueprint sheet with
 * Sobel edge linework, grid lines, dimension bars, AI-analyzed callouts, scale bar, and Title Block.
 */
async function renderBlueprintSheetCanvas(params: {
  originalDataUrl: string;
  analysis: BlueprintPageAnalysis;
  themeId: BlueprintTheme;
  projectName: string;
  clientOrFirm: string;
  totalPages: number;
  showGrid: boolean;
  showCallouts: boolean;
  showDimensions: boolean;
}): Promise<string> {
  const theme = BLUEPRINT_THEMES.find((t) => t.id === params.themeId) || BLUEPRINT_THEMES[0];
  const W = 1600;
  const H = 1130; // A3 Landscape drafting sheet ratio

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  // 1. Sheet background
  ctx.fillStyle = theme.bgHex;
  ctx.fillRect(0, 0, W, H);

  // Subtle paper vignette
  const grad = ctx.createRadialGradient(W * 0.45, H * 0.45, 120, W * 0.5, H * 0.5, W * 0.72);
  grad.addColorStop(0, theme.invertImageLuminance ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.03)');
  grad.addColorStop(1, theme.invertImageLuminance ? 'rgba(15,23,42,0.05)' : 'rgba(0,0,0,0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Drafting frame margins
  const M = 44;
  const innerX = M;
  const innerY = M;
  const innerW = W - M * 2;
  const innerH = H - M * 2;

  // 2. Engineering Grid
  if (params.showGrid) {
    const minorStep = 24;
    const majorStep = 120;
    ctx.lineWidth = 1;
    ctx.strokeStyle = theme.gridHex;
    ctx.beginPath();
    for (let x = innerX; x <= innerX + innerW; x += minorStep) {
      ctx.moveTo(x, innerY);
      ctx.lineTo(x, innerY + innerH);
    }
    for (let y = innerY; y <= innerY + innerH; y += minorStep) {
      ctx.moveTo(innerX, y);
      ctx.lineTo(innerX + innerW, y);
    }
    ctx.stroke();

    ctx.lineWidth = 1.25;
    ctx.strokeStyle = theme.majorGridHex;
    ctx.beginPath();
    for (let x = innerX; x <= innerX + innerW; x += majorStep) {
      ctx.moveTo(x, innerY);
      ctx.lineTo(x, innerY + innerH);
    }
    for (let y = innerY; y <= innerY + innerH; y += majorStep) {
      ctx.moveTo(innerX, y);
      ctx.lineTo(innerX + innerW, y);
    }
    ctx.stroke();
  }

  // 3. Extract Sobel CAD Linework from Uploaded Image
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode uploaded page image'));
    el.src = params.originalDataUrl;
  });

  // Drawing viewport inside frame (leave room on right/bottom for title block & margins)
  const drawAreaX = innerX + 76;
  const drawAreaY = innerY + 66;
  const drawAreaW = innerW - 152;
  const drawAreaH = innerH - 220;

  const scaleFit = Math.min(drawAreaW / (img.naturalWidth || 1000), drawAreaH / (img.naturalHeight || 800));
  const targetW = Math.max(120, Math.round((img.naturalWidth || 1000) * scaleFit));
  const targetH = Math.max(120, Math.round((img.naturalHeight || 800) * scaleFit));
  const targetX = drawAreaX + Math.round((drawAreaW - targetW) / 2);
  const targetY = drawAreaY + Math.round((drawAreaH - targetH) / 2);

  // Offscreen Sobel processing at crisp drafting resolution
  const procCanvas = document.createElement('canvas');
  procCanvas.width = targetW;
  procCanvas.height = targetH;
  const pCtx = procCanvas.getContext('2d');

  if (pCtx) {
    pCtx.drawImage(img, 0, 0, targetW, targetH);
    const srcData = pCtx.getImageData(0, 0, targetW, targetH);
    const src = srcData.data;
    const outData = pCtx.createImageData(targetW, targetH);
    const out = outData.data;

    // Precompute luminance buffer
    const lum = new Float32Array(targetW * targetH);
    for (let i = 0; i < targetW * targetH; i++) {
      const idx = i * 4;
      lum[i] = 0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2];
    }

    const [inkR, inkG, inkB] = hexToRgb(theme.inkHex);
    const [accR, accG, accB] = hexToRgb(theme.accentHex);

    for (let y = 1; y < targetH - 1; y++) {
      for (let x = 1; x < targetW - 1; x++) {
        const idx = y * targetW + x;
        const p00 = lum[(y - 1) * targetW + (x - 1)];
        const p01 = lum[(y - 1) * targetW + x];
        const p02 = lum[(y - 1) * targetW + (x + 1)];
        const p10 = lum[y * targetW + (x - 1)];
        const p12 = lum[y * targetW + (x + 1)];
        const p20 = lum[(y + 1) * targetW + (x - 1)];
        const p21 = lum[(y + 1) * targetW + x];
        const p22 = lum[(y + 1) * targetW + (x + 1)];

        const gx = -p00 + p02 - 2 * p10 + 2 * p12 - p20 + p22;
        const gy = -p00 - 2 * p01 - p02 + p20 + 2 * p21 + p22;
        const mag = Math.sqrt(gx * gx + gy * gy);

        const outIdx = idx * 4;
        if (mag > 42) {
          // Strong CAD vector edge contour
          const strength = Math.min(1, (mag - 30) / 140);
          out[outIdx] = inkR;
          out[outIdx + 1] = inkG;
          out[outIdx + 2] = inkB;
          out[outIdx + 3] = Math.round(145 + strength * 110);
        } else if (mag > 20) {
          // Secondary detail linework
          out[outIdx] = accR;
          out[outIdx + 1] = accG;
          out[outIdx + 2] = accB;
          out[outIdx + 3] = 88;
        } else {
          // Faint structural fill ghosting
          const ghost = lum[idx] < 115 ? 28 : 8;
          out[outIdx] = accR;
          out[outIdx + 1] = accG;
          out[outIdx + 2] = accB;
          out[outIdx + 3] = ghost;
        }
      }
    }

    pCtx.putImageData(outData, 0, 0);
    ctx.drawImage(procCanvas, targetX, targetY);

    // Subtle bounding datum rectangle around extracted geometry
    ctx.strokeStyle = theme.accentHex;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(targetX - 8, targetY - 8, targetW + 16, targetH + 16);
    ctx.setLineDash([]);
  }

  // 4. Outer CAD Sheet Border & Coordinate Zones (1..8, A..F)
  ctx.strokeStyle = theme.inkHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(innerX, innerY, innerW, innerH);
  ctx.lineWidth = 1;
  ctx.strokeRect(innerX + 18, innerY + 18, innerW - 36, innerH - 36);

  ctx.fillStyle = theme.inkHex;
  ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const cols = 8;
  for (let c = 0; c < cols; c++) {
    const cx = innerX + 18 + ((innerW - 36) / cols) * (c + 0.5);
    ctx.fillText(String(c + 1), cx, innerY + 9);
    ctx.fillText(String(c + 1), cx, innerY + innerH - 9);
  }
  const rows = ['A', 'B', 'C', 'D', 'E', 'F'];
  for (let r = 0; r < rows.length; r++) {
    const ry = innerY + 18 + ((innerH - 36) / rows.length) * (r + 0.5);
    ctx.fillText(rows[r], innerX + 9, ry);
    ctx.fillText(rows[r], innerX + innerW - 9, ry);
  }

  // 5. Dimension Extension Lines
  if (params.showDimensions) {
    ctx.strokeStyle = theme.accentHex;
    ctx.fillStyle = theme.inkHex;
    ctx.lineWidth = 1.5;

    // Top horizontal dimension bar
    const dimY = targetY - 26;
    ctx.beginPath();
    ctx.moveTo(targetX, targetY - 10);
    ctx.lineTo(targetX, dimY - 8);
    ctx.moveTo(targetX + targetW, targetY - 10);
    ctx.lineTo(targetX + targetW, dimY - 8);
    ctx.moveTo(targetX, dimY);
    ctx.lineTo(targetX + targetW, dimY);
    ctx.stroke();

    // Label pill behind top dimension
    const wLabel = `OVERALL WIDTH: ${params.analysis.estimatedWidth}`;
    ctx.font = 'bold 13px ui-monospace, monospace';
    const wMetrics = ctx.measureText(wLabel);
    ctx.fillStyle = theme.bgHex;
    ctx.fillRect(targetX + targetW / 2 - wMetrics.width / 2 - 10, dimY - 10, wMetrics.width + 20, 20);
    ctx.fillStyle = theme.inkHex;
    ctx.fillText(wLabel, targetX + targetW / 2, dimY);

    // Left vertical dimension bar
    const dimX = targetX - 28;
    ctx.beginPath();
    ctx.moveTo(targetX - 10, targetY);
    ctx.lineTo(dimX - 8, targetY);
    ctx.moveTo(targetX - 10, targetY + targetH);
    ctx.lineTo(dimX - 8, targetY + targetH);
    ctx.moveTo(dimX, targetY);
    ctx.lineTo(dimX, targetY + targetH);
    ctx.stroke();

    ctx.save();
    ctx.translate(dimX, targetY + targetH / 2);
    ctx.rotate(-Math.PI / 2);
    const hLabel = `HEIGHT / SPAN: ${params.analysis.estimatedHeight}`;
    const hMetrics = ctx.measureText(hLabel);
    ctx.fillStyle = theme.bgHex;
    ctx.fillRect(-hMetrics.width / 2 - 10, -10, hMetrics.width + 20, 20);
    ctx.fillStyle = theme.inkHex;
    ctx.fillText(hLabel, 0, 0);
    ctx.restore();
  }

  // 6. AI-Detected Structural Callouts & Leader Pins
  if (params.showCallouts && params.analysis.keyElements.length > 0) {
    params.analysis.keyElements.slice(0, 6).forEach((el, idx) => {
      const px = targetX + (el.xPct / 100) * targetW;
      const py = targetY + (el.yPct / 100) * targetH;

      const pushRight = el.xPct < 55;
      const elbowX = pushRight ? Math.min(targetX + targetW + 38, px + 56) : Math.max(targetX - 38, px - 56);
      const elbowY = idx % 2 === 0 ? Math.max(targetY + 12, py - 32) : Math.min(targetY + targetH - 12, py + 32);

      // Anchor dot
      ctx.fillStyle = theme.accentHex;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.inkHex;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.stroke();

      // Leader line
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(elbowX, elbowY);
      ctx.lineTo(pushRight ? elbowX + 18 : elbowX - 18, elbowY);
      ctx.stroke();

      // Label Tag Box
      const boxW = 205;
      const boxH = 40;
      const boxX = pushRight ? elbowX + 18 : elbowX - 18 - boxW;
      const boxY = elbowY - boxH / 2;

      ctx.fillStyle = theme.bgHex;
      ctx.globalAlpha = 0.92;
      ctx.fillRect(boxX, boxY, boxW, boxH);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = theme.accentHex;
      ctx.lineWidth = 1.25;
      ctx.strokeRect(boxX, boxY, boxW, boxH);

      ctx.textAlign = 'left';
      ctx.fillStyle = theme.accentHex;
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.fillText(`[${el.code}] ${el.label.slice(0, 22)}`, boxX + 8, boxY + 14);
      ctx.fillStyle = theme.inkHex;
      ctx.font = '10px ui-monospace, monospace';
      ctx.fillText(`${el.material.slice(0, 16)} · ${el.dimensionNote.slice(0, 14)}`, boxX + 8, boxY + 29);
    });
  }

  // 7. Bottom Engineering Legend, Scale Bar & Formal CAD Title Block
  const stripY = innerY + innerH - 134;
  const stripH = 116;
  const stripX = innerX + 18;
  const stripW = innerW - 36;

  ctx.fillStyle = theme.bgHex;
  ctx.fillRect(stripX, stripY, stripW, stripH);
  ctx.strokeStyle = theme.inkHex;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(stripX, stripY, stripW, stripH);

  // Column dividers in bottom bar: [Summary & Notes] | [Scale & North] | [Title Block]
  const col1W = Math.round(stripW * 0.44);
  const col2W = Math.round(stripW * 0.22);
  const col3W = stripW - col1W - col2W;

  ctx.beginPath();
  ctx.moveTo(stripX + col1W, stripY);
  ctx.lineTo(stripX + col1W, stripY + stripH);
  ctx.moveTo(stripX + col1W + col2W, stripY);
  ctx.lineTo(stripX + col1W + col2W, stripY + stripH);
  ctx.stroke();

  // Col 1: General Notes & Summary
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = theme.accentHex;
  ctx.font = 'bold 11px ui-monospace, monospace';
  ctx.fillText(`ENGINEERING NOTES · ${params.analysis.analyzerEngine.toUpperCase()}`, stripX + 14, stripY + 10);

  ctx.fillStyle = theme.inkHex;
  ctx.font = '11px ui-monospace, monospace';
  const summaryLines = (params.analysis.structuralSummary || '').match(/.{1,68}(\s|$)/g) || [];
  summaryLines.slice(0, 2).forEach((ln, i) => {
    ctx.fillText(ln.trim(), stripX + 14, stripY + 28 + i * 15);
  });
  params.analysis.engineeringNotes.slice(0, 3).forEach((note, i) => {
    ctx.fillStyle = theme.accentHex;
    ctx.fillText(`• ${note.slice(0, 66)}`, stripX + 14, stripY + 62 + i * 15);
  });

  // Col 2: North Arrow & Graphic Scale Bar
  const c2X = stripX + col1W;
  ctx.fillStyle = theme.accentHex;
  ctx.font = 'bold 10px ui-monospace, monospace';
  ctx.fillText('GRAPHIC SCALE & DATUM', c2X + 14, stripY + 10);

  ctx.fillStyle = theme.inkHex;
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.fillText(`SCALE ${params.analysis.scaleRatio}`, c2X + 14, stripY + 30);
  ctx.font = '11px ui-monospace, monospace';
  ctx.fillText(`ENVELOPE: ${params.analysis.estimatedAreaOrSpan}`, c2X + 14, stripY + 50);

  // Graphic scale bar
  const barX = c2X + 14;
  const barY = stripY + 78;
  for (let seg = 0; seg < 4; seg++) {
    ctx.fillStyle = seg % 2 === 0 ? theme.inkHex : theme.bgHex;
    ctx.fillRect(barX + seg * 38, barY, 38, 10);
    ctx.strokeStyle = theme.inkHex;
    ctx.lineWidth = 1;
    ctx.strokeRect(barX + seg * 38, barY, 38, 10);
  }
  ctx.fillStyle = theme.inkHex;
  ctx.font = '10px ui-monospace, monospace';
  ctx.fillText('0     2     4     6     8m', barX, barY + 16);

  // North Arrow Circle
  const nCx = c2X + col2W - 42;
  const nCy = stripY + 58;
  ctx.strokeStyle = theme.accentHex;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(nCx, nCy, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(nCx, nCy - 18);
  ctx.lineTo(nCx - 8, nCy + 10);
  ctx.lineTo(nCx, nCy + 4);
  ctx.lineTo(nCx + 8, nCy + 10);
  ctx.closePath();
  ctx.fillStyle = theme.accentHex;
  ctx.fill();
  ctx.font = 'bold 10px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('N', nCx, nCy - 29);

  // Col 3: Formal Title Block
  const c3X = stripX + col1W + col2W;
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.accentHex;
  ctx.font = 'bold 10px ui-monospace, monospace';
  ctx.fillText('ALGOEDIT CAD BLUEPRINT STUDIO', c3X + 14, stripY + 10);

  ctx.fillStyle = theme.inkHex;
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.fillText((params.projectName || 'ARCHITECTURAL PACKAGE').toUpperCase().slice(0, 32), c3X + 14, stripY + 26);
  ctx.font = '11px ui-monospace, monospace';
  ctx.fillText(params.analysis.sheetTitle.slice(0, 38), c3X + 14, stripY + 46);
  ctx.fillStyle = theme.accentHex;
  ctx.fillText(`CLIENT: ${(params.clientOrFirm || 'STUDIO').toUpperCase().slice(0, 28)}`, c3X + 14, stripY + 66);

  // Bottom sub-row inside title block with Sheet Number
  ctx.strokeStyle = theme.inkHex;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(c3X, stripY + 84);
  ctx.lineTo(c3X + col3W, stripY + 84);
  ctx.stroke();

  ctx.fillStyle = theme.inkHex;
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.fillText(`DATE: ${new Date().toISOString().slice(0, 10)}`, c3X + 14, stripY + 95);

  ctx.textAlign = 'right';
  ctx.fillStyle = theme.accentHex;
  ctx.font = 'bold 18px ui-monospace, monospace';
  ctx.fillText(
    `SHEET ${params.analysis.sheetCode} (${params.analysis.sheetNumber}/${params.totalPages})`,
    c3X + col3W - 14,
    stripY + 91
  );

  return canvas.toDataURL('image/png');
}

const BlueprintStudio: React.FC<BlueprintStudioProps> = ({
  user,
  onNavigate,
  requireSignIn,
  userTokens,
  hasTokens,
  deductTokens,
  onMediaGenerated,
}) => {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [projectName, setProjectName] = useState('Structural & Spatial CAD Set');
  const [clientOrFirm, setClientOrFirm] = useState(user?.name || 'AlgoEdit Engineering Client');
  const [defaultDiscipline, setDefaultDiscipline] = useState<BlueprintDiscipline>('architectural');
  const [themeId, setThemeId] = useState<BlueprintTheme>('classic-cyanotype');

  // Drafting Layer Overlays
  const [showGrid, setShowGrid] = useState(true);
  const [showCallouts, setShowCallouts] = useState(true);
  const [showDimensions, setShowDimensions] = useState(true);

  // Multi-page image queue
  const [pages, setPages] = useState<BlueprintPageItem[]>([]);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [viewMode, setViewMode] = useState<'split' | 'blueprint'>('split');
  const [isDragging, setIsDragging] = useState(false);

  // Processing & Persistence
  const [isGeneratingBatch, setIsGeneratingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [savedProjects, setSavedProjects] = useState<BlueprintProjectRecord[]>([]);
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  const activePage = pages[activePageIndex] || null;
  const totalCost = pages.length * BLUEPRINT_TOKENS_PER_PAGE;

  // Fetch saved blueprint sets when signed in
  const loadSavedProjects = useCallback(async () => {
    if (!user?.uid) return;
    try {
      const resp = await authFetch(`/api/blueprint/projects?userId=${encodeURIComponent(user.uid)}`);
      if (resp.ok) {
        const data = await resp.json();
        setSavedProjects(Array.isArray(data.projects) ? data.projects : []);
      }
    } catch {
      // Non-blocking
    }
  }, [user?.uid]);

  useEffect(() => {
    loadSavedProjects();
  }, [loadSavedProjects]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const imageFiles = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      showToast('Please select valid image files (PNG, JPG, WEBP).', 'info');
      return;
    }

    try {
      const decoded = await Promise.all(
        imageFiles.map(async (file, idx) => {
          const { dataUrl, width, height } = await readFileAsDataUrl(file);
          return {
            id: `bp_page_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            pageNumber: pages.length + idx + 1,
            fileName: file.name,
            originalDataUrl: dataUrl,
            widthPx: width,
            heightPx: height,
            discipline: defaultDiscipline,
            customNotes: '',
            status: 'pending' as const,
            analysis: null,
            blueprintDataUrl: null,
          };
        })
      );

      setPages((prev) => {
        const combined = [...prev, ...decoded].map((p, idx) => ({ ...p, pageNumber: idx + 1 }));
        return combined;
      });
      if (pages.length === 0) {
        setActivePageIndex(0);
      }
      showToast(`Added ${decoded.length} image page${decoded.length > 1 ? 's' : ''} to blueprint queue.`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to load uploaded images.', 'error');
    }
  };

  // Re-render all ready blueprints cleanly when theme or overlay toggles change (0 extra tokens!)
  const reRenderExistingSheets = useCallback(
    async (nextTheme: BlueprintTheme, grid: boolean, callouts: boolean, dims: boolean) => {
      const hasReady = pages.some((p) => p.analysis && p.originalDataUrl);
      if (!hasReady) return;
      const updated = await Promise.all(
        pages.map(async (p) => {
          if (!p.analysis || !p.originalDataUrl) return p;
          const sheetUrl = await renderBlueprintSheetCanvas({
            originalDataUrl: p.originalDataUrl,
            analysis: p.analysis,
            themeId: nextTheme,
            projectName,
            clientOrFirm,
            totalPages: pages.length,
            showGrid: grid,
            showCallouts: callouts,
            showDimensions: dims,
          });
          return { ...p, blueprintDataUrl: sheetUrl };
        })
      );
      setPages(updated);
    },
    [pages, projectName, clientOrFirm]
  );

  const handleThemeChange = (nextTheme: BlueprintTheme) => {
    setThemeId(nextTheme);
    void reRenderExistingSheets(nextTheme, showGrid, showCallouts, showDimensions);
  };

  const handleToggleOverlay = (which: 'grid' | 'callouts' | 'dimensions') => {
    const nextGrid = which === 'grid' ? !showGrid : showGrid;
    const nextCallouts = which === 'callouts' ? !showCallouts : showCallouts;
    const nextDims = which === 'dimensions' ? !showDimensions : showDimensions;
    setShowGrid(nextGrid);
    setShowCallouts(nextCallouts);
    setShowDimensions(nextDims);
    void reRenderExistingSheets(themeId, nextGrid, nextCallouts, nextDims);
  };

  const handleMovePage = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= pages.length) return;
    setPages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy.map((p, idx) => ({
        ...p,
        pageNumber: idx + 1,
        analysis: p.analysis ? { ...p.analysis, sheetNumber: idx + 1 } : null,
      }));
    });
    setActivePageIndex(target);
  };

  const handleRemovePage = (index: number) => {
    setPages((prev) => {
      const next = prev.filter((_, idx) => idx !== index).map((p, idx) => ({ ...p, pageNumber: idx + 1 }));
      if (activePageIndex >= next.length) {
        setActivePageIndex(Math.max(0, next.length - 1));
      }
      return next;
    });
  };

  const handleGenerateAllBlueprints = async () => {
    if (pages.length === 0) {
      showToast('Upload 1 or more images first to generate blueprint pages.', 'info');
      return;
    }
    if (!requireSignIn()) return;

    const cost = pages.length * BLUEPRINT_TOKENS_PER_PAGE;
    if (!hasTokens(cost)) {
      showToast(`Need ${cost} tokens for ${pages.length} blueprint page(s). Upgrade plan or adjust tokens.`, 'error');
      onNavigate('pricing');
      return;
    }

    setIsGeneratingBatch(true);
    setBatchProgress({ done: 0, total: pages.length });
    setPages((prev) => prev.map((p) => ({ ...p, status: 'analyzing', errorMessage: undefined })));

    try {
      // Process in batches of 4 pages per HTTP call so even 20+ high-res images succeed smoothly
      const BATCH_SIZE = 4;
      const analysisMap = new Map<string, BlueprintPageAnalysis>();

      for (let i = 0; i < pages.length; i += BATCH_SIZE) {
        const chunk = pages.slice(i, i + BATCH_SIZE);
        const resp = await authFetch('/api/blueprint/analyze-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pages: chunk.map((p) => ({
              id: p.id,
              pageNumber: p.pageNumber,
              fileName: p.fileName,
              imageDataUrl: p.originalDataUrl,
              discipline: p.discipline,
              customNotes: p.customNotes,
              widthPx: p.widthPx,
              heightPx: p.heightPx,
            })),
          }),
        });

        const data = await resp.json();
        if (!resp.ok || !data.success) {
          throw new Error(data.error || 'Blueprint analysis failed.');
        }

        for (const item of data.pages || []) {
          analysisMap.set(item.id, item.analysis);
        }
        setBatchProgress({ done: Math.min(pages.length, i + chunk.length), total: pages.length });
      }

      // Render every analyzed page into crisp multi-page cyanotype sheets
      const completedPages = await Promise.all(
        pages.map(async (p) => {
          const analysis = analysisMap.get(p.id);
          if (!analysis) {
            return { ...p, status: 'error' as const, errorMessage: 'Missing analysis output' };
          }
          const sheetUrl = await renderBlueprintSheetCanvas({
            originalDataUrl: p.originalDataUrl,
            analysis,
            themeId,
            projectName,
            clientOrFirm,
            totalPages: pages.length,
            showGrid,
            showCallouts,
            showDimensions,
          });
          return {
            ...p,
            status: 'ready' as const,
            analysis,
            blueprintDataUrl: sheetUrl,
          };
        })
      );

      setPages(completedPages);

      const deducted = deductTokens(cost, `Blueprint Studio: Generated ${pages.length} sheet(s)`);
      if (deducted) {
        completedPages.slice(0, 3).forEach((cp) => {
          if (cp.blueprintDataUrl) {
            onMediaGenerated(`${cp.analysis?.sheetCode || 'Sheet'}_${cp.fileName}.png`, 'image', 420000, cp.blueprintDataUrl);
          }
        });
      }

      showToast(`Generated ${completedPages.length} blueprint page${completedPages.length > 1 ? 's' : ''} cleanly!`, 'success');
    } catch (err: any) {
      setPages((prev) =>
        prev.map((p) => (p.status === 'analyzing' ? { ...p, status: 'error', errorMessage: err?.message } : p))
      );
      showToast(err?.message || 'Blueprint generation error.', 'error');
    } finally {
      setIsGeneratingBatch(false);
    }
  };

  const handleDownloadSheet = (page: BlueprintPageItem) => {
    if (!page.blueprintDataUrl) return;
    const a = document.createElement('a');
    a.href = page.blueprintDataUrl;
    a.download = `${page.analysis?.sheetCode || `Sheet-${page.pageNumber}`}_${page.fileName.replace(/\.[^/.]+$/, '')}_blueprint.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadAllSheets = async () => {
    const ready = pages.filter((p) => p.blueprintDataUrl);
    if (ready.length === 0) return;
    for (let i = 0; i < ready.length; i++) {
      handleDownloadSheet(ready[i]);
      await new Promise((r) => setTimeout(r, 180));
    }
    showToast(`Downloaded ${ready.length} blueprint sheet PNG files.`, 'success');
  };

  const handlePrintMultiPageBook = () => {
    const ready = pages.filter((p) => p.blueprintDataUrl);
    if (ready.length === 0) return;
    window.print();
  };

  const handleSaveProject = async () => {
    if (!requireSignIn() || !user?.uid) return;
    if (pages.length === 0) return;
    setIsSavingProject(true);
    try {
      const resp = await authFetch('/api/blueprint/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.uid,
          project: {
            id: activeProjectId || undefined,
            projectName,
            clientOrFirm,
            theme: themeId,
            pages: pages.map((p) => ({
              id: p.id,
              pageNumber: p.pageNumber,
              fileName: p.fileName,
              discipline: p.discipline,
              customNotes: p.customNotes,
              analysis: p.analysis,
              blueprintDataUrl: p.blueprintDataUrl,
            })),
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) throw new Error(data.error || 'Save failed');
      setActiveProjectId(data.project.id);
      await loadSavedProjects();
      showToast('Blueprint package saved to workspace.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save blueprint set.', 'error');
    } finally {
      setIsSavingProject(false);
    }
  };

  const readyCount = pages.filter((p) => p.status === 'ready' && p.blueprintDataUrl).length;

  return (
    <div className="min-h-screen bg-[#040B14] text-[#E6F1FA] p-4 sm:p-6 lg:p-8 space-y-6 font-sans">
      {/* Print-only clean Multi-Page Blueprint Book */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #blueprint-print-book, #blueprint-print-book * { visibility: visible !important; }
          #blueprint-print-book { position: absolute; left: 0; top: 0; width: 100%; display: block !important; }
          .blueprint-print-page { page-break-after: always; width: 100%; margin: 0; padding: 0; }
          @page { size: landscape; margin: 6mm; }
        }
      `}</style>
      <div id="blueprint-print-book" className="hidden">
        {pages
          .filter((p) => p.blueprintDataUrl)
          .map((p) => (
            <div key={p.id} className="blueprint-print-page">
              <img src={p.blueprintDataUrl!} alt={`Sheet ${p.pageNumber}`} style={{ width: '100%', height: 'auto' }} />
            </div>
          ))}
      </div>

      {/* Top Engineering Header */}
      <header className="rounded-2xl bg-[#071324] border border-[#1B3A5C] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 text-left">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-[#5CC8FF]">
            <Compass size={14} />
            <span>Multi-Page Architectural &amp; Engineering CAD Drafting Suite</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Blueprint Studio — Multi-Page Image Analyzer
          </h1>
          <p className="text-xs sm:text-sm text-[#94B3CE] max-w-3xl">
            Upload 1 or unlimited images of floorplans, structures, interiors, or hardware assemblies. Every uploaded page is analyzed by AI Vision and drafted into its own annotated blueprint sheet.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-[#0B1E36] border border-[#23486E] text-xs font-mono tabular-nums flex items-center gap-2">
            <Coins size={14} className="text-[#5CC8FF]" />
            <span>Balance: <strong className="text-white">{userTokens.toLocaleString()}</strong></span>
            <span className="text-[#4B6F91]">|</span>
            <span className="text-[#88D5FF]">{BLUEPRINT_TOKENS_PER_PAGE} tokens / page</span>
          </div>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2.5 rounded-xl bg-[#0E2744] hover:bg-[#15365C] border border-[#2E5E8E] text-xs font-bold text-white flex items-center gap-2 cursor-pointer"
          >
            <Plus size={15} />
            <span>Upload Images ({pages.length})</span>
          </button>

          <button
            onClick={handleGenerateAllBlueprints}
            disabled={pages.length === 0 || isGeneratingBatch}
            className="px-5 py-2.5 rounded-xl bg-[#38BDF8] hover:bg-[#5CC8FF] text-[#04101E] text-xs font-black uppercase tracking-wider flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {isGeneratingBatch ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Drafting {batchProgress.done}/{batchProgress.total}...</span>
              </>
            ) : (
              <>
                <RefreshCw size={15} />
                <span>
                  Generate {pages.length || 0} Blueprint{pages.length === 1 ? '' : 's'} ({totalCost} Tokens)
                </span>
              </>
            )}
          </button>
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => {
          void handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Main 3-Column Engineering Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Multi-Page Uploader & Sheet Order Queue (3 cols) */}
        <aside className="xl:col-span-3 space-y-4">
          {/* Multi-Image Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFilesSelected(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-2xl border-2 border-dashed p-5 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-[#5CC8FF] bg-[#0B2647]'
                : 'border-[#244A73] bg-[#071324] hover:border-[#38BDF8]'
            }`}
          >
            <Upload size={22} className="mx-auto text-[#5CC8FF] mb-2" />
            <p className="text-xs font-bold text-white">Drop Multiple Images Here</p>
            <p className="text-[11px] text-[#83A4C2] mt-1">
              1 image = 1 blueprint sheet · Upload 10, 20, or more pages at once
            </p>
          </div>

          {/* Global Package Metadata & Theme */}
          <div className="rounded-2xl bg-[#071324] border border-[#1B3A5C] p-4 space-y-3 text-left">
            <div className="text-[10px] font-mono uppercase tracking-widest text-[#5CC8FF] font-bold">
              Drawing Package Settings
            </div>

            <div>
              <label className="text-[11px] text-[#94B3CE] block mb-1">Project / Package Title</label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#040B14] border border-[#1B3A5C] text-xs text-white focus:outline-none focus:border-[#5CC8FF]"
              />
            </div>

            <div>
              <label className="text-[11px] text-[#94B3CE] block mb-1">Client / Architect / Firm</label>
              <input
                type="text"
                value={clientOrFirm}
                onChange={(e) => setClientOrFirm(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#040B14] border border-[#1B3A5C] text-xs text-white focus:outline-none focus:border-[#5CC8FF]"
              />
            </div>

            <div>
              <label className="text-[11px] text-[#94B3CE] block mb-1">Default Sheet Discipline</label>
              <select
                value={defaultDiscipline}
                onChange={(e) => setDefaultDiscipline(e.target.value as BlueprintDiscipline)}
                className="w-full px-3 py-2 rounded-lg bg-[#040B14] border border-[#1B3A5C] text-xs text-white focus:outline-none focus:border-[#5CC8FF]"
              >
                {BLUEPRINT_DISCIPLINES.map((d) => (
                  <option key={d.id} value={d.id}>
                    [{d.prefix}] {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] text-[#94B3CE] block mb-1.5">Blueprint Theme</label>
              <div className="grid grid-cols-2 gap-1.5">
                {BLUEPRINT_THEMES.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => handleThemeChange(t.id)}
                    className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold flex items-center gap-2 cursor-pointer ${
                      themeId === t.id
                        ? 'border-[#5CC8FF] bg-[#0D2745] text-white'
                        : 'border-[#1B3A5C] bg-[#040B14] text-[#8EAAC4]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-sm border border-white/30 shrink-0"
                      style={{ backgroundColor: t.bgHex }}
                    />
                    <span className="truncate">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-[#15314F] flex flex-wrap gap-2">
              <button
                onClick={() => handleToggleOverlay('grid')}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono flex items-center gap-1.5 cursor-pointer ${
                  showGrid ? 'border-[#5CC8FF] bg-[#0E2744] text-white' : 'border-[#1B3A5C] text-[#7896B3]'
                }`}
              >
                <Grid3X3 size={12} />
                <span>Grid</span>
              </button>
              <button
                onClick={() => handleToggleOverlay('dimensions')}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono flex items-center gap-1.5 cursor-pointer ${
                  showDimensions ? 'border-[#5CC8FF] bg-[#0E2744] text-white' : 'border-[#1B3A5C] text-[#7896B3]'
                }`}
              >
                <Ruler size={12} />
                <span>Dims</span>
              </button>
              <button
                onClick={() => handleToggleOverlay('callouts')}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono flex items-center gap-1.5 cursor-pointer ${
                  showCallouts ? 'border-[#5CC8FF] bg-[#0E2744] text-white' : 'border-[#1B3A5C] text-[#7896B3]'
                }`}
              >
                <Layers size={12} />
                <span>Callouts</span>
              </button>
            </div>
          </div>

          {/* Multi-Page Sheet Strip */}
          <div className="rounded-2xl bg-[#071324] border border-[#1B3A5C] p-4 space-y-2.5 text-left">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#5CC8FF] font-bold">
                Uploaded Pages ({pages.length})
              </span>
              {pages.length > 0 && (
                <button
                  onClick={() => {
                    setPages([]);
                    setActivePageIndex(0);
                  }}
                  className="text-[10px] font-mono text-red-400 hover:text-red-300 cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {pages.length === 0 ? (
              <p className="text-xs text-[#6F8FA9] py-4 text-center">
                No pages uploaded yet. Add 1 or multiple images above.
              </p>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {pages.map((p, idx) => (
                  <div
                    key={p.id}
                    onClick={() => setActivePageIndex(idx)}
                    className={`p-2.5 rounded-xl border cursor-pointer transition-all flex items-center gap-2.5 ${
                      idx === activePageIndex
                        ? 'border-[#5CC8FF] bg-[#0D2745]'
                        : 'border-[#16314E] bg-[#040B14] hover:border-[#2B598A]'
                    }`}
                  >
                    <img
                      src={p.blueprintDataUrl || p.originalDataUrl}
                      alt={p.fileName}
                      className="w-12 h-10 object-cover rounded border border-[#1E4166] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums">
                        <span className="text-[#5CC8FF] font-bold">
                          PG {String(idx + 1).padStart(2, '0')}
                        </span>
                        {p.status === 'ready' && <CheckCircle2 size={12} className="text-emerald-400" />}
                        {p.status === 'analyzing' && <Loader2 size={12} className="text-[#5CC8FF] animate-spin" />}
                        {p.status === 'error' && <AlertCircle size={12} className="text-red-400" />}
                      </div>
                      <p className="text-xs font-medium text-white truncate">{p.fileName}</p>
                    </div>
                    <div className="flex flex-col gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleMovePage(idx, -1)}
                        disabled={idx === 0}
                        className="p-0.5 text-[#7A9BBA] hover:text-white disabled:opacity-30 cursor-pointer"
                        title="Move Page Up"
                      >
                        <ArrowUp size={12} />
                      </button>
                      <button
                        onClick={() => handleMovePage(idx, 1)}
                        disabled={idx === pages.length - 1}
                        className="p-0.5 text-[#7A9BBA] hover:text-white disabled:opacity-30 cursor-pointer"
                        title="Move Page Down"
                      >
                        <ArrowDown size={12} />
                      </button>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemovePage(idx);
                      }}
                      className="p-1 text-[#7A9BBA] hover:text-red-400 cursor-pointer"
                      title="Remove Page"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER & RIGHT AREA: Active Blueprint Drafting Board & Multi-Page Exports (9 cols) */}
        <section className="xl:col-span-9 space-y-4">
          {/* Toolbar */}
          <div className="rounded-2xl bg-[#071324] border border-[#1B3A5C] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setViewMode('split')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'split'
                    ? 'bg-[#123256] text-white border border-[#38BDF8]/50'
                    : 'bg-[#040B14] text-[#83A4C2] border border-[#1B3A5C]'
                }`}
              >
                <Columns2 size={14} />
                <span>Original vs Blueprint</span>
              </button>
              <button
                onClick={() => setViewMode('blueprint')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  viewMode === 'blueprint'
                    ? 'bg-[#123256] text-white border border-[#38BDF8]/50'
                    : 'bg-[#040B14] text-[#83A4C2] border border-[#1B3A5C]'
                }`}
              >
                <Maximize2 size={14} />
                <span>Full Blueprint Sheet</span>
              </button>

              {activePage && (
                <span className="text-xs font-mono text-[#7EA6CA] ml-2 tabular-nums">
                  Sheet {activePageIndex + 1} of {pages.length} ({activePage.widthPx}×{activePage.heightPx}px)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activePage?.blueprintDataUrl && (
                <button
                  onClick={() => handleDownloadSheet(activePage)}
                  className="px-3.5 py-2 rounded-xl bg-[#0E2744] hover:bg-[#173C66] border border-[#2E5E8E] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Download size={14} />
                  <span>Download Sheet {activePageIndex + 1}</span>
                </button>
              )}

              {readyCount > 1 && (
                <button
                  onClick={handleDownloadAllSheets}
                  className="px-3.5 py-2 rounded-xl bg-[#0E2744] hover:bg-[#173C66] border border-[#2E5E8E] text-xs font-bold text-[#88D5FF] flex items-center gap-1.5 cursor-pointer"
                >
                  <FileImage size={14} />
                  <span>Download All {readyCount} Pages</span>
                </button>
              )}

              {readyCount > 0 && (
                <button
                  onClick={handlePrintMultiPageBook}
                  className="px-3.5 py-2 rounded-xl bg-[#0E2744] hover:bg-[#173C66] border border-[#2E5E8E] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer size={14} />
                  <span>Save / Print {readyCount}-Page PDF Book</span>
                </button>
              )}

              {pages.length > 0 && (
                <button
                  onClick={handleSaveProject}
                  disabled={isSavingProject}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSavingProject ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  <span>Save Set</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Drafting Viewport */}
          {!activePage ? (
            <div className="rounded-2xl bg-[#071324] border border-[#1B3A5C] p-12 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#0B2340] border border-[#244D78] flex items-center justify-center mx-auto">
                <Compass size={32} className="text-[#5CC8FF]" />
              </div>
              <div className="space-y-1.5 max-w-lg mx-auto">
                <h2 className="text-xl font-bold text-white">Ready to Draft Multi-Page Blueprints</h2>
                <p className="text-xs sm:text-sm text-[#89A8C6] leading-relaxed">
                  Upload any photo, architectural elevation, interior shot, floor sketch, or mechanical object. Upload 1 image or 20+ images at once—every single image becomes a numbered, dimension-annotated CAD blueprint page.
                </p>
              </div>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="px-6 py-3 rounded-xl bg-[#38BDF8] hover:bg-[#5CC8FF] text-[#04101E] text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload size={15} />
                <span>Select 1 or Multiple Images</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Per-Page Controls Row */}
              <div className="rounded-2xl bg-[#071324] border border-[#1B3A5C] p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-left">
                <div>
                  <label className="text-[11px] font-mono text-[#7EA6CA] block mb-1">
                    Page {activePageIndex + 1} Discipline
                  </label>
                  <select
                    value={activePage.discipline}
                    onChange={(e) => {
                      const val = e.target.value as BlueprintDiscipline;
                      setPages((prev) =>
                        prev.map((p, idx) => (idx === activePageIndex ? { ...p, discipline: val } : p))
                      );
                    }}
                    className="w-full px-3 py-2 rounded-lg bg-[#040B14] border border-[#1B3A5C] text-xs text-white"
                  >
                    {BLUEPRINT_DISCIPLINES.map((d) => (
                      <option key={d.id} value={d.id}>
                        [{d.prefix}] {d.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-mono text-[#7EA6CA] block mb-1">
                    Page {activePageIndex + 1} Specific Annotations / Requirements (Optional)
                  </label>
                  <input
                    type="text"
                    value={activePage.customNotes}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPages((prev) =>
                        prev.map((p, idx) => (idx === activePageIndex ? { ...p, customNotes: val } : p))
                      );
                    }}
                    placeholder="e.g. Highlight load-bearing beams & ceiling height 3.2m..."
                    className="w-full px-3 py-2 rounded-lg bg-[#040B14] border border-[#1B3A5C] text-xs text-white"
                  />
                </div>
              </div>

              {/* Image & Blueprint Sheet Canvas Viewer */}
              <div
                className={`grid gap-4 ${
                  viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'
                }`}
              >
                {viewMode === 'split' && (
                  <div className="lg:col-span-4 rounded-2xl bg-[#071324] border border-[#1B3A5C] p-3.5 space-y-2 text-left">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#88A9C7]">
                      <span>SOURCE PAGE {activePageIndex + 1}</span>
                      <span className="truncate max-w-[160px]">{activePage.fileName}</span>
                    </div>
                    <div className="rounded-xl overflow-hidden bg-[#03070D] border border-[#15304C] aspect-[4/3] flex items-center justify-center">
                      <img
                        src={activePage.originalDataUrl}
                        alt={activePage.fileName}
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>
                  </div>
                )}

                <div
                  className={`${
                    viewMode === 'split' ? 'lg:col-span-8' : 'col-span-1'
                  } rounded-2xl bg-[#071324] border border-[#1B3A5C] p-3.5 space-y-2 text-left`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#5CC8FF]">
                    <span>
                      GENERATED BLUEPRINT SHEET {activePage.analysis?.sheetCode || `P-${activePageIndex + 1}`}
                    </span>
                    <span>
                      {activePage.analysis ? `SCALE ${activePage.analysis.scaleRatio}` : 'AWAITING ANALYSIS'}
                    </span>
                  </div>

                  <div className="rounded-xl overflow-hidden bg-[#030A14] border border-[#1D4268] min-h-[360px] flex items-center justify-center relative">
                    {activePage.status === 'analyzing' ? (
                      <div className="flex flex-col items-center gap-2 py-16">
                        <Loader2 size={28} className="text-[#5CC8FF] animate-spin" />
                        <span className="text-xs font-mono text-[#9EC6E8]">
                          Analyzing geometry &amp; drafting Sheet {activePageIndex + 1}...
                        </span>
                      </div>
                    ) : activePage.blueprintDataUrl ? (
                      <img
                        src={activePage.blueprintDataUrl}
                        alt={`Blueprint Page ${activePageIndex + 1}`}
                        className="w-full h-auto object-contain"
                      />
                    ) : (
                      <div className="py-16 px-6 text-center space-y-3">
                        <p className="text-xs font-mono text-[#89A8C6]">
                          Click "Generate {pages.length} Blueprint{pages.length === 1 ? '' : 's'}" above to convert all uploaded pages.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Structural Analysis Schedule for Active Page */}
              {activePage.analysis && (
                <div className="rounded-2xl bg-[#071324] border border-[#1B3A5C] p-5 space-y-4 text-left">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#15314F] pb-3">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-widest text-[#5CC8FF]">
                        Structural Callout Schedule · {activePage.analysis.sheetCode}
                      </span>
                      <h3 className="text-base font-bold text-white mt-0.5">
                        {activePage.analysis.sheetTitle}
                      </h3>
                    </div>
                    <div className="text-xs font-mono text-[#8BB1D4] tabular-nums">
                      Est. {activePage.analysis.estimatedWidth} × {activePage.analysis.estimatedHeight} ·{' '}
                      {activePage.analysis.estimatedAreaOrSpan}
                    </div>
                  </div>

                  <p className="text-xs text-[#C5DDF2] leading-relaxed">
                    {activePage.analysis.structuralSummary}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {activePage.analysis.keyElements.map((el, i) => (
                      <div
                        key={i}
                        className="p-3 rounded-xl bg-[#040B14] border border-[#183554] space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs font-mono">
                          <span className="text-[#5CC8FF] font-bold">[{el.code}]</span>
                          <span className="text-[#8DB5D8]">{el.dimensionNote}</span>
                        </div>
                        <div className="text-xs font-bold text-white">{el.label}</div>
                        <div className="text-[11px] text-[#7B9EBF]">{el.material}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Saved Multi-Page Packages */}
          {savedProjects.length > 0 && (
            <div className="rounded-2xl bg-[#071324] border border-[#1B3A5C] p-5 space-y-3 text-left">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[#5CC8FF] font-bold">
                <FolderOpen size={14} />
                <span>Saved Blueprint Packages ({savedProjects.length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {savedProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="p-3.5 rounded-xl bg-[#040B14] border border-[#183554] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{proj.projectName}</div>
                      <div className="text-[11px] font-mono text-[#7C9FC2] tabular-nums">
                        {proj.pageCount} sheet{proj.pageCount === 1 ? '' : 's'} · {proj.theme}
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        if (!user?.uid) return;
                        await authFetch(`/api/blueprint/projects/${encodeURIComponent(proj.id)}?userId=${encodeURIComponent(user.uid)}`, {
                          method: 'DELETE',
                        });
                        await loadSavedProjects();
                      }}
                      className="p-1.5 text-[#7C9FC2] hover:text-red-400 cursor-pointer"
                      title="Delete Saved Package"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default BlueprintStudio;
