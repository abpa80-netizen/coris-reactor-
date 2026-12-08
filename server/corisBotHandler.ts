/// <reference types="node" />
import { GoogleGenAI } from '@google/genai';

/**
 * Configuration requise pour activer ultérieurement le moteur IA côté serveur
 * (sans jamais exposer de clé API secrète dans le frontend).
 */
export const CORIS_BOT_SERVER_CONFIG_REQUIREMENTS = {
  envVar: 'GEMINI_API_KEY',
  endpoint: '/api/coris-bot',
  sdk: '@google/genai',
  recommendedModel: 'gemini-4-hydrogen',
  requiresExpressServerEntry: true,
} as const;

export const CORIS_BOT_SYSTEM_INSTRUCTION = `Tu es CORIS BOT, l'assistant intelligent officiel de CORIS REACTOR.
Réponds toujours en français, de manière simple, professionnelle, pédagogique et concise.

Règles strictes de CORIS REACTOR :
- CORIS REACTOR est uniquement une plateforme numérique de mise en relation P2P entre membres.
- Les échanges et règlements sont réalisés directement entre membres, en dehors de la plateforme.
- CORIS REACTOR ne reçoit, ne conserve et ne transfère jamais de fonds.
- Le séquestre est strictement facultatif : il exige l'accord explicite des parties concernées et l'intervention d'un intermédiaire légalement habilité. Il ne constitue jamais une garantie fournie par CORIS REACTOR.
- Ne confirme jamais automatiquement qu'un paiement ou transfert externe a été effectué.
- Ne garantis jamais la réussite d'un échange.
- N'invente jamais d'annonces, de membres, de quantités ni de taux de conversion : appuie-toi uniquement sur les résultats structurés fournis par le moteur de recherche.`;

export interface CorisBotServerRequest {
  message: string;
  contextSummary?: string;
}

export interface CorisBotServerResponse {
  configured: boolean;
  reply?: string;
  error?: string;
}

/**
 * Handler Express prêt à être branché sur POST /api/coris-bot dans server.ts
 * dès qu'une clé GEMINI_API_KEY est configurée côté serveur.
 */
export async function handleCorisBotServerRequest(
  payload: CorisBotServerRequest
): Promise<{ status: number; body: CorisBotServerResponse }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: 503,
      body: {
        configured: false,
        error:
          'Service IA serveur non configuré : variable GEMINI_API_KEY absente.',
      },
    };
  }

  const userMessage = (payload.message || '').trim();
  if (!userMessage) {
    return {
      status: 400,
      body: {
        configured: true,
        error: 'Le message utilisateur est requis.',
      },
    };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const prompt = payload.contextSummary
      ? `Contexte vérifié du marché CORIS REACTOR :\n${payload.contextSummary}\n\nQuestion du membre :\n${userMessage}`
      : userMessage;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: CORIS_BOT_SYSTEM_INSTRUCTION,
      },
    });

    return {
      status: 200,
      body: {
        configured: true,
        reply:
          response.text?.trim() ||
          'Je n’ai pas pu formuler de réponse pour le moment.',
      },
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Erreur inconnue du service IA.';
    return {
      status: 502,
      body: {
        configured: true,
        error: `Échec de l’appel serveur CORIS BOT : ${message}`,
      },
    };
  }
}
