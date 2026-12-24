import { GoogleGenAI } from '@google/genai';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export async function analyzeTypingPerformance(input: {
  isPro: boolean;
  stats: {
    totalTests: number;
    avgWpm: number;
    bestWpm: number;
    avgAccuracy: number;
    weakKeys: Array<{ key: string; errorRate: number; errors: number; avgMs: number }>;
  };
  recentResults: Array<{ wpm: number; accuracy: number; mode: string; durationSeconds: number }>;
  userPrompt?: string;
}) {
  const ai = getGeminiClient();

  const summaryContext = JSON.stringify({
    plan: input.isPro ? 'Pro' : 'Free',
    totalTests: input.stats.totalTests,
    averageWpm: input.stats.avgWpm,
    personalBestWpm: input.stats.bestWpm,
    averageAccuracy: input.stats.avgAccuracy,
    weakKeys: input.stats.weakKeys.slice(0, input.isPro ? 8 : 4),
    recentSessions: input.recentResults.slice(0, input.isPro ? 12 : 5),
    focusRequest: input.userPrompt || 'Provide a clear coaching analysis.',
  });

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: input.isPro
      ? 'You are TypingWorld AI Coach. Analyze the user metrics strictly using the provided numbers. Return concise, practical coaching with weak-key fixes, accuracy drills, and a 7-day structured training plan. Never invent metrics not present in the input.'
      : 'You are TypingWorld AI Coach. Analyze the user metrics strictly using the provided numbers. Return a concise coaching summary, top 3 actionable drills, and 1 short practice paragraph.',
    input: `Analyze this typist's actual data and return structured coaching JSON:\n${summaryContext}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          summary: { type: 'string' },
          weakKeyInsights: { type: 'array', items: { type: 'string' } },
          recommendedDrills: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                duration: { type: 'string' },
                instruction: { type: 'string' },
              },
              required: ['title', 'duration', 'instruction'],
            },
          },
          practiceParagraph: { type: 'string' },
          weeklyPlan: { type: 'array', items: { type: 'string' } },
        },
        required: ['headline', 'summary', 'weakKeyInsights', 'recommendedDrills', 'practiceParagraph', 'weeklyPlan'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('AI Coach returned an empty response. Please try again.');
  }
  return JSON.parse(text) as {
    headline: string;
    summary: string;
    weakKeyInsights: string[];
    recommendedDrills: Array<{ title: string; duration: string; instruction: string }>;
    practiceParagraph: string;
    weeklyPlan: string[];
  };
}

export async function generateCustomPracticeParagraph(input: {
  weakKeys: string[];
  difficulty: string;
  goal: string;
}) {
  const ai = getGeminiClient();
  const keysList = input.weakKeys.length ? input.weakKeys.join(', ') : 'r, t, e, s, n';

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You are TypingWorld AI Coach. Write a natural, coherent, error-free typing practice paragraph (55 to 75 words) that heavily reinforces the target keys without sounding like gibberish. Return strictly JSON.',
    input: `Create a ${input.difficulty} typing practice paragraph focusing on the goal "${input.goal}" and emphasizing keys: ${keysList}.`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          paragraph: { type: 'string' },
          tip: { type: 'string' },
        },
        required: ['title', 'paragraph', 'tip'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('AI Coach returned an empty practice paragraph.');
  }
  return JSON.parse(text) as { title: string; paragraph: string; tip: string };
}
