import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Trash2, Lock } from 'lucide-react';
import type { ChatMessage, ChatModelId } from '../types';

interface ConsultantChatViewProps {
  isVerified: boolean;
  getIdToken: () => Promise<string | null>;
  onOpenAccount: () => void;
}

const CHAT_MODEL_OPTIONS: Array<{
  id: ChatModelId;
  label: string;
  role: string;
}> = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Lead Consultant',
    role: 'General tattoo placement, style blending & prompt planning',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Deep Architect',
    role: 'Complex cover-ups, full-sleeve flow & deep structural reasoning',
  },
  {
    id: 'gemini-4-neon',
    label: 'Stencil Specialist',
    role: 'Detailed line-weight critique & multi-layer stencil breakdown',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Rapid Flash',
    role: 'Low-latency instant prompt ideas & fast studio answers',
  },
];

const QUICK_PROMPTS = [
  'How should I adapt an American Traditional panther for a forearm wrap?',
  'Plan a dark Neo-Traditional cover-up over faded tribal lines.',
  'Suggest 3 bold Gothic Black and Grey motifs for a half-sleeve.',
];

export function ConsultantChatView({
  isVerified,
  getIdToken,
  onOpenAccount,
}: ConsultantChatViewProps) {
  const [model, setModel] = useState<ChatModelId>('gemini-4-hydrogen');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'model',
      modelUsed: 'gemini-4-hydrogen',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      text: 'Welcome to the Tattoo Studio Pro consultation desk. Ask about tattoo placement, cover-up geometry, needle-weight contrast, or refining a flash prompt.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;
    if (!isVerified) {
      onOpenAccount();
      return;
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);
    setErrorMsg(null);

    try {
      const token = await getIdToken();
      if (!token) throw new Error('Please sign in again.');

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          model,
          message: trimmed,
          history: messages
            .filter((m) => m.id !== 'welcome-msg')
            .map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = (await res.json()) as {
        reply?: string;
        modelUsed?: ChatModelId;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Studio consultant could not respond.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: data.reply!,
          modelUsed: data.modelUsed || model,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Consultation request failed.');
    } finally {
      setSending(false);
    }
  };

  const activeSpecialist = CHAT_MODEL_OPTIONS.find((m) => m.id === model)!;

  return (
    <div className="max-w-4xl mx-auto bg-[#131010] border border-[#3a2822] rounded-2xl overflow-hidden flex flex-col h-[calc(100vh-13rem)] min-h-[500px] shadow-[0_10px_36px_rgba(0,0,0,0.6)]">
      {/* Centered Header & Model Switcher */}
      <div className="p-4 sm:p-5 border-b border-[#3a2822] bg-[#0d0a0a] space-y-3 text-center">
        <div className="flex flex-col items-center gap-2">
          <div>
            <h2 className="font-gothic text-4xl tracking-wide text-[#e05238]">
              Studio AI Consultant
            </h2>
            <p className="text-xs text-[#a8968b] mt-0.5">{activeSpecialist.role}</p>
          </div>
          <button
            type="button"
            onClick={() =>
              setMessages([
                {
                  id: 'welcome-msg',
                  role: 'model',
                  modelUsed: model,
                  timestamp: new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                  text: 'Thread cleared. Share your tattoo concept, placement area, or cover-up goals.',
                },
              ])
            }
            className="min-h-[40px] px-3 py-1.5 border border-[#3a2822] hover:border-[#7c3d28] text-[#a8968b] hover:text-[#f5efe8] text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Thread
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {CHAT_MODEL_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setModel(opt.id)}
              className={`min-h-[42px] px-3 py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer truncate ${
                model === opt.id
                  ? 'bg-gradient-to-b from-red-700 to-red-900 border-[#e07a5f] text-white'
                  : 'bg-[#090808] border-[#33241f] text-[#b8a599] hover:text-[#f5efe8] hover:border-[#7c3d28]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Thread */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
        {!isVerified && (
          <div className="p-4 rounded-xl bg-[#0a0808] border border-[#3a2822] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-[#d6c8be]">
              Verify your email and phone number to start consulting with studio specialists.
            </span>
            <button
              type="button"
              onClick={onOpenAccount}
              className="min-h-[42px] px-4 py-2 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              Verify Account
            </button>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-gradient-to-b from-red-700 to-red-900 border border-[#e07a5f]/50 text-white'
                  : 'bg-[#0a0808] border border-[#3a2822] text-[#f5efe8]'
              }`}
            >
              {msg.text}
            </div>
            <span className="text-[11px] text-[#8c796e] mt-1 px-1 font-mono-tabular">
              {msg.role === 'user'
                ? `You · ${msg.timestamp}`
                : `${
                    CHAT_MODEL_OPTIONS.find((o) => o.id === msg.modelUsed)?.label || 'Consultant'
                  } · ${msg.timestamp}`}
            </span>
          </div>
        ))}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-[#a8968b]">
            <Loader2 className="w-4 h-4 text-red-500 animate-spin" />
            <span>Drafting studio guidance...</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-950/60 border border-red-800/70 text-xs text-red-200">
            {errorMsg}
          </div>
        )}
        <div ref={threadEndRef} />
      </div>

      {/* Starter Prompts + Input Composer */}
      <div className="p-4 border-t border-[#3a2822] bg-[#0d0a0a] space-y-3">
        {messages.length <= 2 && (
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void sendMessage(q)}
                className="text-xs px-3 py-2 bg-[#161110] hover:bg-[#221916] border border-[#3a2822] text-[#d6c8be] rounded-lg transition-colors cursor-pointer text-left"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            maxLength={2000}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about placement, cover-up contrast, or flash styling..."
            className="flex-1 min-h-[46px] px-4 py-2.5 bg-[#090808] border border-[#3a2822] focus:border-red-600 rounded-xl text-sm text-[#f5efe8] placeholder:text-[#6f5d54] outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="min-h-[46px] px-4 py-2.5 bg-gradient-to-b from-red-600 to-red-800 hover:from-red-500 hover:to-red-700 border border-[#d97757]/60 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
