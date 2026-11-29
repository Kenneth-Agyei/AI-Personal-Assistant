'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, isTextUIPart, isToolUIPart } from 'ai';
import {
  Mic,
  MicOff,
  Plus,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from '@/components/shell/AppShell';
import { Alert, Badge, Button, Card, EmptyState } from '@/components/ui/primitives';

interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: number;
}

interface StoredMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
}

interface ApprovalOutput {
  status: 'approval_required';
  approvalId: string;
  toolName: string;
  argsSummary: string;
  policyReason: string;
  expiresAt: number;
}

const PROMPT_SUGGESTIONS = [
  'List my pending tasks',
  'Search my memories for preferences',
  'Create a high-priority task to review weekly goals',
  'Check my upcoming calendar events',
];

function isApprovalOutput(val: unknown): val is ApprovalOutput {
  return (
    typeof val === 'object' &&
    val !== null &&
    (val as Record<string, unknown>).status === 'approval_required' &&
    typeof (val as Record<string, unknown>).approvalId === 'string'
  );
}

export default function AssistantPage() {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [provider, setProvider] = useState<'openai' | 'anthropic' | 'google' | 'ollama'>('openai');
  const [modelName, setModelName] = useState('gpt-4o-mini');
  const [consented, setConsented] = useState<boolean | null>(null);
  const [input, setInput] = useState('');
  const [approvalOutcomes, setApprovalOutcomes] = useState<Record<string, string>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const toggleDictation = useCallback(() => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setBannerError('Browser SpeechRecognition is not available in this browser.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => {
      setListening(false);
      setBannerError('Voice dictation could not capture audio.');
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setBannerError(null);
    setListening(true);
    rec.start();
  }, [listening]);

  const toggleSpeak = useCallback(
    (messageId: string, text: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      if (speakingId === messageId) {
        setSpeakingId(null);
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      setSpeakingId(messageId);
      window.speechSynthesis.speak(utterance);
    },
    [speakingId],
  );

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/assistant/chat',
        body: () => (activeConvId ? { conversationId: activeConvId } : {}),
      }),
    [activeConvId],
  );

  const { messages, setMessages, sendMessage, status, stop, error } = useChat({
    transport,
    onFinish: () => {
      loadSidebarData();
    },
  });

  const loadSidebarData = useCallback(async () => {
    try {
      const [cRes, cfgRes, conRes] = await Promise.all([
        fetch('/api/conversations', { cache: 'no-store' }),
        fetch('/api/models/config', { cache: 'no-store' }),
        fetch('/api/consent', { cache: 'no-store' }),
      ]);
      if (cRes.ok) {
        const cData = (await cRes.json()) as { conversations: ConversationSummary[] };
        setConversations(cData.conversations ?? []);
      }
      if (cfgRes.ok && conRes.ok) {
        const cfg = (await cfgRes.json()) as {
          config: { provider: 'openai' | 'anthropic' | 'google' | 'ollama'; model: string };
        };
        const con = (await conRes.json()) as {
          consents: Array<{ provider: string; consented: boolean }>;
        };
        setProvider(cfg.config.provider);
        setModelName(cfg.config.model);
        const match = con.consents.find((x) => x.provider === cfg.config.provider);
        setConsented(Boolean(match?.consented));
      }
    } catch {
      setBannerError('Unable to load assistant settings');
    }
  }, []);

  useEffect(() => {
    loadSidebarData();
  }, [loadSidebarData]);

  async function selectConversation(id: string) {
    setActiveConvId(id);
    const res = await fetch(`/api/conversations/${id}`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { conversation: { messages: StoredMessage[] } };
      setMessages(
        (data.conversation.messages ?? [])
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .map((m) => ({
            id: m.id,
            role: m.role as 'user' | 'assistant',
            parts: [{ type: 'text' as const, text: m.content }],
          })),
      );
    }
  }

  async function startNewChat() {
    setActiveConvId(null);
    setMessages([]);
  }

  async function removeConversation(id: string) {
    const res = await fetch(`/api/conversations/${id}`, { method: 'DELETE' });
    if (res.ok) {
      if (activeConvId === id) {
        startNewChat();
      }
      loadSidebarData();
    }
  }

  async function grantConsent() {
    setBannerError(null);
    const res = await fetch('/api/consent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, action: 'grant' }),
    });
    if (res.ok) setConsented(true);
    else setBannerError('Could not record prompt-egress consent');
  }

  async function handleInlineApproval(
    approval: ApprovalOutput,
    toolInput: unknown,
    decision: 'approved' | 'rejected',
  ) {
    const decideRes = await fetch(`/api/approvals/${approval.approvalId}/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision }),
    });
    if (!decideRes.ok) {
      const d = (await decideRes.json()) as { error?: string };
      setApprovalOutcomes((prev) => ({
        ...prev,
        [approval.approvalId]: `Decision failed: ${d.error ?? 'error'}`,
      }));
      return;
    }

    if (decision === 'rejected') {
      setApprovalOutcomes((prev) => ({ ...prev, [approval.approvalId]: 'Rejected by user' }));
      return;
    }

    const execRes = await fetch(`/api/approvals/${approval.approvalId}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        args: typeof toolInput === 'object' && toolInput !== null ? toolInput : {},
      }),
    });
    if (execRes.ok) {
      setApprovalOutcomes((prev) => ({
        ...prev,
        [approval.approvalId]: 'Approved, executed & verified',
      }));
    } else {
      const d = (await execRes.json()) as { error?: string };
      setApprovalOutcomes((prev) => ({
        ...prev,
        [approval.approvalId]: `Execution failed: ${d.error ?? 'error'}`,
      }));
    }
  }

  const isBusy = status === 'submitted' || status === 'streaming';

  return (
    <AppShell
      title="AI Assistant"
      subtitle="Streaming assistant with bounded local memory context and Tier-2 tool firewall"
    >
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* Conversation History */}
        <Card className="h-fit space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Conversations</h2>
            <Button size="sm" variant="secondary" onClick={startNewChat}>
              <Plus className="h-3.5 w-3.5" /> New
            </Button>
          </div>
          {conversations.length === 0 ? (
            <p className="text-xs text-slate-500">No saved conversations yet.</p>
          ) : (
            <ul className="space-y-1">
              {conversations.map((c) => (
                <li key={c.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => selectConversation(c.id)}
                    className={`min-h-[36px] flex-1 truncate rounded-lg px-2.5 py-1.5 text-left text-xs font-medium ${
                      activeConvId === c.id
                        ? 'bg-indigo-50 text-indigo-700'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {c.title}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete conversation ${c.title}`}
                    onClick={() => removeConversation(c.id)}
                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Chat Workspace */}
        <div className="flex min-h-[540px] flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-600">Active Model:</span>
              <Badge tone="primary">
                {provider} / {modelName}
              </Badge>
            </div>
            <Badge tone={consented ? 'success' : 'warning'}>
              {consented ? 'Egress consent active' : 'Consent required'}
            </Badge>
          </div>

          {consented === false ? (
            <Alert tone="warning">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">Hosted AI Provider Prompt-Egress Disclosure</p>
                  <p className="mt-0.5 text-xs">
                    Sending messages sends your prompt and up to 5 non-sensitive relevant memories
                    from local SQLite to <strong>{provider}</strong>. Sensitive memories are never
                    injected automatically.
                  </p>
                </div>
                <Button size="sm" onClick={grantConsent}>
                  Consent &amp; Enable {provider}
                </Button>
              </div>
            </Alert>
          ) : null}

          {bannerError ? <Alert tone="danger">{bannerError}</Alert> : null}
          {error ? <Alert tone="danger">{error.message}</Alert> : null}

          <Card className="flex flex-1 flex-col justify-between gap-4">
            <div aria-live="polite" className="space-y-4 overflow-y-auto">
              {messages.length === 0 ? (
                <div className="space-y-4 py-8">
                  <EmptyState
                    title="Start a conversation with Kenny AI"
                    description="Reads (tasks, calendar, memories) execute automatically; state changes require your explicit approval."
                  />
                  <div className="flex flex-wrap justify-center gap-2">
                    {PROMPT_SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={!consented || isBusy}
                        onClick={() => sendMessage({ text: s })}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className={`rounded-xl px-4 py-3 text-sm ${
                      message.role === 'user'
                        ? 'ml-auto max-w-[85%] bg-indigo-600 text-white'
                        : 'mr-auto max-w-[92%] border border-slate-200 bg-slate-50 text-slate-900'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide opacity-70">
                        {message.role === 'user' ? 'You' : 'Kenny AI'}
                      </p>
                      {message.role === 'assistant' ? (
                        <button
                          type="button"
                          onClick={() => {
                            const text = message.parts
                              .filter(isTextUIPart)
                              .map((p) => p.text)
                              .join(' ');
                            if (text) toggleSpeak(message.id, text);
                          }}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-slate-600 hover:bg-slate-200"
                          title="Read aloud"
                        >
                          {speakingId === message.id ? (
                            <>
                              <VolumeX className="h-3 w-3" /> Stop Audio
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3 w-3" /> Listen
                            </>
                          )}
                        </button>
                      ) : null}
                    </div>
                    <div className="space-y-2">
                      {message.parts.map((part, idx) => {
                        if (isTextUIPart(part)) {
                          return (
                            <p key={idx} className="whitespace-pre-wrap leading-relaxed">
                              {part.text}
                            </p>
                          );
                        }
                        if (isToolUIPart(part)) {
                          const output = 'output' in part ? part.output : undefined;
                          const toolInput = 'input' in part ? part.input : {};
                          if (isApprovalOutput(output)) {
                            const outcome = approvalOutcomes[output.approvalId];
                            return (
                              <div
                                key={idx}
                                className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
                              >
                                <div className="flex items-center gap-1.5 font-semibold">
                                  <ShieldAlert className="h-4 w-4" />
                                  <span>Confirmation Required: {output.toolName}</span>
                                </div>
                                <p className="mt-1">{output.argsSummary}</p>
                                <p className="mt-0.5 text-amber-800">{output.policyReason}</p>
                                {outcome ? (
                                  <p className="mt-2 font-semibold">{outcome}</p>
                                ) : (
                                  <div className="mt-2 flex flex-wrap gap-2">
                                    <Button
                                      size="sm"
                                      onClick={() =>
                                        handleInlineApproval(output, toolInput, 'approved')
                                      }
                                    >
                                      Approve &amp; Execute
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="danger"
                                      onClick={() =>
                                        handleInlineApproval(output, toolInput, 'rejected')
                                      }
                                    >
                                      Reject
                                    </Button>
                                  </div>
                                )}
                              </div>
                            );
                          }
                          return (
                            <div
                              key={idx}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"
                            >
                              Tool: <span className="font-mono font-medium">{part.type}</span>
                            </div>
                          );
                        }
                        return null;
                      })}
                    </div>
                  </div>
                ))
              )}

              {isBusy ? (
                <p className="text-xs font-medium text-indigo-600">
                  Kenny AI is {status === 'submitted' ? 'thinking' : 'streaming'}...
                </p>
              ) : null}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!input.trim() || !consented || isBusy) return;
                sendMessage({ text: input });
                setInput('');
              }}
              className="flex gap-2 border-t border-slate-200 pt-3"
            >
              <input
                id="assistant-message"
                name="message"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={!consented || isBusy}
                placeholder={
                  consented ? 'Ask Kenny AI...' : 'Grant provider consent above to start chatting'
                }
                aria-label="Assistant message"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none disabled:bg-slate-100"
              />
              <Button
                type="button"
                variant={listening ? 'danger' : 'secondary'}
                disabled={!consented || isBusy}
                onClick={toggleDictation}
                title="Push-to-talk voice dictation"
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
              {isBusy ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    stop();
                    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                      window.speechSynthesis.cancel();
                      setSpeakingId(null);
                    }
                  }}
                >
                  <Square className="h-4 w-4" /> Stop
                </Button>
              ) : (
                <Button type="submit" disabled={!consented || !input.trim()}>
                  <Send className="h-4 w-4" /> Send
                </Button>
              )}
            </form>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
