import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart2,
  Bot,
  Check,
  CheckCheck,
  Headphones,
  Heart,
  KeyRound,
  Package,
  Plus,
  Search,
  Send,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Wifi,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AurelleLogo } from '../assets/brandMark';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { LoadingSpinner } from '../components/LoadingState';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useSupportSocket } from '../hooks/useSupportSocket';
import {
  adminReplySupportApi,
  changeAdminPasswordApi,
  createAdminAttributeApi,
  createProductAdminApi,
  deleteAdminAttributeApi,
  deleteProductAdminApi,
  fetchAdminAttributesApi,
  fetchAdminChatConversationsApi,
  fetchAdminChatDetailApi,
  fetchAdminDashboardApi,
  fetchAdminSupportTicketsApi,
  fetchAdminUsersApi,
  fetchAllPreferencesAdminApi,
  fetchProductPopularityAdminApi,
  fetchProductsApi,
  fetchRecommendationLogsAdminApi,
  fetchSupportTicketDetailApi,
  markSupportReadApi,
  transferChatToSupportAdminApi,
  updateAdminSupportTicketApi,
  updateAdminUserStatusApi,
  updateProductAdminApi,
} from '../services/api';

const TABS = [
  { id: 'overview', label: 'Overview & Analytics', icon: BarChart2 },
  { id: 'support', label: 'Live Support Desk', icon: Headphones },
  { id: 'catalog', label: 'Products & Taxonomy', icon: Package },
  { id: 'users', label: 'Users & Preferences', icon: Users },
  { id: 'chatbot', label: 'Chatbot Monitor', icon: Bot },
];

const EMPTY_PRODUCT = {
  title: '',
  brand: 'AURELLE STUDIO',
  category: 'Outerwear',
  color: 'Camel',
  style: 'Quiet Luxury',
  occasion: 'Workwear',
  season: 'All-Season',
  fabric: '',
  price: 4999,
  image_url: '',
  tag: 'Editorial Pick',
  description: '',
  in_stock: true,
};

