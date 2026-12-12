import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createHttpServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CATEGORIES = new Set([
  'American Traditional Tattoo Style / Old School Tattoo Style',
  'Neo Traditional Tattoo Style',
  'New School Tattoo Style',
  'Black and Grey Tattoo Style',
  'Realism Tattoo Style',
  'Japanese Tattoo Style',
  'Tribal Tattoo Style',
  'Script / Lettering Tattoos',
  'Watercolor Tattoo Style',
  'Geometric Tattoo Style',
  'Fine Line / Minimalist Tattoo Style',
  'Dotwork / Stipple Tattoo Style',
  'Blackwork / Ornamental Tattoo Style',
  'Chicano Tattoo Style',
  'Cyber Sigilism / Biomechanical Tattoo Style',
]);

const ALLOWED_IMAGE_SIZES = new Set(['1K', '2K', '4K']);
const ALLOWED_ASPECT_RATIOS = new Set(['1:1', '3:4', '4:3', '9:16']);
const ALLOWED_CHAT_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-3.5-flash-lite',
]);
const ALLOWED_REFERENCE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

const STYLE_DIRECTIONS: Record<string, string> = {
  'American Traditional Tattoo Style / Old School Tattoo Style':
    'bold uniform black outlines, whip-shaded black gradients, classic limited palette (black, crimson red, off-white/cream, charcoal grey), iconic vintage flash sheet composition',
  'Neo Traditional Tattoo Style':
    'varied line weights with thick outer contours and delicate inner lines, rich illustrative depth, ornamental framing, dramatic black, slate grey, ivory white, and deep blood red highlights',
  'New School Tattoo Style':
    'exaggerated dynamic proportions, bold crisp outlines, high-contrast dimensional shading, energetic street-ink silhouette with striking red, black, white, and cool grey accents',
  'Black and Grey Tattoo Style':
    'smooth greywash gradients, pepper shading and fine stippling, razor-sharp contrast between deep obsidian black and negative-space white highlights',
  'Realism Tattoo Style':
    'photorealistic tonal range, micro-texture rendering, soft seamless transitions from deep shadow black to luminous white highlights without heavy cartoon outlines',
  'Japanese Tattoo Style':
    'authentic Irezumi composition with bold sumi ink brushwork, wind bars, finger waves, clouds, and traditional motifs balanced with crimson accents and charcoal grey wash',
  'Tribal Tattoo Style':
    'razor-sharp solid black geometric curves, symmetrical flowing organic negative space, high-contrast bold interlocking tribal forms on clean flash paper',
  'Script / Lettering Tattoos':
    'ornate Gothic blackletter calligraphy and chiseled custom lettering flourishes, crisp drop shadows, filigree tendrils, stark black ink with subtle crimson accents',
  'Watercolor Tattoo Style':
    'expressive ink splatter textures, translucent layered washes of crimson red and charcoal grey anchored by clean structural black sketch linework',
  'Geometric Tattoo Style':
    'precision sacred geometry, crisp fine-line symmetry, dotwork shading gradients, mathematically balanced mandalas and architectural line patterns',
  'Fine Line / Minimalist Tattoo Style':
    'delicate single-needle precision linework, whisper-thin botanical or micro-illustrative contours, generous clean negative space, subtle pepper shading',
  'Dotwork / Stipple Tattoo Style':
    'pure stippled pointillism shading, dense-to-sparse dot gradients creating dramatic 3D volume, occult and sacred symmetry without harsh solid fills',
  'Blackwork / Ornamental Tattoo Style':
    'commanding solid pitch-black ink shapes, heavy woodcut etching textures, gothic ornamental filigree and bold high-contrast negative-space silhouettes',
  'Chicano Tattoo Style':
    'ultra-smooth single-needle black and greywash realism, expressive lettering, classic lowrider/gothic iconography with silky atmospheric shading',
  'Cyber Sigilism / Biomechanical Tattoo Style':
    'razor-sharp organic thorn-like cybernetic tendrils, sweeping asymmetrical metallic and skeletal anatomical forms, stark black ink with specular white highlights',
};

function loadFirebaseProjectId(): string {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  const parsed = JSON.parse(raw) as { projectId?: string };
  if (!parsed.projectId) {
    throw new Error('Missing projectId in firebase-applet-config.json');
  }
  return parsed.projectId;
}

const firebaseProjectId = loadFirebaseProjectId();
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseProjectId });
const adminAuth = getAuth(adminApp);

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

