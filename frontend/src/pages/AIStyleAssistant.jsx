import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Headphones, Loader2, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { BrandMonogram } from '../assets/brandMark';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  clearAllChatHistoryApi,
  clearChatConversationApi,
  escalateChatToSupportApi,
  fetchChatConversationsApi,
  fetchChatHistoryApi,
  sendChatMessageApi,
} from '../services/api';

function getSessionKey() {
  const existing = window.localStorage.getItem('aurelle_chat_session');
  if (existing) return existing;
  const generated = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  window.localStorage.setItem('aurelle_chat_session', generated);
  return generated;
}

const SUGGESTED_PROMPTS = [
  'Show me tailored outerwear options',
  'Suggest outfits under ₹7,500',
  'What categories and filters are available?',
  'How do I build a capsule wardrobe on AURELLE?',
];

export default function AIStyleAssistant() {
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [sessionKey] = useState(getSessionKey);
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [groundingMap, setGroundingMap] = useState({});
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [escalating, setEscalating] = useState(false);
  const scrollRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await fetchChatConversationsApi(sessionKey);
      const list = res.conversations || [];
      setConversations(list);
      if (list.length > 0 && !activeId) {
        setActiveId(list[0].id);
      }
    } catch {
      // Handled when sending
    }
  }, [activeId, sessionKey]);

  const loadMessages = useCallback(
    async (convId) => {
      if (!convId) {
        setMessages([]);
        return;
      }
      try {
        const res = await fetchChatHistoryApi(convId, sessionKey);
        setMessages(res.messages || []);
      } catch (err) {
        showToast({ title: 'Chat Load Error', message: err.message, variant: 'error' });
      }
    },
    [sessionKey, showToast]
  );

  useEffect(() => {
    loadConversations();
  }, [loadConversations, isAuthenticated]);

  useEffect(() => {
    loadMessages(activeId);
  }, [activeId, loadMessages]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (textOverride) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;

    setSending(true);
    if (!textOverride) setInput('');
    try {
      const res = await sendChatMessageApi({
        message: content,
        conversation_id: activeId,
        session_key: sessionKey,
      });
      setActiveId(res.conversation_id);
      if (res.grounding_products?.length) {
        setGroundingMap((prev) => ({ ...prev, [res.reply.id]: res.grounding_products }));
      }
      await loadConversations();
      await loadMessages(res.conversation_id);
    } catch (err) {
      showToast({ title: 'Assistant Error', message: err.message, variant: 'error' });
    } finally {
      setSending(false);
    }
  };

  const handleClearActive = async () => {
    if (!activeId) return;
    try {
      await clearChatConversationApi(activeId, sessionKey);
      setActiveId(null);
      setMessages([]);
      await loadConversations();
      showToast({ title: 'Cleared', message: 'Conversation deleted.', variant: 'info' });
    } catch (err) {
      showToast({ title: 'Error', message: err.message, variant: 'error' });
    }
  };

  const handleClearAll = async () => {
    try {
      await clearAllChatHistoryApi(sessionKey);
      setActiveId(null);
      setMessages([]);
      setConversations([]);
      showToast({ title: 'History Cleared', message: 'All assistant sessions removed.', variant: 'info' });
    } catch (err) {
      showToast({ title: 'Error', message: err.message, variant: 'error' });
    }
  };

  const handleRequestHuman = async () => {
    if (!isAuthenticated) {
      showToast({
        title: 'Sign In Required',
        message: 'Sign in to transfer your session to a human support specialist.',
        variant: 'warning',
      });
      navigate('/auth', { state: { from: '/support' } });
      return;
    }
    if (!activeId) {
      navigate('/support');
      return;
    }
    setEscalating(true);
    try {
      const res = await escalateChatToSupportApi({
        chat_conversation_id: activeId,
        subject: 'Transferred from AURELLE Style Assistant',
      });
      showToast({
        title: 'Transferred to Human Support',
        message: `Live Support Ticket #${res.conversation.id} is ready.`,
        variant: 'success',
      });
      navigate('/support', { state: { activeTicketId: res.conversation.id } });
    } catch (err) {
      showToast({ title: 'Escalation Error', message: err.message, variant: 'error' });
    } finally {
      setEscalating(false);
    }
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-atelier-border dark:border-noir-border pb-6">
        <div>
          <Badge variant="accent">Domain-Restricted AI</Badge>
          <h1 className="mt-2 font-display text-4xl font-medium text-atelier-ink dark:text-noir-ink">
            AURELLE Style Assistant
          </h1>
          <p className="mt-1 text-xs text-atelier-muted dark:text-noir-muted">
            Grounded strictly in AURELLE&apos;s live SQLite catalog, preferences, capsule
            guidance, and application support.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setActiveId(null)}>
            <Plus className="h-3.5 w-3.5" />
            New Chat
          </Button>
          <Button variant="ghost" size="sm" onClick={handleClearAll}>
            <Trash2 className="h-3.5 w-3.5" />
            Clear All History
          </Button>
          <Button variant="burgundy" size="sm" onClick={handleRequestHuman} loading={escalating}>
            <Headphones className="h-3.5 w-3.5" />
            Request Human Support
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4 p-4">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-atelier-muted">
            Conversation History ({conversations.length})
          </h2>
          <div className="space-y-2 max-h-[480px] overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="text-xs text-atelier-muted py-4">
                No previous conversations yet. Start asking a fashion or app question.
              </p>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveId(conv.id)}
                  className={`w-full rounded-md border px-3.5 py-3 text-left transition-colors ${
                    activeId === conv.id
                      ? 'border-atelier-ink bg-atelier-ink text-white dark:border-noir-ink dark:bg-noir-ink dark:text-noir-canvas'
                      : 'border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface hover:border-atelier-accent'
                  }`}
                >
                  <p className="truncate text-xs font-semibold">{conv.title}</p>
                  <p className="mt-1 text-[10px] opacity-75">
                    {new Date(conv.updated_at).toLocaleString()}
                  </p>
                </button>
              ))
            )}
          </div>
        </Card>

        <Card padded={false} className="flex h-[580px] flex-col overflow-hidden lg:col-span-8">
          <div className="flex items-center justify-between border-b border-atelier-border dark:border-noir-border px-6 py-4">
            <div className="flex items-center gap-2.5">
              <BrandMonogram className="h-7 w-7" />
              <span className="font-display text-xl font-medium">AURELLE Concierge</span>
            </div>
            {activeId && (
              <Button variant="ghost" size="sm" onClick={handleClearActive}>
                <Trash2 className="h-3.5 w-3.5" />
                Clear Session
              </Button>
            )}
          </div>

          <div
            ref={scrollRef}
            className="flex-1 space-y-4 overflow-y-auto bg-atelier-canvas/60 dark:bg-noir-canvas p-6"
          >
            {messages.length === 0 && (
              <div className="space-y-4">
                <div className="rounded-md border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-atelier-accent">
                    <Sparkles className="h-4 w-4" />
                    How AURELLE Can Help
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-atelier-muted dark:text-noir-muted">
                    Ask about fashion discovery, categories and filters, budget-based outfit picks,
                    capsule wardrobe basics, preferences, wishlist, or account troubleshooting.
                    Off-topic questions outside AURELLE are strictly declined.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="rounded-md border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card px-3.5 py-2 text-xs text-atelier-ink dark:text-noir-ink hover:border-atelier-accent transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              const linked = groundingMap[msg.id] || [];
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      isUser
                        ? 'bg-atelier-ink text-white dark:bg-noir-ink dark:text-noir-canvas'
                        : 'border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card text-atelier-ink dark:text-noir-ink'
                    }`}
                  >
                    {msg.content}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-[10px] text-atelier-muted">
                    <span>
                      {new Date(msg.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {!isUser && <span className="uppercase tracking-wider">· {msg.mode}</span>}
                  </div>

                  {linked.length > 0 && (
                    <div className="mt-2 grid w-[82%] grid-cols-1 gap-2 sm:grid-cols-2">
                      {linked.map((prod) => (
                        <div
                          key={prod.id}
                          className="rounded-md border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-3 text-xs"
                        >
                          <p className="font-semibold text-atelier-ink dark:text-noir-ink">
                            {prod.title}
                          </p>
                          <p className="mt-0.5 text-atelier-muted">
                            {prod.category} · {prod.color} · ₹{Number(prod.price).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-atelier-muted">
                <Loader2 className="h-4 w-4 animate-spin text-atelier-accent" />
                Searching catalog &amp; generating reply...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-3 border-t border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-4"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask AURELLE about fashion discovery, capsule outfits, or app support..."
              className="flex-1 rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-4 py-2.5 text-sm focus:border-atelier-accent focus:outline-none"
            />
            <Button type="submit" variant="primary" disabled={!input.trim() || sending}>
              <Send className="h-4 w-4" />
              Send
            </Button>
          </form>
        </Card>
      </div>
    </section>
  );
}