export default function AdminDashboard() {
  const { token, user, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState(null);
  const [popularity, setPopularity] = useState([]);
  const [recLogs, setRecLogs] = useState([]);

  // Users & Preferences
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [userPreferences, setUserPreferences] = useState([]);

  // Products & Attributes
  const [products, setProducts] = useState([]);
  const [attributes, setAttributes] = useState([]);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [attrType, setAttrType] = useState('category');
  const [attrValue, setAttrValue] = useState('');

  // Chatbot
  const [chatConvs, setChatConvs] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);

  // Support Desk
  const [tickets, setTickets] = useState([]);
  const [ticketFilter, setTicketFilter] = useState('');
  const [activeTicketId, setActiveTicketId] = useState(null);
  const [activeTicket, setActiveTicket] = useState(null);
  const [supportMessages, setSupportMessages] = useState([]);
  const [replyInput, setReplyInput] = useState('');
  const [userTyping, setUserTyping] = useState(false);
  const supportScrollRef = useRef(null);
  const typingTimerRef = useRef(null);

  // Password Rotation Modal
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const loadOverviewAndCore = useCallback(async () => {
    try {
      const [m, pop, logs, prods, attrs, uList, prefs, chats, tix] = await Promise.all([
        fetchAdminDashboardApi(),
        fetchProductPopularityAdminApi(),
        fetchRecommendationLogsAdminApi(),
        fetchProductsApi(),
        fetchAdminAttributesApi(),
        fetchAdminUsersApi(userSearch),
        fetchAllPreferencesAdminApi(),
        fetchAdminChatConversationsApi(),
        fetchAdminSupportTicketsApi(ticketFilter),
      ]);
      setMetrics(m);
      setPopularity(pop.items || []);
      setRecLogs(logs.logs || []);
      setProducts(prods.items || []);
      setAttributes(attrs.attributes || []);
      setUsers(uList.users || []);
      setUserPreferences(prefs.items || []);
      setChatConvs(chats.conversations || []);
      setTickets(tix.conversations || []);
    } catch (err) {
      showToast({ title: 'Admin Load Error', message: err.message, variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [showToast, ticketFilter, userSearch]);

  useEffect(() => {
    loadOverviewAndCore();
  }, [loadOverviewAndCore]);

  const loadSupportDetail = useCallback(
    async (ticketId) => {
      if (!ticketId) {
        setActiveTicket(null);
        setSupportMessages([]);
        return;
      }
      try {
        const res = await fetchSupportTicketDetailApi(ticketId);
        setActiveTicket(res.conversation);
        setSupportMessages(res.messages || []);
        await markSupportReadApi(ticketId);
        fetchAdminSupportTicketsApi(ticketFilter).then((r) => setTickets(r.conversations || []));
      } catch (err) {
        showToast({ title: 'Ticket Error', message: err.message, variant: 'error' });
      }
    },
    [showToast, ticketFilter]
  );

  useEffect(() => {
    loadSupportDetail(activeTicketId);
  }, [activeTicketId, loadSupportDetail]);

  useEffect(() => {
    if (supportScrollRef.current) {
      supportScrollRef.current.scrollTop = supportScrollRef.current.scrollHeight;
    }
  }, [supportMessages, userTyping]);

  // Real-time WebSocket Handler for Admin Support Desk
  const handleAdminWsEvent = useCallback(
    (event) => {
      if (event.type === 'new_message') {
        fetchAdminSupportTicketsApi(ticketFilter).then((r) => setTickets(r.conversations || []));
        fetchAdminDashboardApi().then(setMetrics).catch(() => {});

        if (event.conversation_id === activeTicketId) {
          setSupportMessages((prev) =>
            prev.some((m) => m.id === event.message.id) ? prev : [...prev, event.message]
          );
          if (event.conversation) setActiveTicket(event.conversation);
          if (event.message.sender_role === 'user') {
            setUserTyping(false);
            markSupportReadApi(activeTicketId).catch(() => {});
          }
        }

        if (event.message.sender_role === 'user') {
          showToast({
            title: `Support Message · Ticket #${event.conversation_id}`,
            message: `${event.message.sender_name}: ${event.message.content.slice(0, 70)}`,
            variant: 'warning',
          });
        }
      } else if (event.type === 'ticket_created') {
        fetchAdminSupportTicketsApi(ticketFilter).then((r) => setTickets(r.conversations || []));
        fetchAdminDashboardApi().then(setMetrics).catch(() => {});
        showToast({
          title: 'New Support Ticket',
          message: `Incoming request #${event.conversation_id} from ${event.conversation?.user_name || 'Customer'}`,
          variant: 'info',
        });
      } else if (event.type === 'ticket_updated') {
        fetchAdminSupportTicketsApi(ticketFilter).then((r) => setTickets(r.conversations || []));
        if (event.conversation_id === activeTicketId && event.conversation) {
          setActiveTicket(event.conversation);
        }
      } else if (event.type === 'messages_read' && event.conversation_id === activeTicketId) {
        setSupportMessages((prev) =>
          prev.map((m) =>
            m.sender_role === 'admin'
              ? { ...m, delivery_status: 'read', read_at: event.read_at }
              : m
          )
        );
      } else if (event.type === 'typing' && event.conversation_id === activeTicketId) {
        if (event.sender_role === 'user') {
          setUserTyping(Boolean(event.is_typing));
        }
      }
    },
    [activeTicketId, showToast, ticketFilter]
  );

  const { connectionState, sendMessage, sendTyping } = useSupportSocket({
    token,
    enabled: Boolean(token),
    onEvent: handleAdminWsEvent,
  });

  const unreadTotal = tickets.reduce((acc, t) => acc + (t.unread_count || 0), 0);

  // Handlers
  const handleReplyChange = (val) => {
    setReplyInput(val);
    if (!activeTicketId) return;
    sendTyping(activeTicketId, Boolean(val.trim()));
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      sendTyping(activeTicketId, false);
    }, 1400);
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    const content = replyInput.trim();
    if (!content || !activeTicketId) return;
    setReplyInput('');
    sendTyping(activeTicketId, false);

    const ok = sendMessage(activeTicketId, content);
    if (!ok) {
      try {
        const res = await adminReplySupportApi(activeTicketId, content);
        setSupportMessages((prev) => [...prev, res.message]);
      } catch (err) {
        showToast({ title: 'Reply Failed', message: err.message, variant: 'error' });
        setReplyInput(content);
      }
    }
  };

  const handleUpdateTicket = async (updates) => {
    if (!activeTicketId) return;
    try {
      const res = await updateAdminSupportTicketApi(activeTicketId, updates);
      setActiveTicket((prev) => ({ ...prev, ...res.conversation }));
      fetchAdminSupportTicketsApi(ticketFilter).then((r) => setTickets(r.conversations || []));
      fetchAdminDashboardApi().then(setMetrics).catch(() => {});
      showToast({ title: 'Ticket Updated', message: `Ticket #${activeTicketId} saved.`, variant: 'success' });
    } catch (err) {
      showToast({ title: 'Update Failed', message: err.message, variant: 'error' });
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...productForm, price: Number(productForm.price) };
      if (editingProductId) {
        await updateProductAdminApi(editingProductId, payload);
        showToast({ title: 'Product Updated', message: payload.title, variant: 'success' });
      } else {
        await createProductAdminApi(payload);
        showToast({ title: 'Product Added', message: payload.title, variant: 'success' });
      }
      setProductModalOpen(false);
      setEditingProductId(null);
      setProductForm(EMPTY_PRODUCT);
      loadOverviewAndCore();
    } catch (err) {
      showToast({ title: 'Product Save Error', message: err.message, variant: 'error' });
    }
  };

  const handleDeleteProduct = async (prod) => {
    try {
      await deleteProductAdminApi(prod.id);
      showToast({ title: 'Product Deleted', message: prod.title, variant: 'info' });
      loadOverviewAndCore();
    } catch (err) {
      showToast({ title: 'Delete Failed', message: err.message, variant: 'error' });
    }
  };

  const handleAddAttribute = async (e) => {
    e.preventDefault();
    if (!attrValue.trim()) return;
    try {
      await createAdminAttributeApi({ attr_type: attrType, value: attrValue.trim() });
      setAttrValue('');
      showToast({ title: 'Attribute Added', message: `${attrType}: ${attrValue}`, variant: 'success' });
      loadOverviewAndCore();
    } catch (err) {
      showToast({ title: 'Attribute Error', message: err.message, variant: 'error' });
    }
  };

  const handleDeleteAttribute = async (attrId) => {
    try {
      await deleteAdminAttributeApi(attrId);
      loadOverviewAndCore();
    } catch (err) {
      showToast({ title: 'Error', message: err.message, variant: 'error' });
    }
  };

  const handleToggleUserStatus = async (u) => {
    try {
      await updateAdminUserStatusApi(u.id, !u.is_active);
      showToast({
        title: !u.is_active ? 'User Activated' : 'User Deactivated',
        message: u.email,
        variant: 'info',
      });
      loadOverviewAndCore();
    } catch (err) {
      showToast({ title: 'User Update Error', message: err.message, variant: 'error' });
    }
  };

  const handleInspectChat = async (convId) => {
    try {
      const detail = await fetchAdminChatDetailApi(convId);
      setSelectedChat(detail);
    } catch (err) {
      showToast({ title: 'Chat Error', message: err.message, variant: 'error' });
    }
  };

  const handleTransferChatToSupport = async (convId) => {
    try {
      const res = await transferChatToSupportAdminApi(convId);
      showToast({
        title: 'Transferred to Human Support',
        message: `Support Ticket #${res.support_conversation.id} created.`,
        variant: 'success',
      });
      setActiveTab('support');
      setActiveTicketId(res.support_conversation.id);
      loadOverviewAndCore();
    } catch (err) {
      showToast({ title: 'Transfer Failed', message: err.message, variant: 'error' });
    }
  };

  const handleChangeAdminPassword = async (e) => {
    e.preventDefault();
    try {
      await changeAdminPasswordApi({
        current_password: currentPassword,
        new_password: newPassword,
      });
      await refreshProfile();
      setPwModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      showToast({
        title: 'Admin Password Updated',
        message: 'Your administrator credentials are now rotated.',
        variant: 'success',
      });
    } catch (err) {
      showToast({ title: 'Password Error', message: err.message, variant: 'error' });
    }
  };

  if (loading) return <LoadingSpinner label="Loading AURELLE Admin Command Center..." />;

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-atelier-border dark:border-noir-border pb-6">
        <div className="space-y-3">
          <AurelleLogo size="sm" />
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant="burgundy">
              <Shield className="h-3 w-3" />
              Administrator Command Center
            </Badge>
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
              <Wifi className="h-3.5 w-3.5" />
              Support WebSocket: {connectionState}
            </span>
          </div>
          <h1 className="font-display text-4xl font-medium text-atelier-ink dark:text-noir-ink">
            AURELLE Operations &amp; Intelligence
          </h1>
          <p className="text-xs text-atelier-muted">
            Signed in as {user?.full_name} ({user?.email})
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => setPwModalOpen(true)}>
          <KeyRound className="h-3.5 w-3.5" />
          Change Admin Password
        </Button>
      </div>

      {/* Security Reminder for Demo Password */}
      {user?.must_change_password && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-amber-500/40 bg-amber-50/80 dark:bg-amber-500/10 px-5 py-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-900 dark:text-amber-300">
                Development Demo Credentials Active
              </p>
              <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-200/80">
                Rotate the seeded administrator password before deploying AURELLE to production.
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={() => setPwModalOpen(true)}>
            Rotate Password Now
          </Button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mb-8 flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-md border px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
                active
                  ? 'border-atelier-ink bg-atelier-ink text-white dark:border-noir-ink dark:bg-noir-ink dark:text-noir-canvas'
                  : 'border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card text-atelier-muted hover:text-atelier-ink'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
              {tab.id === 'support' && unreadTotal > 0 && (
                <span className="rounded-full bg-atelier-burgundy px-2 py-0.5 text-[10px] text-white">
                  {unreadTotal}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && metrics && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: 'Registered & Active Users', val: `${metrics.total_users} Total · ${metrics.active_users} Active`, icon: Users },
              { label: 'Curated Products', val: metrics.total_products, icon: Package },
              { label: 'Recommendations Generated', val: metrics.total_recommendations, icon: Sparkles },
              { label: 'Chatbot Conversations & Messages', val: `${metrics.total_chatbot_conversations} Chats · ${metrics.total_chatbot_interactions} Msgs`, icon: Bot },
              { label: 'Open Support Tickets', val: metrics.active_support_conversations, icon: Headphones },
              {
                label: 'Likes & Wishlist Activity',
                val: `${metrics.total_likes} Likes · ${metrics.total_wishlist_items} Saved`,
                icon: Heart,
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <Card key={stat.label}>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-atelier-muted">
                      {stat.label}
                    </span>
                    <Icon className="h-4 w-4 text-atelier-accent" />
                  </div>
                  <p className="mt-3 font-display text-3xl font-medium text-atelier-ink dark:text-noir-ink">
                    {stat.val}
                  </p>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="font-display text-2xl font-medium">Most Popular Categories</h2>
              <p className="mt-1 text-xs text-atelier-muted">
                Products, likes, and wishlist saves per fashion category.
              </p>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.most_popular_categories || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3DDD4" />
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="product_count" name="Products" fill="#171717" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="likes_count" name="Likes" fill="#B99A67" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="wishlist_count" name="Wishlist" fill="#713D48" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h2 className="font-display text-2xl font-medium">Recent User Activity</h2>
              <p className="mt-1 text-xs text-atelier-muted">
                Latest registrations, recommendations, and support requests from SQLite.
              </p>
              <div className="mt-4 space-y-2.5 max-h-64 overflow-y-auto">
                {(metrics.recent_user_activity || []).length === 0 ? (
                  <p className="py-6 text-xs text-atelier-muted">No recent activity yet.</p>
                ) : (
                  metrics.recent_user_activity.map((act, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 rounded-md border border-atelier-border dark:border-noir-border px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-atelier-burgundy">{act.event_type}</span>
                        <span className="mx-1.5 text-atelier-muted">·</span>
                        <span className="font-medium">{act.actor}</span>
                        <p className="truncate text-[11px] text-atelier-muted">{act.detail}</p>
                      </div>
                      <span className="shrink-0 text-[10px] text-atelier-muted">
                        {new Date(act.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="font-display text-2xl font-medium">Product Popularity</h2>
              <p className="mt-1 text-xs text-atelier-muted">
                Ranked from live SQLite likes and wishlist saves.
              </p>
              <div className="mt-4 space-y-2.5">
                {popularity.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-md border border-atelier-border dark:border-noir-border px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{item.title}</p>
                      <p className="text-atelier-muted">
                        {item.category} · ₹{Number(item.price).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                      </p>
                    </div>
                    <div className="shrink-0 text-right font-mono text-[11px]">
                      {item.likes_count} likes · {item.wishlist_count} wish
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="font-display text-2xl font-medium">Recommendation Activity</h2>
              <p className="mt-1 text-xs text-atelier-muted">
                Live recommendation requests logged across Catalog and AI Stylist.
              </p>
              <div className="mt-4 space-y-2.5 max-h-[340px] overflow-y-auto">
                {recLogs.length === 0 ? (
                  <p className="py-6 text-xs text-atelier-muted">
                    No recommendation events recorded yet.
                  </p>
                ) : (
                  recLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-md border border-atelier-border dark:border-noir-border px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">
                          {log.user_name || 'Guest Session'} ({log.source})
                        </span>
                        <span className="text-[10px] text-atelier-muted">
                          {new Date(log.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1 text-atelier-muted truncate">{log.query_context}</p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: LIVE SUPPORT DESK */}
      {activeTab === 'support' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {['', 'Open', 'In Progress', 'Resolved'].map((statusVal) => (
                <button
                  key={statusVal || 'all'}
                  type="button"
                  onClick={() => setTicketFilter(statusVal)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                    ticketFilter === statusVal
                      ? 'border-atelier-ink bg-atelier-ink text-white dark:bg-noir-ink dark:text-noir-canvas'
                      : 'border-atelier-border bg-white dark:bg-noir-card text-atelier-muted'
                  }`}
                >
                  {statusVal || 'All Tickets'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-4 p-4">
              <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-atelier-muted">
                Support Queue ({tickets.length})
              </h2>
              <div className="space-y-2 max-h-[520px] overflow-y-auto">
                {tickets.length === 0 ? (
                  <p className="py-6 text-xs text-atelier-muted">No tickets match this filter.</p>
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
                        <span className="truncate text-xs font-semibold">{t.user_name}</span>
                        {t.unread_count > 0 && (
                          <span className="rounded-full bg-atelier-burgundy px-2 py-0.5 text-[10px] text-white">
                            {t.unread_count}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs opacity-85">{t.subject}</p>
                      <div className="mt-2 flex items-center justify-between text-[10px] opacity-75">
                        <span>#{t.id} · {t.status}</span>
                        <span>{t.assigned_admin_name || 'Unassigned'}</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </Card>

            <Card padded={false} className="flex h-[580px] flex-col overflow-hidden lg:col-span-8">
              {activeTicket ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-atelier-border dark:border-noir-border px-6 py-4">
                    <div>
                      <h3 className="font-display text-2xl font-medium">{activeTicket.subject}</h3>
                      <p className="text-xs text-atelier-muted">
                        {activeTicket.user_name} ({activeTicket.user_email}) · Ticket #{activeTicket.id}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleUpdateTicket({ assigned_admin_id: user.id })}
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Assign to Me
                      </Button>
                      <select
                        aria-label="Ticket Status"
                        value={activeTicket.status}
                        onChange={(e) => handleUpdateTicket({ status: e.target.value })}
                        className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-1.5 text-xs font-semibold"
                      >
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                      </select>
                    </div>
                  </div>

                  <div
                    ref={supportScrollRef}
                    className="flex-1 space-y-4 overflow-y-auto bg-atelier-canvas/60 dark:bg-noir-canvas p-6"
                  >
                    {supportMessages.map((msg) => {
                      const isAdminMsg = msg.sender_role === 'admin';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                        >
                          <span className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-atelier-muted">
                            {isAdminMsg ? `${msg.sender_name || 'Admin'} (You)` : activeTicket.user_name}
                          </span>
                          <div
                            className={`max-w-[80%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                              isAdminMsg
                                ? 'bg-atelier-ink text-white dark:bg-noir-ink dark:text-noir-canvas'
                                : 'border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card'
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
                            {isAdminMsg && (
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
                    {userTyping && (
                      <p className="text-xs italic text-atelier-accent">
                        {activeTicket.user_name} is typing...
                      </p>
                    )}
                  </div>

                  <form
                    onSubmit={handleSendReply}
                    className="flex items-center gap-3 border-t border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card p-4"
                  >
                    <input
                      type="text"
                      value={replyInput}
                      onChange={(e) => handleReplyChange(e.target.value)}
                      placeholder="Reply instantly over WebSocket..."
                      className="flex-1 rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-4 py-2.5 text-sm focus:border-atelier-accent focus:outline-none"
                    />
                    <Button type="submit" variant="primary" disabled={!replyInput.trim()}>
                      <Send className="h-4 w-4" />
                      Reply
                    </Button>
                  </form>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
                  <Headphones className="h-10 w-10 text-atelier-accent" />
                  <p className="mt-3 font-display text-2xl">Select a Support Conversation</p>
                  <p className="mt-1 text-xs text-atelier-muted">
                    Incoming customer messages appear here instantaneously without refreshing.
                  </p>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 3: CATALOG & ATTRIBUTES */}
      {activeTab === 'catalog' && (
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-3xl font-medium">Fashion Catalog ({products.length})</h2>
            <Button
              variant="primary"
              onClick={() => {
                setEditingProductId(null);
                setProductForm(EMPTY_PRODUCT);
                setProductModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Product
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <Card key={p.id} className="flex flex-col justify-between p-5">
                <div className="flex gap-4">
                  <img
                    src={p.image_url}
                    alt={p.title}
                    className="h-24 w-20 shrink-0 rounded-sm object-cover bg-atelier-surface"
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-atelier-muted">
                      {p.category} · {p.color}
                    </p>
                    <h3 className="mt-1 font-display text-xl font-medium truncate">{p.title}</h3>
                    <p className="mt-1 text-sm font-semibold">
                      ₹{Number(p.price).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex justify-end gap-2 border-t border-atelier-border dark:border-noir-border pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingProductId(p.id);
                      setProductForm({
                        title: p.title,
                        brand: p.brand,
                        category: p.category,
                        color: p.color,
                        style: p.style,
                        occasion: p.occasion,
                        season: p.season,
                        fabric: p.fabric,
                        price: p.price,
                        image_url: p.image_url,
                        tag: p.tag,
                        description: p.description,
                        in_stock: p.in_stock,
                      });
                      setProductModalOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleDeleteProduct(p)}>
                    <Trash2 className="h-3.5 w-3.5 text-atelier-burgundy" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          <Card>
            <h3 className="font-display text-2xl font-medium">
              Manage Categories, Colors, Styles &amp; Occasions
            </h3>
            <form onSubmit={handleAddAttribute} className="mt-4 flex flex-wrap gap-3">
              <select
                value={attrType}
                onChange={(e) => setAttrType(e.target.value)}
                className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
              >
                <option value="category">Category</option>
                <option value="color">Color</option>
                <option value="style">Style</option>
                <option value="occasion">Occasion</option>
              </select>
              <input
                type="text"
                value={attrValue}
                onChange={(e) => setAttrValue(e.target.value)}
                placeholder="New attribute label..."
                className="flex-1 min-w-[200px] rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
              />
              <Button type="submit" variant="accent" size="sm">
                Add Attribute
              </Button>
            </form>

            <div className="mt-5 flex flex-wrap gap-2">
              {attributes.map((attr) => (
                <span
                  key={attr.id}
                  className="inline-flex items-center gap-2 rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-1.5 text-xs"
                >
                  <span className="font-semibold uppercase text-[10px] text-atelier-accent">
                    {attr.attr_type}
                  </span>
                  <span>{attr.value}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteAttribute(attr.id)}
                    className="text-atelier-muted hover:text-atelier-burgundy"
                    aria-label={`Delete ${attr.value}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: USERS & PREFERENCES */}
      {activeTab === 'users' && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-3xl font-medium">Registered Users ({users.length})</h2>
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-atelier-muted" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name or email..."
                className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-white dark:bg-noir-card py-2 pl-9 pr-3 text-xs"
              />
            </div>
          </div>

          <Card padded={false} className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-atelier-border dark:border-noir-border bg-atelier-surface/60 dark:bg-noir-surface uppercase tracking-wider text-atelier-muted">
                <tr>
                  <th className="px-5 py-3.5">Name</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Activity</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-atelier-border dark:divide-noir-border">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3.5 font-medium">{u.full_name}</td>
                    <td className="px-5 py-3.5 text-atelier-muted">{u.email}</td>
                    <td className="px-5 py-3.5">
                      <Badge variant={u.role === 'admin' ? 'burgundy' : 'neutral'}>{u.role}</Badge>
                    </td>
                    <td className="px-5 py-3.5 font-mono">
                      {u.wishlist_count} wish · {u.likes_count} likes · {u.support_count} tickets
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={u.is_active ? 'success' : 'warning'}>
                        {u.is_active ? 'Active' : 'Disabled'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {u.id !== user?.id && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleToggleUserStatus(u)}
                        >
                          {u.is_active ? 'Disable' : 'Enable'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <Card>
            <h3 className="font-display text-2xl font-medium">User Style Preferences</h3>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              {userPreferences.length === 0 ? (
                <p className="text-xs text-atelier-muted">No saved user preference profiles yet.</p>
              ) : (
                userPreferences.map((pref) => (
                  <div
                    key={pref.user_id}
                    className="rounded-md border border-atelier-border dark:border-noir-border p-4 text-xs"
                  >
                    <p className="font-semibold">{pref.full_name} ({pref.email})</p>
                    <p className="mt-1 text-atelier-muted">
                      Styles: {pref.preferred_styles.join(', ') || 'Any'}
                    </p>
                    <p className="text-atelier-muted">
                      Colors: {pref.preferred_colors.join(', ') || 'Any'}
                    </p>
                    <p className="text-atelier-muted">
                      Budget: ₹{Number(pref.budget_min).toLocaleString('en-IN')}–₹{Number(pref.budget_max).toLocaleString('en-IN')} · {pref.climate}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 5: CHATBOT MONITOR */}
      {activeTab === 'chatbot' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 p-4">
            <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-atelier-muted">
              AI Style Assistant Sessions ({chatConvs.length})
            </h2>
            <div className="space-y-2 max-h-[520px] overflow-y-auto">
              {chatConvs.length === 0 ? (
                <p className="py-6 text-xs text-atelier-muted">No chatbot conversations recorded yet.</p>
              ) : (
                chatConvs.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleInspectChat(c.id)}
                    className={`w-full rounded-md border p-3.5 text-left transition-colors ${
                      selectedChat?.conversation?.id === c.id
                        ? 'border-atelier-ink bg-atelier-ink text-white dark:bg-noir-ink dark:text-noir-canvas'
                        : 'border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface'
                    }`}
                  >
                    <p className="truncate text-xs font-semibold">{c.title}</p>
                    <p className="mt-1 text-[10px] opacity-80">
                      {c.user_email || `Guest (${c.session_key})`} · {c.message_count} messages
                    </p>
                  </button>
                ))
              )}
            </div>
          </Card>

          <Card className="lg:col-span-7">
            {selectedChat ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-atelier-border dark:border-noir-border pb-4">
                  <div>
                    <h3 className="font-display text-2xl font-medium">
                      {selectedChat.conversation.title}
                    </h3>
                    <p className="text-xs text-atelier-muted">
                      {selectedChat.conversation.user_email || 'Anonymous Guest Session'}
                    </p>
                  </div>
                  {selectedChat.conversation.user_id && (
                    <Button
                      variant="burgundy"
                      size="sm"
                      onClick={() => handleTransferChatToSupport(selectedChat.conversation.id)}
                    >
                      <Headphones className="h-3.5 w-3.5" />
                      Transfer to Human Support
                    </Button>
                  )}
                </div>

                <div className="max-h-[420px] space-y-3 overflow-y-auto">
                  {selectedChat.messages.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-md border border-atelier-border dark:border-noir-border p-3 text-xs"
                    >
                      <div className="flex justify-between font-semibold uppercase text-[10px] text-atelier-muted">
                        <span>{m.sender}</span>
                        <span>{m.mode}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-line">{m.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="py-16 text-center text-xs text-atelier-muted">
                Select a chatbot session to inspect transcript or transfer to human support.
              </p>
            )}
          </Card>
        </div>
      )}

      {/* Add/Edit Product Modal */}
      <Modal
        isOpen={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editingProductId ? 'Edit Fashion Product' : 'Add Fashion Product'}
        subtitle="AURELLE Catalog Management"
      >
        <form onSubmit={handleSaveProduct} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              required
              placeholder="Product Title"
              value={productForm.title}
              onChange={(e) => setProductForm((f) => ({ ...f, title: e.target.value }))}
              className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Brand"
              value={productForm.brand}
              onChange={(e) => setProductForm((f) => ({ ...f, brand: e.target.value }))}
              className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Category"
              value={productForm.category}
              onChange={(e) => setProductForm((f) => ({ ...f, category: e.target.value }))}
              className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Color"
              value={productForm.color}
              onChange={(e) => setProductForm((f) => ({ ...f, color: e.target.value }))}
              className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Style"
              value={productForm.style}
              onChange={(e) => setProductForm((f) => ({ ...f, style: e.target.value }))}
              className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Occasion"
              value={productForm.occasion}
              onChange={(e) => setProductForm((f) => ({ ...f, occasion: e.target.value }))}
              className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
            />
            <input
              required
              type="number"
              min={1}
              placeholder="Price (₹)"
              value={productForm.price}
              onChange={(e) => setProductForm((f) => ({ ...f, price: e.target.value }))}
              className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
            />
            <input
              placeholder="Fabric"
              value={productForm.fabric}
              onChange={(e) => setProductForm((f) => ({ ...f, fabric: e.target.value }))}
              className="rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
            />
          </div>
          <input
            required
            placeholder="High-Resolution Image URL (https://...)"
            value={productForm.image_url}
            onChange={(e) => setProductForm((f) => ({ ...f, image_url: e.target.value }))}
            className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            placeholder="Editorial description..."
            value={productForm.description}
            onChange={(e) => setProductForm((f) => ({ ...f, description: e.target.value }))}
            className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3 py-2 text-xs"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setProductModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editingProductId ? 'Save Changes' : 'Create Product'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Admin Change Password Modal */}
      <Modal
        isOpen={pwModalOpen}
        onClose={() => setPwModalOpen(false)}
        title="Rotate Administrator Password"
        subtitle="Production Security Requirement"
      >
        <form onSubmit={handleChangeAdminPassword} className="space-y-4">
          <input
            type="password"
            required
            placeholder="Current Password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3.5 py-2.5 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New Strong Password (min 8 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full rounded-md border border-atelier-border dark:border-noir-border bg-atelier-canvas dark:bg-noir-surface px-3.5 py-2.5 text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPwModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Update Password
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
