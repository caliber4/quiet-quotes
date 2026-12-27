window.Free4Talk = function Free4Talk() {
  'use strict';

  const isEmbedded = window.parent && window.parent !== window;
  const isDEV = window.location.href.indexOf('http://localhost:3456/') === 0;
  const PARENT_ORIGIN = isDEV ? 'http://localhost:6969' : 'https://www.free4talk.com';

  const COMMAND = {
    ME: 'ME',
    PARTICIPANT_LIST: 'PARTICIPANT_LIST',
    DISPLAY_MODE: 'DISPLAY_MODE',
    READY: 'READY',
    MESSAGE: 'MESSAGE',
  };

  const PROTOCOL = {
    TCP: 'TCP',
    UDP: 'UDP',
  };

  const postMessage = (payload) => {
    if (!isEmbedded) return;
    window.parent.postMessage(payload, PARENT_ORIGIN);
  };

  const sendReady = () => {
    postMessage({ cmd: COMMAND.READY });
  };

  const sendMessage = (to, data, options) => {
    const protocol = options && options.protocol ? options.protocol : PROTOCOL.TCP;
    const recipient = Array.isArray(to) ? to.join('|') : to;
    if (!recipient) return;
    postMessage({
      cmd: COMMAND.MESSAGE,
      protocol: protocol,
      to: recipient,
      data: data,
    });
  };

  const sendTcpMessage = (to, data) => sendMessage(to, data, { protocol: PROTOCOL.TCP });
  const sendUdpMessage = (to, data) => sendMessage(to, data, { protocol: PROTOCOL.UDP });

  const handleMessage = (event) => {
    if (event.source !== window.parent) return;
    if (event.origin !== PARENT_ORIGIN) return;

    const message = event.data;
    if (!message || typeof message !== 'object') return;

    const from = message.from;
    const data = message.data;

    switch (message.cmd) {
      case COMMAND.ME:
        window.dispatchEvent(new window.CustomEvent('free4talk:me', { detail: { from: from, data: data } }));
        break;
      case COMMAND.PARTICIPANT_LIST:
        window.dispatchEvent(new window.CustomEvent('free4talk:participant-list', { detail: { from: from, data: data } }));
        break;
      case COMMAND.DISPLAY_MODE:
        window.dispatchEvent(new window.CustomEvent('free4talk:display-mode', { detail: { from: from, data: data } }));
        break;
      case COMMAND.READY:
        window.dispatchEvent(new window.CustomEvent('free4talk:ready', { detail: { from: from, data: data } }));
        break;
      case COMMAND.MESSAGE:
        window.dispatchEvent(new window.CustomEvent('free4talk:message', { detail: { from: from, data: data } }));
        break;
      default:
        break;
    }
  };

  const ALLOWED_STYLE_KEYS = [
    'fontFamily',
    'fontSize',
    'fontWeight',
    'fontStyle',
    'lineHeight',
    'letterSpacing',
    'color',
    'textAlign',
    'textDecoration',
    'textDecorationColor',
    'textDecorationStyle',
    'textDecorationThickness',
    'textUnderlineOffset',
    'textTransform',
    'textShadow',
    'whiteSpace',
    'wordBreak',
    'overflowWrap',
    'textOverflow',
    'width',
    'height',
    'minWidth',
    'minHeight',
    'maxWidth',
    'maxHeight',
    'overflow',
  ];

  const createClientIframe = (type, id, styles) => {
    const params = new window.URLSearchParams({
      type: type,
      id: id,
    });
    if (styles && typeof styles === 'object') {
      ALLOWED_STYLE_KEYS.forEach((key) => {
        if (styles[key]) {
          params.set(key, String(styles[key]));
        }
      });
    }
    const iframe = document.createElement('iframe');
    iframe.src = PARENT_ORIGIN + '/external-app-client.html?' + params.toString();
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    iframe.setAttribute('title', type === 'avatar' ? 'Participant avatar' : 'Participant name');
    iframe.setAttribute('loading', 'lazy');
    if (styles && styles.width) {
      iframe.setAttribute('width', String(parseInt(styles.width, 10) || 32));
    }
    if (styles && styles.height) {
      iframe.setAttribute('height', String(parseInt(styles.height, 10) || 24));
    }
    iframe.style.border = 'none';
    iframe.style.background = 'transparent';
    return iframe;
  };

  window.addEventListener('message', handleMessage);

  return {
    isEmbedded: isEmbedded,
    parentOrigin: PARENT_ORIGIN,
    sendReady: sendReady,
    sendMessage: sendMessage,
    sendTcpMessage: sendTcpMessage,
    sendUdpMessage: sendUdpMessage,
    createClientIframe: createClientIframe,
  };
};
