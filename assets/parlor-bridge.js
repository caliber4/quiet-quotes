window.ParlorBridge = function ParlorBridge() {
  'use strict';

  const NAMESPACE = 'parlor-bridge';
  const VERSION = 1;
  const STATUS_MAX_CHARS = 80;
  const CHAT_MAX_CHARS = 240;
  const STATUS_MIN_INTERVAL_MS = 1050;
  const CHAT_MIN_INTERVAL_MS = 3050;

  const isEmbedded = window.parent && window.parent !== window;

  // Avoid sending Parlor handshake frames when explicitly hosted inside Free4Talk
  const isKnownFree4TalkParent = () => {
    try {
      const ancestors = window.location.ancestorOrigins;
      if (ancestors && ancestors.length > 0) {
        const topOrigin = ancestors[0];
        if (
          topOrigin === 'https://www.free4talk.com' ||
          topOrigin === 'http://localhost:6969'
        ) {
          return true;
        }
      }
    } catch (err) {
      // Ignore restricted ancestorOrigins access
    }
    return false;
  };

  const isAllowedOrigin = (origin) => {
    if (typeof origin !== 'string' || !origin) return false;
    try {
      const parsed = new URL(origin);
      if (parsed.protocol === 'https:') return true;
      if (
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
      ) {
        return true;
      }
    } catch (err) {
      return false;
    }
    return false;
  };

  let connected = false;
  let parentOrigin = null;
  let lastStatusSentAt = 0;
  let pendingStatusTimer = null;
  let pendingStatusText = '';
  let lastChatSentAt = 0;

  const makeEnvelope = (type, payload) => ({
    namespace: NAMESPACE,
    version: VERSION,
    type: type,
    payload: payload,
  });

  const postToParent = (type, payload, targetOrigin) => {
    if (!isEmbedded) return false;
    const origin = targetOrigin || parentOrigin;
    if (!origin) return false;
    window.parent.postMessage(makeEnvelope(type, payload), origin);
    return true;
  };

  const clampText = (value, maxChars) => {
    if (typeof value !== 'string') return '';
    return value.replace(/\s+/g, ' ').trim().slice(0, maxChars);
  };

  const flushStatus = () => {
    pendingStatusTimer = null;
    if (!connected || !pendingStatusText) return;
    const text = pendingStatusText;
    pendingStatusText = '';
    lastStatusSentAt = Date.now();
    postToParent('game:status', { text: text });
  };

  const sendStatus = (rawText) => {
    if (!connected) return false;
    const text = clampText(rawText, STATUS_MAX_CHARS);
    if (!text) return false;

    const elapsed = Date.now() - lastStatusSentAt;
    if (elapsed >= STATUS_MIN_INTERVAL_MS && !pendingStatusTimer) {
      lastStatusSentAt = Date.now();
      return postToParent('game:status', { text: text });
    }

    pendingStatusText = text;
    if (!pendingStatusTimer) {
      const waitMs = Math.max(50, STATUS_MIN_INTERVAL_MS - elapsed);
      pendingStatusTimer = window.setTimeout(flushStatus, waitMs);
    }
    return true;
  };

  const sendChat = (rawText) => {
    if (!connected) return { ok: false, reason: 'disconnected' };
    const text = clampText(rawText, CHAT_MAX_CHARS);
    if (!text) return { ok: false, reason: 'empty' };

    const elapsed = Date.now() - lastChatSentAt;
    if (elapsed < CHAT_MIN_INTERVAL_MS) {
      return { ok: false, reason: 'rate-limited' };
    }

    lastChatSentAt = Date.now();
    const sent = postToParent('game:chat', { text: text });
    return { ok: sent, reason: sent ? '' : 'failed' };
  };

  const handleMessage = (event) => {
    if (!isEmbedded) return;
    if (event.source !== window.parent) return;
    if (!isAllowedOrigin(event.origin)) return;

    const msg = event.data;
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return;
    if (msg.namespace !== NAMESPACE || msg.version !== VERSION) return;
    if (!msg.payload || typeof msg.payload !== 'object') return;

    // Pin the verified parent origin on the first valid Parlor message
    if (!parentOrigin) {
      parentOrigin = event.origin;
    } else if (event.origin !== parentOrigin) {
      return;
    }

    switch (msg.type) {
      case 'parlor:init':
        connected = true;
        window.dispatchEvent(new window.CustomEvent('parlor:init', { detail: msg.payload }));
        if (msg.payload.theme === 'light' || msg.payload.theme === 'dark') {
          window.dispatchEvent(
            new window.CustomEvent('parlor:theme', { detail: { theme: msg.payload.theme } })
          );
        }
        break;
      case 'parlor:participants':
        window.dispatchEvent(
          new window.CustomEvent('parlor:participants', { detail: msg.payload })
        );
        break;
      case 'parlor:self':
        window.dispatchEvent(new window.CustomEvent('parlor:self', { detail: msg.payload }));
        break;
      case 'parlor:room':
        window.dispatchEvent(new window.CustomEvent('parlor:room', { detail: msg.payload }));
        break;
      case 'parlor:event':
        if (
          msg.payload.kind === 'theme-changed' &&
          (msg.payload.theme === 'light' || msg.payload.theme === 'dark')
        ) {
          window.dispatchEvent(
            new window.CustomEvent('parlor:theme', { detail: { theme: msg.payload.theme } })
          );
        }
        break;
      default:
        break;
    }
  };

  const sendReady = () => {
    if (!isEmbedded || isKnownFree4TalkParent()) return;
    // Parlor uses referrerPolicy="no-referrer", so document.referrer is empty.
    // Announce stateless game:ready once; subsequent messages use the pinned parentOrigin.
    window.parent.postMessage(
      makeEnvelope('game:ready', { supportedVersions: [VERSION], sdkVersion: '1.0.0' }),
      '*'
    );
  };

  window.addEventListener('message', handleMessage);

  return {
    isEmbedded: isEmbedded,
    isConnected: () => connected,
    sendReady: sendReady,
    sendStatus: sendStatus,
    sendChat: sendChat,
  };
};
