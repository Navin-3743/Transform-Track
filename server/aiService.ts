import { GoogleGenAI } from '@google/genai';

function getClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY' || key.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function isAIAvailable(): boolean {
  return getClient() !== null;
}

export async function analyzeFoodPhoto(base64Data: string, mimeType: string, notes?: string) {
  const ai = getClient();
  if (!ai) {
    throw new Error('AI_NOT_CONFIGURED');
  }
  const prompt = `Identify the food items visible in this meal photo and estimate reasonable portion sizes and nutrition values. Emphasize Indian/South Asian dishes where applicable. Remember these are visual ESTIMATES only, never exact measurements. ${notes ? `User note: ${notes}` : ''}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: [
      { type: 'image', mime_type: mimeType || 'image/jpeg', data: base64Data },
      { type: 'text', text: prompt },
    ],
    system_instruction:
      'Return structured JSON with detected food items and estimated nutrition. Always keep estimates realistic and conservative.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                estimatedGrams: { type: 'number' },
                calories: { type: 'number' },
                proteinG: { type: 'number' },
                carbsG: { type: 'number' },
                fatG: { type: 'number' },
                fiberG: { type: 'number' },
                confidence: { type: 'string' },
              },
              required: ['name', 'estimatedGrams', 'calories', 'proteinG', 'carbsG', 'fatG'],
            },
          },
          disclaimer: { type: 'string' },
        },
        required: ['summary', 'items', 'disclaimer'],
      },
    },
  });

  const text = interaction.output_text?.trim() || '{}';
  return JSON.parse(text);
}

export async function getFitnessInsights(prompt: string, contextSummary: string) {
  const ai = getClient();
  if (!ai) {
    throw new Error('AI_NOT_CONFIGURED');
  }
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `User Fitness Context:\n${contextSummary}\n\nRequest:\n${prompt}`,
    system_instruction:
      'You are a practical, evidence-based nutrition and strength coach helping a user focused on sustainable fat loss and muscle preservation in India. Be concise, supportive, non-judgmental, avoid extreme deficits or medical diagnoses, use metric units, and give clear actionable suggestions.',
    store: false,
  });
  return interaction.output_text?.trim() || 'No response generated.';
}

export async function generateAIRecipe(prompt: string, dietaryPref: string) {
  const ai = getClient();
  if (!ai) {
    throw new Error('AI_NOT_CONFIGURED');
  }
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `Dietary preference: ${dietaryPref}\nCreate a high-protein, calorie-controlled recipe matching: ${prompt}`,
    system_instruction:
      'Return structured JSON with accurate approximate nutrition per ingredient using everyday Indian ingredients where relevant.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          servings: { type: 'number' },
          cookedWeightG: { type: 'number' },
          ingredients: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                grams: { type: 'number' },
                calories: { type: 'number' },
                proteinG: { type: 'number' },
                carbsG: { type: 'number' },
                fatG: { type: 'number' },
                fiberG: { type: 'number' },
              },
              required: ['name', 'grams', 'calories', 'proteinG', 'carbsG', 'fatG'],
            },
          },
          steps: { type: 'array', items: { type: 'string' } },
        },
        required: ['name', 'description', 'servings', 'cookedWeightG', 'ingredients', 'steps'],
      },
    },
  });
  const text = interaction.output_text?.trim() || '{}';
  return JSON.parse(text);
}
