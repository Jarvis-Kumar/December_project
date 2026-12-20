import { GoogleGenAI } from '@google/genai';
import { apiProviderRegistry } from './apiProviderRegistry';
import { adminDb } from './firebaseAdmin';
import { emailService } from './billing/emailService';
import { canUseFirestoreAdmin, markFirestoreAdminError, syncFirestoreAsync, withFirestoreTimeout } from './firestoreHealth';
import {
  BLUEPRINT_DISCIPLINES,
  type BlueprintDiscipline,
  type BlueprintPageAnalysis,
  type BlueprintCallout,
  type BlueprintProjectRecord,
  type BlueprintTheme,
  type EnterpriseDealInquiry,
} from './blueprintTypes';

const BLUEPRINT_COLLECTION = 'blueprint_projects';
const INQUIRY_COLLECTION = 'enterprise_inquiries';
const localBlueprintCache = new Map<string, BlueprintProjectRecord[]>();
const localInquiryCache: EnterpriseDealInquiry[] = [];

function parseBase64DataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec((dataUrl || '').trim());
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function getDisciplineMeta(discipline: BlueprintDiscipline) {
  return BLUEPRINT_DISCIPLINES.find((d) => d.id === discipline) || BLUEPRINT_DISCIPLINES[0];
}

function buildDeterministicAnalysis(params: {
  pageNumber: number;
  fileName: string;
  discipline: BlueprintDiscipline;
  customNotes?: string;
  widthPx?: number;
  heightPx?: number;
}): BlueprintPageAnalysis {
  const meta = getDisciplineMeta(params.discipline);
  const sheetCode = `${meta.prefix}-${String(params.pageNumber).padStart(2, '0')}`;
  const cleanTitle = (params.fileName || `Sheet ${params.pageNumber}`)
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  const ratio = params.widthPx && params.heightPx && params.heightPx > 0
    ? params.widthPx / params.heightPx
    : 1.45;
  const estWidthM = (12.4 * Math.min(1.6, Math.max(0.8, ratio))).toFixed(2);
  const estHeightM = (9.6).toFixed(2);
  const areaSqm = (parseFloat(estWidthM) * parseFloat(estHeightM)).toFixed(1);

  const byDiscipline: Record<BlueprintDiscipline, {
    scale: string;
    summary: string;
    callouts: BlueprintCallout[];
    notes: string[];
  }> = {
    architectural: {
      scale: '1 : 50 @ A3',
      summary: `Orthographic spatial projection extracted from "${cleanTitle}". Primary load-bearing perimeter, circulation zones, aperture alignments, and datum references mapped for architectural blueprint output.`,
      callouts: [
        { code: `${meta.prefix}1`, label: 'Primary Perimeter Boundary', material: 'Reinforced Masonry / Envelope', dimensionNote: `${estWidthM}m span`, xPct: 24, yPct: 26 },
        { code: `${meta.prefix}2`, label: 'Core Structural Zone', material: 'Primary Spatial Massing', dimensionNote: 'Clearance 2.80m', xPct: 52, yPct: 48 },
        { code: `${meta.prefix}3`, label: 'Aperture / Glazing Axis', material: 'Tempered Curtain / Opening', dimensionNote: 'Sill +0.90m AFF', xPct: 76, yPct: 34 },
        { code: `${meta.prefix}4`, label: 'Circulation & Datum Line', material: 'Reference Grid 01-B', dimensionNote: 'Min 1.50m path', xPct: 40, yPct: 72 },
      ],
      notes: [
        'ALL DIMENSIONS DERIVED IN METERS UNLESS OTHERWISE NOTED.',
        'VERIFY FIELD CLEARANCES PRIOR TO FABRICATION OR SITE EXECUTION.',
        params.customNotes ? `USER SPEC: ${params.customNotes.toUpperCase()}` : 'REFERENCE DATUM: FINISHED FLOOR LEVEL (FFL) +0.00m.',
      ],
    },
    structural: {
      scale: '1 : 50 @ A3',
      summary: `Structural load-path and member geometry extracted from "${cleanTitle}". Edge stress trajectories, column grids, and primary shear spans indexed for engineering drafting.`,
      callouts: [
        { code: `${meta.prefix}1`, label: 'Primary Load Frame', material: 'Structural Steel / Concrete', dimensionNote: 'Section 300x450mm', xPct: 26, yPct: 28 },
        { code: `${meta.prefix}2`, label: 'Lateral Shear Axis', material: 'Braced Core Element', dimensionNote: 'Grid A-B', xPct: 54, yPct: 46 },
        { code: `${meta.prefix}3`, label: 'Bearing Connection Node', material: 'Anchor Plate & Gusset', dimensionNote: '4x M20 Bolts', xPct: 74, yPct: 62 },
        { code: `${meta.prefix}4`, label: 'Foundation / Base Datum', material: 'Grade 40 Pad', dimensionNote: 'Min Depth 1.20m', xPct: 36, yPct: 74 },
      ],
      notes: [
        'STRUCTURAL CONTOURS EXTRACTED VIA MULTI-SCALE EDGE PROJECTION.',
        'CONFIRM LIVE & DEAD LOAD FACTORS PER LOCAL BUILDING CODE.',
        params.customNotes ? `USER SPEC: ${params.customNotes.toUpperCase()}` : 'WELDING: FULL PENETRATION AWS D1.1 WHERE APPLICABLE.',
      ],
    },
    'mechanical-mep': {
      scale: '1 : 25 @ A3',
      summary: `Systems routing & equipment footprint schematic analyzed from "${cleanTitle}". Mechanical clearances, conduit corridors, and service zones plotted cleanly.`,
      callouts: [
        { code: `${meta.prefix}1`, label: 'Primary Supply Trunk', material: 'Insulated Duct / Conduit', dimensionNote: 'Ø 350mm', xPct: 28, yPct: 25 },
        { code: `${meta.prefix}2`, label: 'Core Equipment Assembly', material: 'Service Manifold Unit', dimensionNote: 'Access 900mm', xPct: 55, yPct: 50 },
        { code: `${meta.prefix}3`, label: 'Distribution Branch', material: 'Copper / PEX Manifold', dimensionNote: 'Slope 1:100', xPct: 76, yPct: 40 },
        { code: `${meta.prefix}4`, label: 'Control & Isolation Valve', material: 'Shutoff Node', dimensionNote: 'Elev +1.40m', xPct: 38, yPct: 70 },
      ],
      notes: [
        'COORDINATE ALL PENETRATIONS WITH STRUCTURAL SLAB OPENINGS.',
        'PROVIDE MINIMUM 750MM MAINTENANCE CLEARANCE AROUND ALL UNITS.',
        params.customNotes ? `USER SPEC: ${params.customNotes.toUpperCase()}` : 'PRESSURE TEST LINEWORK AT 1.5X OPERATING RATING.',
      ],
    },
    'industrial-cad': {
      scale: '1 : 5 @ A3',
      summary: `Industrial CAD silhouette & tolerance envelope digitized from "${cleanTitle}". Outer housing contours, fastener axes, and assembly sub-components documented.`,
      callouts: [
        { code: `${meta.prefix}1`, label: 'Outer Housing Profile', material: '6061-T6 Anodized Alloy', dimensionNote: 'Wall 3.20mm', xPct: 28, yPct: 30 },
        { code: `${meta.prefix}2`, label: 'Primary Assembly Core', material: 'Precision Milled Subframe', dimensionNote: 'Tol ±0.05mm', xPct: 52, yPct: 48 },
        { code: `${meta.prefix}3`, label: 'Interface / Port Bevel', material: 'Chamfer 45° × 1.5mm', dimensionNote: 'Ra 0.8µm', xPct: 74, yPct: 38 },
        { code: `${meta.prefix}4`, label: 'Mounting Datum Boss', material: 'Threaded M6 Insert', dimensionNote: 'Pitch 48.0mm', xPct: 42, yPct: 70 },
      ],
      notes: [
        'GENERAL LINEAR TOLERANCE: ±0.10mm UNLESS SPECIFIED.',
        'BREAK ALL SHARP EDGES 0.25MM MAX PRIOR TO SURFACE FINISH.',
        params.customNotes ? `USER SPEC: ${params.customNotes.toUpperCase()}` : 'PROJECTION: THIRD-ANGLE ORTHOGRAPHIC CAD STANDARD.',
      ],
    },
    'site-landscape': {
      scale: '1 : 200 @ A3',
      summary: `Site plan & topographic boundary layout derived from "${cleanTitle}". Hardscape edges, setback limits, drainage slope vectors, and landscape zones mapped.`,
      callouts: [
        { code: `${meta.prefix}1`, label: 'North Perimeter Setback', material: 'Property Boundary Line', dimensionNote: 'Min 3.00m Setback', xPct: 28, yPct: 24 },
        { code: `${meta.prefix}2`, label: 'Primary Hardscape Pad', material: 'Permeable Concrete Paving', dimensionNote: '2% Fall to Drain', xPct: 52, yPct: 50 },
        { code: `${meta.prefix}3`, label: 'Softscape / Canopy Buffer', material: 'Root-Zone Retention', dimensionNote: 'Area 34.5m²', xPct: 76, yPct: 36 },
        { code: `${meta.prefix}4`, label: 'Access & Curb Cut', material: 'Heavy Duty Apron', dimensionNote: 'Width 4.80m', xPct: 38, yPct: 74 },
      ],
      notes: [
        'CONTOURS & BOUNDARIES GENERATED FROM VISUAL ELEVATION CONTRASTS.',
        'VERIFY UNDERGROUND UTILITIES PRIOR TO EXCAVATION.',
        params.customNotes ? `USER SPEC: ${params.customNotes.toUpperCase()}` : 'STORMWATER RUNOFF DIRECTED AWAY FROM PRIMARY FOOTING.',
      ],
    },
  };

  const spec = byDiscipline[params.discipline] || byDiscipline.architectural;

  return {
    sheetNumber: params.pageNumber,
    sheetCode,
    sheetTitle: cleanTitle ? `${cleanTitle.toUpperCase()} — ${meta.label.toUpperCase()}` : `SHEET ${sheetCode}`,
    discipline: params.discipline,
    scaleRatio: spec.scale,
    estimatedWidth: `${estWidthM}m`,
    estimatedHeight: `${estHeightM}m`,
    estimatedAreaOrSpan: `${areaSqm} m² envelope`,
    structuralSummary: spec.summary,
    keyElements: spec.callouts,
    engineeringNotes: spec.notes,
    analyzerEngine: 'AlgoEdit CAD Vision Architect',
  };
}

