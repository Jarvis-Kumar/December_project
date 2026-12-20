export type BlueprintDiscipline =
  | 'architectural'
  | 'structural'
  | 'mechanical-mep'
  | 'industrial-cad'
  | 'site-landscape';

export type BlueprintTheme =
  | 'classic-cyanotype'
  | 'midnight-cad'
  | 'technical-white'
  | 'amber-schematic';

export interface BlueprintCallout {
  code: string;
  label: string;
  material: string;
  dimensionNote: string;
  xPct: number; // 10..90 percentage across drawing area
  yPct: number; // 12..82 percentage down drawing area
}

export interface BlueprintPageAnalysis {
  sheetNumber: number;
  sheetCode: string; // e.g., A-01
  sheetTitle: string;
  discipline: BlueprintDiscipline;
  scaleRatio: string;
  estimatedWidth: string;
  estimatedHeight: string;
  estimatedAreaOrSpan: string;
  structuralSummary: string;
  keyElements: BlueprintCallout[];
  engineeringNotes: string[];
  analyzerEngine: string;
}

export interface BlueprintPageItem {
  id: string;
  pageNumber: number;
  fileName: string;
  originalDataUrl: string;
  widthPx: number;
  heightPx: number;
  discipline: BlueprintDiscipline;
  customNotes: string;
  status: 'pending' | 'analyzing' | 'ready' | 'error';
  analysis: BlueprintPageAnalysis | null;
  blueprintDataUrl: string | null;
  errorMessage?: string;
}

export interface BlueprintProjectRecord {
  id: string;
  ownerId: string;
  projectName: string;
  clientOrFirm: string;
  theme: BlueprintTheme;
  pageCount: number;
  pages: Array<{
    id: string;
    pageNumber: number;
    fileName: string;
    discipline: BlueprintDiscipline;
    customNotes: string;
    analysis: BlueprintPageAnalysis | null;
    blueprintDataUrl?: string | null;
  }>;
  createdAt: number;
  updatedAt: number;
}

export interface EnterpriseDealInquiry {
  id: string;
  contactName: string;
  companyName: string;
  email: string;
  purpose: string;
  teamSize: string;
  estimatedMonthlyVolume: string;
  budgetOrDealNotes: string;
  userId?: string;
  status: 'received' | 'reviewing' | 'quoted';
  createdAt: string;
}

export const BLUEPRINT_TOKENS_PER_PAGE = 8;

export const BLUEPRINT_DISCIPLINES: { id: BlueprintDiscipline; label: string; prefix: string }[] = [
  { id: 'architectural', label: 'Architectural Plan & Elevation', prefix: 'A' },
  { id: 'structural', label: 'Structural Framing & Load', prefix: 'S' },
  { id: 'mechanical-mep', label: 'MEP / Systems Schematic', prefix: 'M' },
  { id: 'industrial-cad', label: 'Industrial / Product CAD', prefix: 'P' },
  { id: 'site-landscape', label: 'Site & Civil Layout', prefix: 'C' },
];

export const BLUEPRINT_THEMES: {
  id: BlueprintTheme;
  label: string;
  bgHex: string;
  gridHex: string;
  majorGridHex: string;
  inkHex: string;
  accentHex: string;
  invertImageLuminance: boolean;
}[] = [
  {
    id: 'classic-cyanotype',
    label: 'Classic Cyanotype',
    bgHex: '#0A2E6E',
    gridHex: 'rgba(130, 195, 255, 0.14)',
    majorGridHex: 'rgba(165, 218, 255, 0.30)',
    inkHex: '#F0F7FF',
    accentHex: '#6AD4FF',
    invertImageLuminance: false,
  },
  {
    id: 'midnight-cad',
    label: 'Midnight CAD',
    bgHex: '#061224',
    gridHex: 'rgba(86, 178, 230, 0.12)',
    majorGridHex: 'rgba(106, 212, 255, 0.28)',
    inkHex: '#E6F4FF',
    accentHex: '#38BDF8',
    invertImageLuminance: false,
  },
  {
    id: 'technical-white',
    label: 'Technical White',
    bgHex: '#F7FAFC',
    gridHex: 'rgba(15, 45, 92, 0.08)',
    majorGridHex: 'rgba(15, 45, 92, 0.20)',
    inkHex: '#0B2545',
    accentHex: '#1D4ED8',
    invertImageLuminance: true,
  },
  {
    id: 'amber-schematic',
    label: 'Obsidian Schematic',
    bgHex: '#11100E',
    gridHex: 'rgba(245, 185, 95, 0.10)',
    majorGridHex: 'rgba(245, 185, 95, 0.26)',
    inkHex: '#FEF3C7',
    accentHex: '#F59E0B',
    invertImageLuminance: false,
  },
];