async function requireVerifiedAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({
        error: 'Email verification is required before using the AI studio.',
      });
      return;
    }
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API quota or paid-tier limit reached. Please ensure a billing-enabled API key is configured in Settings > Secrets.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message:
        'Gemini API key permission denied or invalid. Please select a valid billing-enabled key in Settings > Secrets.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: 'Requested Gemini model was not found or is unavailable for the active API key.',
    };
  }
  return {
    status: 500,
    message: raw || 'Upstream AI service error.',
  };
}

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = createHttpServer(app);
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'Tattoo Studio Pro' });
  });

  app.post('/api/flash/surprise', requireVerifiedAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const requestedCategory =
        typeof req.body?.category === 'string' && ALLOWED_CATEGORIES.has(req.body.category)
          ? req.body.category
          : Array.from(ALLOWED_CATEGORIES)[
              Math.floor(Math.random() * ALLOWED_CATEGORIES.size)
            ];

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `Invent one original, bold tattoo flash art concept strictly tailored for "${requestedCategory}". Make it visually striking, stencil-ready, and suitable for a Gothic black/white/red/grey tattoo studio portfolio.`,
        config: {
          systemInstruction:
            'You are a master tattoo flash curator. Return concise, vivid, tattoo-ready flash art prompts with clear central motifs and compositional framing.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Short 2-5 word flash title.',
              },
              prompt: {
                type: Type.STRING,
                description:
                  'Detailed 1-2 sentence tattoo flash prompt describing subject, linework, and composition.',
              },
            },
            required: ['title', 'prompt'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        title?: string;
        prompt?: string;
      };

      res.json({
        category: requestedCategory,
        title: (parsed.title || 'Crimson Studio Flash').slice(0, 100),
        prompt: (
          parsed.prompt ||
          `Ornamental gothic dagger piercing a thorny black rose in ${requestedCategory}.`
        ).slice(0, 1000),
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/flash/enhance', requireVerifiedAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      const category =
        typeof req.body?.category === 'string' && ALLOWED_CATEGORIES.has(req.body.category)
          ? req.body.category
          : 'American Traditional Tattoo Style / Old School Tattoo Style';

      if (!rawPrompt || rawPrompt.length > 1000) {
        res.status(400).json({ error: 'Prompt must be between 1 and 1000 characters.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: `Rewrite and enrich this tattoo flash idea into a crisp, professional tattoo flash sheet prompt in "${category}": "${rawPrompt}"`,
        config: {
          systemInstruction:
            'You are a master tattoo artist. Return ONLY the enhanced tattoo flash prompt as plain text (under 90 words), specifying linework, shading, contrast, and clean centered flash composition. Do not include labels or markdown.',
        },
      });

      res.json({
        enhancedPrompt: (response.text ?? rawPrompt).trim().slice(0, 1100),
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/flash/generate', requireVerifiedAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      const category = typeof req.body?.category === 'string' ? req.body.category : '';
      const imageSize = typeof req.body?.imageSize === 'string' ? req.body.imageSize : '1K';
      const aspectRatio = typeof req.body?.aspectRatio === 'string' ? req.body.aspectRatio : '1:1';
      const referenceImage = req.body?.referenceImage as
        | { data?: string; mimeType?: string }
        | undefined;

      if (!prompt || prompt.length > 1200) {
        res.status(400).json({ error: 'Prompt must be between 1 and 1200 characters.' });
        return;
      }
      if (!ALLOWED_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Invalid tattoo style category selected.' });
        return;
      }
      if (!ALLOWED_IMAGE_SIZES.has(imageSize)) {
        res.status(400).json({ error: 'Image size must be 1K, 2K, or 4K.' });
        return;
      }
      if (!ALLOWED_ASPECT_RATIOS.has(aspectRatio)) {
        res.status(400).json({ error: 'Unsupported aspect ratio.' });
        return;
      }

      const styleDirection = STYLE_DIRECTIONS[category];
      const parts: Array<
        { text: string } | { inlineData: { data: string; mimeType: string } }
      > = [];

      let usedReferenceImage = false;
      if (referenceImage?.data && referenceImage?.mimeType) {
        if (!ALLOWED_REFERENCE_MIMES.has(referenceImage.mimeType)) {
          res.status(400).json({ error: 'Reference image must be PNG, JPEG, or WEBP.' });
          return;
        }
        const cleanedBase64 = referenceImage.data.replace(/^data:[^;]+;base64,/, '');
        if (cleanedBase64.length > 14_000_000) {
          res.status(400).json({ error: 'Reference image is too large (max ~10MB).' });
          return;
        }
        parts.push({
          inlineData: {
            data: cleanedBase64,
            mimeType: referenceImage.mimeType,
          },
        });
        usedReferenceImage = true;
      }

      const composedPrompt = usedReferenceImage
        ? `Create a brand-new, tattoo-ready studio flash illustration inspired by the attached reference image's pose, silhouette, and core visual traits, transformed into authentic ${category}. Subject prompt: ${prompt}. Style characteristics: ${styleDirection}. Present as a clean, centered tattoo flash sheet artwork with crisp stencil-friendly contrast on clean dark neutral or parchment studio background, no watermarks or clutter.`
        : `Create an original, tattoo-ready studio flash illustration in authentic ${category}. Subject prompt: ${prompt}. Style characteristics: ${styleDirection}. Present as a clean, centered tattoo flash sheet artwork with crisp stencil-friendly contrast, sharp ink execution, and balanced negative space, no watermarks or UI chrome.`;

      parts.push({ text: composedPrompt });

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-nano-banana-3',
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio,
            imageSize,
          },
        },
      });

      let imageUrl = '';
      const notes: string[] = [];
      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.thought) continue;
        if (part.inlineData?.data && !imageUrl) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          notes.push(part.text.trim());
        }
      }

      if (!imageUrl) {
        res.status(502).json({
          error:
            'The image generator did not return an image. Please refine your prompt and try again.',
        });
        return;
      }

      res.json({
        imageUrl,
        artistNotes: notes.join(' ').trim() || undefined,
        usedReferenceImage,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/chat', requireVerifiedAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      const model =
        typeof req.body?.model === 'string' && ALLOWED_CHAT_MODELS.has(req.body.model)
          ? req.body.model
          : 'gemini-4-hydrogen';
      const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];

      if (!message || message.length > 2000) {
        res.status(400).json({ error: 'Message must be between 1 and 2000 characters.' });
        return;
      }

      const history = rawHistory
        .filter(
          (item: unknown): item is { role: 'user' | 'model'; text: string } =>
            typeof item === 'object' &&
            item !== null &&
            ((item as { role?: unknown }).role === 'user' ||
              (item as { role?: unknown }).role === 'model') &&
            typeof (item as { text?: unknown }).text === 'string' &&
            (item as { text: string }).text.trim().length > 0,
        )
        .slice(-24)
        .map((item: { role: 'user' | 'model'; text: string }) => ({
          role: item.role,
          parts: [{ text: item.text.slice(0, 2000) }],
        }));

      const roleInstructions: Record<string, string> = {
        'gemini-4-hydrogen':
          'You are the Resident Lead Tattoo Consultant for Tattoo Studio Pro. Give practical, artist-grade advice on tattoo flash styles, body placement, sizing, line weight longevity, and prompt crafting. Remind clients politely that final medical/skin safety decisions rest with a licensed tattoo artist.',
        'gemini-4-carbon':
          'You are the Senior Cover-Up & Full-Sleeve Architect for Tattoo Studio Pro. Provide deep structural reasoning for anatomical flow, cover-up contrast layering, dark-over-light pigment planning, and multi-session composition.',
        'gemini-4-neon':
          'You are the Master Stencil & Critique Specialist for Tattoo Studio Pro. Analyze complex stylistic blends, shading density, stencil transfer clarity, and visual hierarchy across all 15 classic and modern tattoo genres.',
        'gemini-3.5-flash-lite':
          'You are the Rapid Flash Ideation Assistant for Tattoo Studio Pro. Deliver crisp, punchy, low-latency flash concepts, needle-group pairings, and prompt refinements in 2-4 concise sentences.',
      };

      const ai = getAiClient();
      const chat = ai.chats.create({
        model,
        history,
        config: {
          systemInstruction: roleInstructions[model],
        },
      });

      const response = await chat.sendMessage({ message });
      const reply = (response.text ?? '').trim();

      if (!reply) {
        res.status(502).json({ error: 'No response generated by the studio consultant.' });
        return;
      }

      res.json({
        reply,
        modelUsed: model,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    app.use((req, res, next) => {
      if (!req.path.startsWith('/node_modules/.vite/deps/')) {
        res.setHeader('Cache-Control', 'no-store');
      }
      next();
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Tattoo Studio Pro listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
