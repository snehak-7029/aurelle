import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Check,
  CheckCheck,
  Headphones,
  Plus,
  Send,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { LoadingSpinner } from '../components/LoadingState';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSupportSocket } from '../hooks/useSupportSocket';
import {
  closeSupportTicketApi,
  createSupportTicketApi,
  fetchSupportPresenceApi,
  fetchSupportTicketDetailApi,
  fetchUserSupportTicketsApi,
  markSupportReadApi,
  postSupportMessageApi,
} from '../services/api';

const STATUS_VARIANT = {
  Open: 'burgundy',
  'In Progress': 'accent',
  Resolved: 'success',
};

export default function Support() {
  const { token } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();

  const [tickets, setTickets] = useState([]);
  const [activeTicketId, setActiveTicketId] = useState(location.state?.activeTicketId || null);
  const [activeTicket, setActiveTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [messageInput, setMessageInput] = useState('');
  const [adminTyping, setAdminTyping] = useState(false);
  const [initialAdminOnline, setInitialAdminOnline] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newSubject, setNewSubject] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [creating, setCreating] = useState(false);

  const scrollRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const loadTickets = useCallback(async () => {
    try {
      const [listRes, presenceRes] = await Promise.all([
        fetchUserSupportTicketsApi(),
        fetchSupportPresenceApi(),
      ]);
      const list = listRes.conversations || [];
      setTickets(list);
      setInitialAdminOnline(Boolean(presenceRes.admin_online));
      if (!activeTicketId && list.length > 0) {
        setActiveTicketId(list[0].id);
      }
    } catch (err) {
      showToast({ title: 'Support Load Error', message: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [activeTicketId, showToast]);

  const loadTicketDetail = useCallback(
    async (ticketId) => {
      if (!ticketId) {
        setActiveTicket(null);
        setMessages([]);
        return;
      }
      try {
        const res = await fetchSupportTicketDetailApi(ticketId);
        setActiveTicket(res.conversation);
        setMessages(res.messages || []);
        await markSupportReadApi(ticketId);
      } catch (err) {
        showToast({ title: 'Ticket Error', message: err.message, variant: 'error' });
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    loadTicketDetail(activeTicketId);
  }, [activeTicketId, loadTicketDetail]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, adminTyping]);

  const handleWsEvent = useCallback(
    (event) => {
      if (event.type === 'new_message') {
        loadTickets();
        if (event.conversation_id === activeTicketId) {
          setMessages((prev) =>
            prev.some((m) => m.id === event.message.id) ? prev : [...prev, event.message]
          );
          if (event.conversation) setActiveTicket(event.conversation);
          if (event.message.sender_role === 'admin') {
            setAdminTyping(false);
            markSupportReadApi(activeTicketId).catch(() => {});
          }
        } else if (event.message.sender_role === 'admin') {
          showToast({
            title: 'New Support Reply',
            message: event.message.content.slice(0, 80),
            variant: 'success',
          });
        }
      } else if (event.type === 'messages_read' && event.conversation_id === activeTicketId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.sender_role === 'user'
              ? { ...m, delivery_status: 'read', read_at: event.read_at }
              : m
          )
        );
      } else if (event.type === 'typing' && event.conversation_id === activeTicketId) {
        if (event.sender_role === 'admin') {
          setAdminTyping(Boolean(event.is_typing));
        }
      } else if (event.type === 'ticket_updated' || event.type === 'ticket_created') {
        loadTickets();
        if (event.conversation_id === activeTicketId && event.conversation) {
          setActiveTicket(event.conversation);
        }
      }
    },
    [activeTicketId, loadTickets, showToast]
  );

  const { connectionState, adminOnline, sendMessage, sendTyping, markRead } = useSupportSocket({
    token,
    enabled: Boolean(token),
    onEvent: handleWsEvent,
  });

  const isAdminLive = connectionState === 'connected' ? adminOnline : initialAdminOnline;

  const handleTypingChange = (val) => {
    setMessageInput(val);
    if (!activeTicketId) return;
    sendTyping(activeTicketId, Boolean(val.trim()));
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      sendTyping(activeTicketId, false);
    }, 1500);
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    const content = messageInput.trim();
    if (!content || !activeTicketId) return;

    setMessageInput('');
    sendTyping(activeTicketId, false);

    const sentViaWs = sendMessage(activeTicketId, content);
    if (!sentViaWs) {
      try {
        const res = await postSupportMessageApi(activeTicketId, content);
        setMessages((prev) => [...prev, res.message]);
      } catch (err) {
        showToast({ title: 'Send Failed', message: err.message, variant: 'error' });
        setMessageInput(content);
      }
    } else {
      markRead(activeTicketId);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    setCreating(true);
    try {
      const res = await createSupportTicketApi({
        subject: newSubject.trim() || 'Style & Account Support',
        initial_message: newMessage.trim(),
      });
      setCreateOpen(false);
      setNewSubject('');
      setNewMessage('');
      await loadTickets();
      setActiveTicketId(res.conversation.id);
      showToast({
        title: 'Support Request Opened',
        message: `Ticket #${res.conversation.id} sent to our support desk.`,
        variant: 'success',
      });
    } catch (err) {
      showToast({ title: 'Creation Failed', message: err.message, variant: 'error' });
    } finally {
      setCreating(false);
    }
  };

  const handleCloseTicket = async () => {
    if (!activeTicketId) return;
    try {
      const res = await closeSupportTicketApi(activeTicketId);
      setActiveTicket(res.conversation);
      await loadTickets();
      showToast({ title: 'Conversation Resolved', message: `Ticket #${activeTicketId} closed.`, variant: 'info' });
    } catch (err) {
      showToast({ title: 'Error', message: err.message, variant: 'error' });
    }
  };

  if (loading) return <LoadingSpinner label="Connecting to AURELLE Customer Support..." />;

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-atelier-border dark:border-noir-border pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="accent">Real-Time Support</Badge>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card px-3 py-1 text-[11px] font-medium">
              <span className={`h-2 w-2 rounded-full ${isAdminLive ? 'bg-emerald-600' : 'bg-atelier-muted'}`} />
              {isAdminLive ? 'Specialist Online' : 'Specialist Offline (Messages Saved)'}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] text-atelier-muted">
              {connectionState === 'connected' ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-600" /> Live WebSocket
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-atelier-burgundy" /> {connectionState}
                </>
              )}
            </span>
          </div>
          <h1 className="mt-2 font-display text-4xl font-medium text-atelier-ink dark:text-noir-ink">
            Customer Support Concierge
          </h1>
        </div>

        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New Support Conversation
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Conversation List */}
        <Card className="lg:col-span-4 p-4">
          <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-atelier-muted">
            Your Conversations ({tickets.length})
          </h2>
          <div className="space-y-2 max-h-[500px] overflow-y-auto">
            {tickets.length === 0 ? (
              <div className="py-8 text-center">
                <Headphones className="mx-auto h-7 w-7 text-atelier-muted" />
                <p className="mt-2 text-xs text-atelier-muted">
                  No support tickets yet. Click &ldquo;New Support Conversation&rdquo; to begin.
                </p>
              </div>
            ) : (
              tickets.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTicketId(t.id)}
                  className={`w-full rounded-md border p-3.5 text-left transition-colors ${
                    activeTicketId === t.id
                      ? 'border-atelier-ink bg-atelier-ink text-white dark:border-noir-ink dark:bg-noir-ink dark:text-noir-canvas'
                      : 'border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface hover:border-atelier-accent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">{t.subject}</span>
                    {t.unread_count > 0 && (
                      <span className="rounded-full bg-atelier-burgundy px-2 py-0.5 text-[10px] font-semibold text-white">
                        {t.unread_count}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10px] opacity-80">
                    <span>#{t.id} · {t.status}</span>
                    <span>{new Date(t.updated_at).toLocaleDateString()}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Active Conversation */}
        <Card padded={false} className="flex h-[580px] flex-col overflow-hidden lg:col-span-8">
          {activeTicket ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-atelier-border dark:border-noir-border px-6 py-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-display text-2xl font-medium">{activeTicket.subject}</h2>
                    <Badge variant={STATUS_VARIANT[activeTicket.status] || 'neutral'}>
                      {activeTicket.status}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-atelier-muted">
                    Ticket #{activeTicket.id}
                    {activeTicket.assigned_admin_name
                      ? ` · Assigned to ${activeTicket.assigned_admin_name}`
                      : ' · Awaiting specialist assignment'}
                  </p>
                </div>

                {activeTicket.status !== 'Resolved' && (
                  <Button variant="outline" size="sm" onClick={handleCloseTicket}>
                    <XCircle className="h-3.5 w-3.5" />
                    Close Resolved Ticket
                  </Button>
                )}
              </div>

              <div
                ref={scrollRef}
                className="flex-1 space-y-4 overflow-y-auto bg-atelier-canvas/60 dark:bg-noir-canvas p-6"
              >
                {messages.map((msg) => {
                  const isMine = msg.sender_role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <span className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-atelier-muted">
                        {isMine ? 'You' : `${msg.sender_name || 'Support Specialist'} (Admin)`}
                      </span>
                      <div
                        className={`max-w-[80%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                          isMine
                            ? 'bg-atelier-ink text-white dark:bg-noir-ink dark:text-noir-canvas'
                            : 'border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card text-atelier-ink dark:text-noir-ink'
                        }`}
                      >
                        {msg.content}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[10px] text-atelier-muted">
                        <span>
                          {new Date(msg.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {isMine && (
                          <span className="inline-flex items-center gap-0.5 capitalize">
                            ·
                            {msg.delivery_status === 'read' ? (
                              <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                            ) : msg.delivery_status === 'delivered' ? (
                              <CheckCheck className="h-3.5 w-3.5 text-atelier-accent" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            {msg.delivery_status}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}

                {adminTyping && (
                  <p className="text-xs italic text-atelier-accent">
                    AURELLE Specialist is typing...
                  </p>
                )}
              </div>

              <form
                onSubmit={handleSendMessage}
                className="flex items-center gap-3 border-t border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-4"
              >
                <input
                  type="text"
                  disabled={activeTicket.status === 'Resolved'}
                  value={messageInput}
                  onChange={(e) => handleTypingChange(e.target.value)}
                  placeholder={
                    activeTicket.status === 'Resolved'
                      ? 'This conversation is marked Resolved.'
                      : 'Write a message to AURELLE Support...'
                  }
                  className="flex-1 rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-4 py-2.5 text-sm focus:border-atelier-accent focus:outline-none disabled:opacity-60"
                />
                <Button
                  type="submit"
                  variant="primary"
                  disabled={!messageInput.trim() || activeTicket.status === 'Resolved'}
                >
                  <Send className="h-4 w-4" />
                  Send
                </Button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <Headphones className="h-10 w-10 text-atelier-accent" />
              <h2 className="mt-4 font-display text-2xl font-medium">
                Select or Open a Support Conversation
              </h2>
              <p className="mt-2 max-w-md text-xs text-atelier-muted">
                All messages are saved in SQLite and delivered instantaneously over WebSockets.
              </p>
              <Button variant="primary" className="mt-5" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Open Support Request
              </Button>
            </div>
          )}
        </Card>
      </div>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Open Support Conversation"
        subtitle="Real-Time Human Concierge"
      >
        <form onSubmit={handleCreateTicket} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
              Subject
            </label>
            <input
              type="text"
              required
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="e.g., Capsule Recommendation or Account Help"
              className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
              Message
            </label>
            <textarea
              required
              rows={4}
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Describe how our team can assist you..."
              className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creating}>
              Start Live Chat
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
