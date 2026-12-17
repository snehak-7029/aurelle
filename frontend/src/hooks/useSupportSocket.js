import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupportWsUrl } from '../services/api';

export function useSupportSocket({ token, enabled = true, onEvent }) {
  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const attemptsRef = useRef(0);
  const onEventRef = useRef(onEvent);

  const [connectionState, setConnectionState] = useState('disconnected');
  const [adminOnline, setAdminOnline] = useState(false);
  const [onlineAdminCount, setOnlineAdminCount] = useState(0);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  const connect = useCallback(() => {
    if (!enabled || !token) return;

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return;
    }

    setConnectionState(attemptsRef.current > 0 ? 'reconnecting' : 'connecting');
    const ws = new WebSocket(getSupportWsUrl(token));
    wsRef.current = ws;

    ws.onopen = () => {
      attemptsRef.current = 0;
      setConnectionState('connected');
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'presence') {
          setAdminOnline(Boolean(data.admin_online));
          setOnlineAdminCount(Number(data.online_admin_count || 0));
        }
        onEventRef.current?.(data);
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onclose = (event) => {
      wsRef.current = null;
      if (!enabled || !token || event.code === 4401) {
        setConnectionState('disconnected');
        return;
      }
      attemptsRef.current += 1;
      const delay = Math.min(10000, 1000 * 2 ** Math.min(attemptsRef.current - 1, 3));
      setConnectionState('reconnecting');
      reconnectTimerRef.current = window.setTimeout(() => {
        connect();
      }, delay);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, [enabled, token]);

  useEffect(() => {
    if (enabled && token) {
      connect();
    } else {
      setConnectionState('disconnected');
    }

    return () => {
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect, enabled, token]);

  const sendPayload = useCallback((payload) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  const sendMessage = useCallback(
    (conversationId, content) =>
      sendPayload({ type: 'send_message', conversation_id: conversationId, content }),
    [sendPayload]
  );

  const sendTyping = useCallback(
    (conversationId, isTyping) =>
      sendPayload({ type: 'typing', conversation_id: conversationId, is_typing: isTyping }),
    [sendPayload]
  );

  const markRead = useCallback(
    (conversationId) => sendPayload({ type: 'mark_read', conversation_id: conversationId }),
    [sendPayload]
  );

  return {
    connectionState,
    adminOnline,
    onlineAdminCount,
    sendMessage,
    sendTyping,
    markRead,
  };
}