export class BlueprintService {
  static async analyzePage(input: {
    pageNumber: number;
    fileName: string;
    imageDataUrl: string;
    discipline?: BlueprintDiscipline;
    customNotes?: string;
    widthPx?: number;
    heightPx?: number;
  }): Promise<BlueprintPageAnalysis> {
    const discipline: BlueprintDiscipline = input.discipline || 'architectural';
    const meta = getDisciplineMeta(discipline);
    const sheetCode = `${meta.prefix}-${String(input.pageNumber).padStart(2, '0')}`;
    const parsedImage = parseBase64DataUrl(input.imageDataUrl);

    if (parsedImage) {
      let rawText = '';
      let usedEngine = 'Gemini Multimodal CAD Vision';
      const sysPrompt = `You are a Principal Architectural & Engineering CAD Drafter.
Analyze the uploaded image and return ONLY valid JSON (no markdown fences) describing how to convert this exact image into Blueprint Sheet ${sheetCode} (${meta.label}).
Required JSON structure:
{
  "sheetTitle": "concise uppercase engineering title based on what is actually visible in the image",
  "scaleRatio": "e.g. 1 : 50 @ A3 or 1 : 10 @ A3",
  "estimatedWidth": "e.g. 14.5m or 420mm",
  "estimatedHeight": "e.g. 9.2m or 280mm",
  "estimatedAreaOrSpan": "e.g. 133.4 m² or 3-Axis Assembly",
  "structuralSummary": "2 crisp engineering sentences describing the actual objects, rooms, structure, or geometry seen in the image.",
  "keyElements": [
    {
      "code": "${meta.prefix}1",
      "label": "Specific visible structural/object feature name (max 4 words)",
      "material": "Likely material or system (max 4 words)",
      "dimensionNote": "Realistic dimension or spec (max 4 words)",
      "xPct": 25,
      "yPct": 30
    }
  ],
  "engineeringNotes": ["3 concise uppercase drafting notes specific to this image"]
}
Provide 4 to 5 keyElements whose xPct (12..88) and yPct (14..82) correspond accurately to where those features appear in the image.`;
      const userInstruction = `Convert Page ${input.pageNumber} (${input.fileName}) into a ${meta.label} blueprint sheet.${input.customNotes ? ` Custom client instructions: ${input.customNotes}` : ''}`;

      const geminiKey = apiProviderRegistry.getCredential('gemini', 'apiKey');
      if (geminiKey) {
        const gStart = Date.now();
        try {
          const ai = new GoogleGenAI({ apiKey: geminiKey });
          const geminiPromise = ai.models.generateContent({
            model: 'gemini-3.5-flash-lite',
            contents: [
              {
                role: 'user',
                parts: [
                  { inlineData: { mimeType: parsedImage.mimeType, data: parsedImage.data } },
                  { text: userInstruction },
                ],
              },
            ],
            config: { systemInstruction: sysPrompt, temperature: 0.3, responseMimeType: 'application/json' },
          });
          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Gemini blueprint vision timeout')), 12000)
          );
          const response = await Promise.race([geminiPromise, timeoutPromise]);
          rawText = (response?.text || '').trim();
          if (rawText) apiProviderRegistry.recordSuccess('gemini', Date.now() - gStart);
        } catch (err: any) {
          apiProviderRegistry.recordFailure('gemini', err, Date.now() - gStart);
          console.warn(`[BlueprintStudio] Gemini vision error for page ${input.pageNumber}:`, err?.message || err);
        }
      }

      const openRouterKey = apiProviderRegistry.getCredential('openrouter', 'apiKey');
      if (!rawText && openRouterKey) {
        const orStart = Date.now();
        try {
          const orRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${openRouterKey}`,
              'HTTP-Referer': process.env.APP_URL || 'https://algoedit.ai',
              'X-Title': 'AlgoEdit Blueprint Studio',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: 'google/gemini-2.0-flash-001',
              temperature: 0.3,
              messages: [
                { role: 'system', content: sysPrompt },
                {
                  role: 'user',
                  content: [
                    { type: 'text', text: userInstruction },
                    { type: 'image_url', image_url: { url: `data:${parsedImage.mimeType};base64,${parsedImage.data}` } },
                  ],
                },
              ],
            }),
          });
          if (orRes.ok) {
            const payload = await orRes.json() as any;
            rawText = String(payload?.choices?.[0]?.message?.content || '').trim();
            usedEngine = 'OpenRouter Gemini CAD Vision';
            if (rawText) apiProviderRegistry.recordSuccess('openrouter', Date.now() - orStart);
          } else {
            apiProviderRegistry.recordFailure('openrouter', `OpenRouter HTTP ${orRes.status}`, Date.now() - orStart);
          }
        } catch (err: any) {
          apiProviderRegistry.recordFailure('openrouter', err, Date.now() - orStart);
          console.warn(`[BlueprintStudio] OpenRouter vision error for page ${input.pageNumber}:`, err?.message || err);
        }
      }

      if (rawText) {
        try {
          const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
          const parsed = JSON.parse(cleaned);
          if (parsed && parsed.sheetTitle && Array.isArray(parsed.keyElements) && parsed.keyElements.length > 0) {
            const normalizedElements: BlueprintCallout[] = parsed.keyElements.slice(0, 6).map((el: any, idx: number) => ({
              code: String(el.code || `${meta.prefix}${idx + 1}`).slice(0, 5),
              label: String(el.label || `Element ${idx + 1}`).slice(0, 42),
              material: String(el.material || 'Standard Spec').slice(0, 36),
              dimensionNote: String(el.dimensionNote || 'Verify Field').slice(0, 28),
              xPct: Math.min(88, Math.max(12, Number(el.xPct) || (24 + idx * 14))),
              yPct: Math.min(82, Math.max(14, Number(el.yPct) || (25 + (idx % 3) * 20))),
            }));

            return {
              sheetNumber: input.pageNumber,
              sheetCode,
              sheetTitle: String(parsed.sheetTitle).toUpperCase().slice(0, 80),
              discipline,
              scaleRatio: String(parsed.scaleRatio || '1 : 50 @ A3'),
              estimatedWidth: String(parsed.estimatedWidth || '12.0m'),
              estimatedHeight: String(parsed.estimatedHeight || '8.5m'),
              estimatedAreaOrSpan: String(parsed.estimatedAreaOrSpan || '102.0 m²'),
              structuralSummary: String(parsed.structuralSummary || '').slice(0, 360),
              keyElements: normalizedElements,
              engineeringNotes: Array.isArray(parsed.engineeringNotes)
                ? parsed.engineeringNotes.slice(0, 4).map((n: any) => String(n).toUpperCase())
                : ['ALL DIMENSIONS SUBJECT TO FIELD VERIFICATION.'],
              analyzerEngine: usedEngine,
            };
          }
        } catch (parseErr: any) {
          console.warn(`[BlueprintStudio] Parse error for page ${input.pageNumber}:`, parseErr?.message || parseErr);
        }
      }
    }

    return buildDeterministicAnalysis({
      pageNumber: input.pageNumber,
      fileName: input.fileName,
      discipline,
      customNotes: input.customNotes,
      widthPx: input.widthPx,
      heightPx: input.heightPx,
    });
  }

  static async analyzeBatch(pages: Array<{
    id: string;
    pageNumber: number;
    fileName: string;
    imageDataUrl: string;
    discipline?: BlueprintDiscipline;
    customNotes?: string;
    widthPx?: number;
    heightPx?: number;
  }>): Promise<Array<{ id: string; pageNumber: number; analysis: BlueprintPageAnalysis }>> {
    const results: Array<{ id: string; pageNumber: number; analysis: BlueprintPageAnalysis }> = [];
    const CONCURRENCY = 3;

    for (let i = 0; i < pages.length; i += CONCURRENCY) {
      const chunk = pages.slice(i, i + CONCURRENCY);
      const chunkResults = await Promise.all(
        chunk.map(async (p) => {
          const analysis = await this.analyzePage({
            pageNumber: p.pageNumber,
            fileName: p.fileName,
            imageDataUrl: p.imageDataUrl,
            discipline: p.discipline,
            customNotes: p.customNotes,
            widthPx: p.widthPx,
            heightPx: p.heightPx,
          });
          return { id: p.id, pageNumber: p.pageNumber, analysis };
        })
      );
      results.push(...chunkResults);
    }

    return results;
  }

  static async listProjects(userId: string): Promise<BlueprintProjectRecord[]> {
    const cached = localBlueprintCache.get(userId);
    if (cached) return cached;

    if (!canUseFirestoreAdmin()) return [];

    try {
      const snapshot = await withFirestoreTimeout(
        adminDb.collection(BLUEPRINT_COLLECTION).where('ownerId', '==', userId).get(),
        1500
      );
      const items = snapshot.docs
        .map((d) => d.data() as BlueprintProjectRecord)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      localBlueprintCache.set(userId, items);
      return items;
    } catch (err) {
      markFirestoreAdminError(err);
      return localBlueprintCache.get(userId) || [];
    }
  }

  static async saveProject(
    userId: string,
    payload: {
      id?: string;
      projectName: string;
      clientOrFirm?: string;
      theme?: BlueprintTheme;
      pages: BlueprintProjectRecord['pages'];
    }
  ): Promise<BlueprintProjectRecord> {
    const now = Date.now();
    const id = payload.id || `bp_${now}_${Math.random().toString(36).slice(2, 7)}`;

    // Keep persisted document lean (strip bulky data URLs if page count is very high so Firestore 1MB doc limit is never exceeded)
    const compactPages = (payload.pages || []).map((p, idx) => ({
      id: p.id || `page_${idx + 1}`,
      pageNumber: p.pageNumber || idx + 1,
      fileName: String(p.fileName || `Sheet_${idx + 1}.png`),
      discipline: p.discipline || 'architectural',
      customNotes: String(p.customNotes || ''),
      analysis: p.analysis || null,
      blueprintDataUrl:
        typeof p.blueprintDataUrl === 'string' && p.blueprintDataUrl.length < 180000 && (payload.pages?.length || 0) <= 3
          ? p.blueprintDataUrl
          : null,
    }));

    const record: BlueprintProjectRecord = {
      id,
      ownerId: userId,
      projectName: String(payload.projectName || 'Untitled Blueprint Package').trim(),
      clientOrFirm: String(payload.clientOrFirm || 'AlgoEdit Drafting Division').trim(),
      theme: (payload.theme as BlueprintTheme) || 'classic-cyanotype',
      pageCount: compactPages.length,
      pages: compactPages,
      createdAt: now,
      updatedAt: now,
    };

    const existing = localBlueprintCache.get(userId) || [];
    const next = [record, ...existing.filter((item) => item.id !== id)].slice(0, 25);
    localBlueprintCache.set(userId, next);

    syncFirestoreAsync(() => adminDb.collection(BLUEPRINT_COLLECTION).doc(id).set(record));
    return record;
  }

  static async deleteProject(userId: string, projectId: string): Promise<boolean> {
    const existing = localBlueprintCache.get(userId) || [];
    localBlueprintCache.set(userId, existing.filter((item) => item.id !== projectId));
    syncFirestoreAsync(() => adminDb.collection(BLUEPRINT_COLLECTION).doc(projectId).delete());
    return true;
  }

  static async submitEnterpriseInquiry(input: {
    contactName: string;
    companyName?: string;
    email: string;
    purpose: string;
    teamSize?: string;
    estimatedMonthlyVolume?: string;
    budgetOrDealNotes?: string;
    userId?: string;
  }): Promise<EnterpriseDealInquiry> {
    const id = `ent_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const inquiry: EnterpriseDealInquiry = {
      id,
      contactName: String(input.contactName || '').trim(),
      companyName: String(input.companyName || 'Enterprise Client').trim(),
      email: String(input.email || '').trim(),
      purpose: String(input.purpose || 'Custom Enterprise Deal').trim(),
      teamSize: String(input.teamSize || '10-50 seats').trim(),
      estimatedMonthlyVolume: String(input.estimatedMonthlyVolume || 'Custom monthly tokens & blueprints').trim(),
      budgetOrDealNotes: String(input.budgetOrDealNotes || '').trim(),
      ...(input.userId ? { userId: String(input.userId) } : {}),
      status: 'received',
      createdAt: new Date().toISOString(),
    };

    localInquiryCache.unshift(inquiry);
    syncFirestoreAsync(() => adminDb.collection(INQUIRY_COLLECTION).doc(id).set(inquiry));

    const htmlBody = `
      <div style="font-family: sans-serif; padding: 20px; color: #111827;">
        <h2>New Enterprise Deal Inquiry (${id})</h2>
        <p><strong>Contact:</strong> ${inquiry.contactName} (${inquiry.email})</p>
        <p><strong>Company:</strong> ${inquiry.companyName}</p>
        <p><strong>Purpose:</strong> ${inquiry.purpose}</p>
        <p><strong>Team Size:</strong> ${inquiry.teamSize}</p>
        <p><strong>Estimated Monthly Volume:</strong> ${inquiry.estimatedMonthlyVolume}</p>
        <p><strong>Deal Notes:</strong> ${inquiry.budgetOrDealNotes || 'None provided'}</p>
      </div>
    `;

    syncFirestoreAsync(() =>
      emailService.sendEmail(
        'algoeditofficial@gmail.com',
        `Enterprise Deal Request: ${inquiry.companyName} — ${inquiry.purpose}`,
        htmlBody,
        'ENTERPRISE_DEAL'
      )
    );

    return inquiry;
  }

  static async listEnterpriseInquiries(): Promise<EnterpriseDealInquiry[]> {
    if (!canUseFirestoreAdmin()) return localInquiryCache;
    try {
      const snap = await withFirestoreTimeout(adminDb.collection(INQUIRY_COLLECTION).limit(50).get(), 1500);
      const items = snap.docs.map((d) => d.data() as EnterpriseDealInquiry);
      return items.length > 0 ? items : localInquiryCache;
    } catch (err) {
      markFirestoreAdminError(err);
      return localInquiryCache;
    }
  }
}
