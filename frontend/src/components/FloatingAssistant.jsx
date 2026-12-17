import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bot,
  Headphones,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { BrandMonogram } from '../assets/brandMark';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  clearChatConversationApi,
  escalateChatToSupportApi,
  fetchChatConversationsApi,
  fetchChatHistoryApi,
  sendChatMessageApi,
} from '../services/api';

function getOrCreateSessionKey() {
  const existing = window.localStorage.getItem('aurelle_chat_session');
  if (existing) return existing;
  const generated = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  window.localStorage.setItem('aurelle_chat_session', generated);
  return generated;
}

export function FloatingAssistant() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [isOpen, setIsOpen] = useState(false);
  const [sessionKey] = useState(getOrCreateSessionKey);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [groundingProducts, setGroundingProducts] = useState({});
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [escalating, setEscalating] = useState(false);
  const scrollRef = useRef(null);

  const hiddenRoute = pathname.startsWith('/admin') || pathname === '/assistant';

  const loadLatestHistory = useCallback(async () => {
    try {
      const list = await fetchChatConversationsApi(sessionKey);
      const first = list?.conversations?.[0];
      if (first) {
        setConversationId(first.id);
        const detail = await fetchChatHistoryApi(first.id, sessionKey);
        setMessages(detail?.messages || []);
      } else {
        setConversationId(null);
        setMessages([]);
      }
    } catch {
      // Backend offline or unavailable; handled gracefully on send
    }
  }, [sessionKey]);

  useEffect(() => {
    if (isOpen) {
      loadLatestHistory();
    }
  }, [isOpen, loadLatestHistory, isAuthenticated]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  if (hiddenRoute || isAdmin) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setInput('');
    try {
      const res = await sendChatMessageApi({
        message: trimmed,
        conversation_id: conversationId,
        session_key: sessionKey,
      });
      setConversationId(res.conversation_id);
      if (res.grounding_products?.length) {
        setGroundingProducts((prev) => ({
          ...prev,
          [res.reply.id]: res.grounding_products,
        }));
      }
      const detail = await fetchChatHistoryApi(res.conversation_id, sessionKey);
      setMessages(detail?.messages || []);
    } catch (err) {
      showToast({
        title: 'Assistant Unavailable',
        message: err.message || 'Unable to reach AURELLE Style Assistant.',
        variant: 'error',
      });
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    if (!conversationId) {
      setMessages([]);
      return;
    }
    try {
      await clearChatConversationApi(conversationId, sessionKey);
      setConversationId(null);
      setMessages([]);
      setGroundingProducts({});
      showToast({ title: 'Conversation Cleared', message: 'Chat history removed.', variant: 'info' });
    } catch (err) {
      showToast({ title: 'Clear Failed', message: err.message, variant: 'error' });
    }
  };

  const handleEscalateSupport = async () => {
    if (!isAuthenticated) {
      showToast({
        title: 'Sign In Required',
        message: 'Please sign in to connect with a live AURELLE support specialist.',
        variant: 'warning',
      });
      setIsOpen(false);
      navigate('/auth', { state: { from: '/support' } });
      return;
    }

    if (!conversationId) {
      setIsOpen(false);
      navigate('/support');
      return;
    }

    setEscalating(true);
    try {
      const res = await escalateChatToSupportApi({
        chat_conversation_id: conversationId,
        subject: 'Transferred from AURELLE Style Assistant',
      });
      showToast({
        title: 'Connected to Human Support',
        message: `Ticket #${res.conversation.id} opened in real-time support.`,
        variant: 'success',
      });
      setIsOpen(false);
      navigate('/support', { state: { activeTicketId: res.conversation.id } });
    } catch (err) {
      showToast({ title: 'Transfer Failed', message: err.message, variant: 'error' });
    } finally {
      setEscalating(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {isOpen ? (
        <div className="flex h-[520px] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-lg border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card shadow-editorial-hover">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-atelier-border dark:border-noir-border bg-atelier-ink px-4 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <BrandMonogram className="h-8 w-8" />
              <div>
                <p className="font-display text-lg font-medium leading-none">AURELLE Stylist</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-neutral-300">
                  Fashion &amp; App Assistant
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClear}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="rounded-md p-1.5 text-neutral-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close assistant"
                className="rounded-md p-1.5 text-neutral-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto bg-atelier-canvas/70 dark:bg-noir-canvas p-4"
          >
            {messages.length === 0 && (
              <div className="rounded-md border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-4 text-xs leading-relaxed text-atelier-muted dark:text-noir-muted">
                <p className="font-semibold uppercase tracking-[0.14em] text-atelier-ink dark:text-noir-ink">
                  Welcome to AURELLE
                </p>
                <p className="mt-1.5">
                  Ask about product discovery, categories &amp; filters, budget outfit ideas,
                  capsule wardrobes, wishlist, preferences, or account troubleshooting.
                </p>
              </div>
            )}

            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              const linked = groundingProducts[msg.id] || [];
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      isUser
                        ? 'bg-atelier-ink text-white dark:bg-noir-ink dark:text-noir-canvas'
                        : 'border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card text-atelier-ink dark:text-noir-ink'
                    }`}
                  >
                    {msg.content}
                  </div>
                  {linked.length > 0 && (
                    <div className="mt-2 w-[85%] space-y-1.5">
                      {linked.map((prod) => (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            navigate('/discover');
                          }}
                          className="flex w-full items-center justify-between rounded-md border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card px-3 py-2 text-left text-[11px] hover:border-atelier-accent transition-colors"
                        >
                          <span className="truncate font-medium text-atelier-ink dark:text-noir-ink">
                            {prod.title}
                          </span>
                          <span className="ml-2 shrink-0 font-semibold text-atelier-accent">
                            ₹{Number(prod.price).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-atelier-muted dark:text-noir-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-atelier-accent" />
                Consulting AURELLE catalog...
              </div>
            )}
          </div>

          {/* Human Support Transfer Bar */}
          <div className="flex items-center justify-between border-t border-atelier-border dark:border-noir-border bg-atelier-surface/70 dark:bg-noir-surface px-4 py-2">
            <span className="text-[11px] text-atelier-muted dark:text-noir-muted">
              Need live help?
            </span>
            <button
              type="button"
              onClick={handleEscalateSupport}
              disabled={escalating}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-atelier-burgundy hover:underline disabled:opacity-50"
            >
              <Headphones className="h-3.5 w-3.5" />
              {escalating ? 'Connecting...' : 'Request Human Support'}
            </button>
          </div>

          {/* Input */}
          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about outfits, budget, filters..."
              className="flex-1 rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs text-atelier-ink dark:text-noir-ink placeholder:text-atelier-muted focus:border-atelier-accent focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="flex h-9 w-9 items-center justify-center rounded-md bg-atelier-ink text-white hover:bg-neutral-800 disabled:opacity-45 dark:bg-noir-ink dark:text-noir-canvas"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open AURELLE Style Assistant"
          className="group flex items-center gap-2.5 rounded-full border border-atelier-accent/40 bg-atelier-ink px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white shadow-editorial-hover transition-all hover:bg-neutral-800 dark:bg-noir-ink dark:text-noir-canvas"
        >
          <Bot className="h-4 w-4 text-atelier-accent" />
          <span>Style Assistant</span>
        </button>
      )}
    </div>
  );
}
