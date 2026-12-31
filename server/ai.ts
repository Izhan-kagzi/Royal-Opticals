import { GoogleGenAI } from '@google/genai';
import { Product } from './types';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function summarizeCatalogForPrompt(products: Product[]): string {
  return products
    .map(
      (p) =>
        `ID:${p.id} | Name:${p.name} | Brand:${p.brand} | Category:${p.category} | Gender:${p.gender} | Price:₹${p.price} (MRP ₹${p.originalPrice}) | Shape:${p.frameShape} | Material:${p.frameMaterial} | Size:${p.size} | Colors:${p.colors.map((c) => c.name).join(', ')} | FaceShapes:${p.suitableFaceShapes.join(', ')} | Rating:${p.rating} | Stock:${p.stock}`
    )
    .join('\n');
}

export interface StylistChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export interface StylistResponse {
  reply: string;
  recommendations: { productId: string; reason: string }[];
  followUpQuestions: string[];
}

export async function runAiEyewearStylist(
  messages: StylistChatMessage[],
  products: Product[],
  preferences?: Record<string, string>
): Promise<StylistResponse> {
  const ai = getGeminiClient();
  const catalogContext = summarizeCatalogForPrompt(products);
  const prefsLine = preferences
    ? `Known user preferences: ${JSON.stringify(preferences)}`
    : 'No explicit preferences captured yet.';

  const systemInstruction = [
    'You are the senior eyewear stylist at Royal Optical, an international luxury optical house.',
    'ONLY recommend products that literally appear in the catalog below using their exact ID, name, and INR price. Never invent fictional products or prices.',
    'Give refined, concise, genuinely helpful styling advice considering face shape, usage (daily, office, screen, driving, fashion), budget, frame material, and color.',
    'If the user has not told you their face shape, budget, or usage, gently ask 1-2 short follow-up questions in followUpQuestions.',
    'Select up to 4 most suitable products in recommendations with a crisp 1-sentence reason referencing why each matches the user.',
    prefsLine,
    'REAL ROYAL OPTICAL PRODUCT CATALOG:',
    catalogContext,
  ].join('\n\n');

  const conversationTranscript = messages
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'Customer' : 'Stylist'}: ${m.text}`)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: systemInstruction,
    input: conversationTranscript,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: { type: 'string', description: 'Warm, concise styling response grounded strictly in the real catalog.' },
          recommendations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                productId: { type: 'string', description: 'Exact ID from the catalog, e.g. ro-101.' },
                reason: { type: 'string', description: 'Short tailored reason why this frame suits the customer.' },
              },
              required: ['productId', 'reason'],
            },
          },
          followUpQuestions: {
            type: 'array',
            items: { type: 'string' },
            description: 'Up to 3 short optional clickable follow-up prompts for the customer.',
          },
        },
        required: ['reply', 'recommendations', 'followUpQuestions'],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Empty response received from the eyewear stylist model.');
  }
  const parsed = JSON.parse(raw) as StylistResponse;
  const validIds = new Set(products.map((p) => p.id));
  return {
    reply: parsed.reply || 'Here are frames selected from the Royal Optical collection.',
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations.filter((r) => validIds.has(r.productId)).slice(0, 4)
      : [],
    followUpQuestions: Array.isArray(parsed.followUpQuestions)
      ? parsed.followUpQuestions.slice(0, 3)
      : [],
  };
}

export interface FaceAnalysisResult {
  faceShape: 'Round' | 'Oval' | 'Square' | 'Heart' | 'Diamond' | 'Oblong';
  confidenceNote: string;
  proportions: {
    foreheadWidth: string;
    cheekboneWidth: string;
    jawlineWidth: string;
    faceLength: string;
    widthToLengthRatio: string;
  };
  explanation: string;
  recommendedStyles: string[];
  stylesToAvoid: string[];
  recommendedProductIds: string[];
  disclaimer: string;
}

export async function runFaceShapeAnalysis(
  base64Image: string,
  mimeType: string,
  products: Product[]
): Promise<FaceAnalysisResult> {
  const ai = getGeminiClient();
  const catalogContext = summarizeCatalogForPrompt(
    products.filter((p) => p.category !== 'contact-lenses' && p.category !== 'accessories')
  );

  const systemInstruction = [
    'You are an optical proportion analyst for Royal Optical.',
    'Carefully examine the uploaded portrait photo to estimate the person’s facial geometry and classify their face shape into one of: Round, Oval, Square, Heart, Diamond, Oblong.',
    'Estimate descriptive relative measurements (foreheadWidth, cheekboneWidth, jawlineWidth, faceLength, widthToLengthRatio — e.g. "Moderate (~13.2 cm est.)", "Broadest zone", "1 : 1.38 est.").',
    'Select 3 to 4 matching product IDs strictly from the Royal Optical catalog below whose suitableFaceShapes match.',
    'Always frame this clearly as a visual styling estimate, not a clinical or professional optometric measurement.',
    'CATALOG:',
    catalogContext,
  ].join('\n\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: systemInstruction,
    store: false,
    input: [
      {
        type: 'image',
        mime_type: mimeType as 'image/jpeg' | 'image/png' | 'image/webp',
        data: base64Image,
      },
      {
        type: 'text',
        text: 'Analyze this portrait and estimate the face shape, relative facial proportions, ideal frame styles, styles to soften/avoid, and exact matching product IDs from the Royal Optical catalog.',
      },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          faceShape: {
            type: 'string',
            description: 'Must be one of: Round, Oval, Square, Heart, Diamond, Oblong',
          },
          confidenceNote: { type: 'string' },
          proportions: {
            type: 'object',
            properties: {
              foreheadWidth: { type: 'string' },
              cheekboneWidth: { type: 'string' },
              jawlineWidth: { type: 'string' },
              faceLength: { type: 'string' },
              widthToLengthRatio: { type: 'string' },
            },
            required: ['foreheadWidth', 'cheekboneWidth', 'jawlineWidth', 'faceLength', 'widthToLengthRatio'],
          },
          explanation: { type: 'string' },
          recommendedStyles: { type: 'array', items: { type: 'string' } },
          stylesToAvoid: { type: 'array', items: { type: 'string' } },
          recommendedProductIds: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'faceShape',
          'confidenceNote',
          'proportions',
          'explanation',
          'recommendedStyles',
          'stylesToAvoid',
          'recommendedProductIds',
        ],
      },
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Could not parse face analysis output.');
  }
  const parsed = JSON.parse(raw) as Omit<FaceAnalysisResult, 'disclaimer'>;
  const validShapes = ['Round', 'Oval', 'Square', 'Heart', 'Diamond', 'Oblong'] as const;
  const safeShape = validShapes.includes(parsed.faceShape) ? parsed.faceShape : 'Oval';
  const validIds = new Set(products.map((p) => p.id));
  let matchedIds = (parsed.recommendedProductIds || []).filter((id) => validIds.has(id)).slice(0, 4);
  if (matchedIds.length === 0) {
    matchedIds = products
      .filter((p) => p.suitableFaceShapes.includes(safeShape) && p.tryOnSupported)
      .slice(0, 4)
      .map((p) => p.id);
  }

  return {
    ...parsed,
    faceShape: safeShape,
    recommendedProductIds: matchedIds,
    disclaimer:
      'Face-shape detection is an AI visual styling estimate based on photo perspective and lighting — not a professional optometric or pupillary distance measurement.',
  };
}
