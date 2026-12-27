(function () {
  'use strict';

  const STORAGE_KEY = 'quiet-quotes:v1';
  const ALL_CATEGORY = 'All';
  const ROLE = {
    OWNER: 'OWNER',
    GUEST: 'GUEST',
  };
  const DISPLAY_MODE = {
    NORMAL: 'NORMAL',
    MINIMIZED: 'MINIMIZED',
  };
  const MSG_TYPE = {
    SPOTLIGHT_QUOTE: 'SPOTLIGHT_QUOTE',
    REQUEST_SYNC: 'REQUEST_SYNC',
  };

  const CATEGORIES = Array.isArray(window.QUOTES_CATEGORIES) ? window.QUOTES_CATEGORIES : [];
  const QUOTES = Array.isArray(window.QUOTES_DATA) ? window.QUOTES_DATA : [];
  const PROMPTS =
    window.QUOTES_PROMPTS && typeof window.QUOTES_PROMPTS === 'object'
      ? window.QUOTES_PROMPTS
      : {};
  const QUOTE_BY_ID = new Map(QUOTES.map((q) => [q.id, q]));

  const free4Talk = window.Free4Talk();
  const parlorBridge = typeof window.ParlorBridge === 'function' ? window.ParlorBridge() : null;

  const els = {
    html: document.documentElement,
    body: document.body,
    themeMeta: document.querySelector('meta[name="theme-color"]'),
    roomRoleBadge: document.getElementById('roomRoleBadge'),
    participantsBtn: document.getElementById('participantsBtn'),
    roomCount: document.getElementById('roomCount'),
    themeToggle: document.getElementById('themeToggle'),
    openIndexBtn: document.getElementById('openIndexBtn'),
    categoryTrack: document.getElementById('categoryTrack'),
    stageInner: document.getElementById('stageInner'),
    quoteCategory: document.getElementById('quoteCategory'),
    returnToHostBtn: document.getElementById('returnToHostBtn'),
    quoteText: document.getElementById('quoteText'),
    quoteAuthor: document.getElementById('quoteAuthor'),
    quoteSource: document.getElementById('quoteSource'),
    discussionPrompt: document.getElementById('discussionPrompt'),
    quoteCounter: document.getElementById('quoteCounter'),
    syncStatus: document.getElementById('syncStatus'),
    prevBtn: document.getElementById('prevBtn'),
    shuffleBtn: document.getElementById('shuffleBtn'),
    nextBtn: document.getElementById('nextBtn'),
    saveBtn: document.getElementById('saveBtn'),
    saveLabel: document.getElementById('saveLabel'),
    copyBtn: document.getElementById('copyBtn'),
    copyLabel: document.getElementById('copyLabel'),
    promptBtn: document.getElementById('promptBtn'),
    shareChatBtn: document.getElementById('shareChatBtn'),
    shareChatLabel: document.getElementById('shareChatLabel'),
    syncToggleBtn: document.getElementById('syncToggleBtn'),
    syncToggleLabel: document.getElementById('syncToggleLabel'),
    participantsPopover: document.getElementById('participantsPopover'),
    closeParticipantsBtn: document.getElementById('closeParticipantsBtn'),
    participantList: document.getElementById('participantList'),
    sheetBackdrop: document.getElementById('sheetBackdrop'),
    indexSheet: document.getElementById('indexSheet'),
    indexSubtitle: document.getElementById('indexSubtitle'),
    closeIndexBtn: document.getElementById('closeIndexBtn'),
    searchInput: document.getElementById('searchInput'),
    tabAll: document.getElementById('tabAll'),
    tabSaved: document.getElementById('tabSaved'),
    savedCountBadge: document.getElementById('savedCountBadge'),
    indexList: document.getElementById('indexList'),
  };

  const loadPrefs = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (err) {
      return {};
    }
  };

  const savedPrefs = loadPrefs();

  const initialTheme =
    savedPrefs.theme === 'dark' || savedPrefs.theme === 'light'
      ? savedPrefs.theme
      : els.html.getAttribute('data-theme') || 'light';

  const initialSavedIds = new Set(
    Array.isArray(savedPrefs.savedIds)
      ? savedPrefs.savedIds.filter((id) => QUOTE_BY_ID.has(id))
      : []
  );

  const initialQuoteId = QUOTE_BY_ID.has(savedPrefs.lastQuoteId)
    ? savedPrefs.lastQuoteId
    : QUOTES[0]
    ? QUOTES[0].id
    : 1;

  const state = {
    theme: initialTheme,
    category: ALL_CATEGORY,
    currentId: initialQuoteId,
    history: [initialQuoteId],
    historyIndex: 0,
    savedIds: initialSavedIds,
    indexTab: 'all',
    searchQuery: '',
    showPrompt: Boolean(savedPrefs.showPrompt),
    isIndexOpen: false,
    isParticipantsOpen: false,
    // Free4Talk room state
    inRoom: false,
    me: { id: '', role: '' },
    participants: [],
    displayMode: DISPLAY_MODE.NORMAL,
    ownerSpotlight: null, // { quoteId, category }
    ownerBroadcastEnabled: true,
    followHost: true,
  };

  let transitionTimer = null;
  let copyTimer = null;
  let shareTimer = null;
  let lastFocusedBeforeSheet = null;

  const persistPrefs = () => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          theme: state.theme,
          savedIds: Array.from(state.savedIds),
          lastQuoteId: state.currentId,
          showPrompt: state.showPrompt,
        })
      );
    } catch (err) {
      // Ignore storage quota or restricted iframe storage errors
    }
  };

  const padNumber = (num) => String(num).padStart(3, '0');

  const getFilteredQuotes = (category) => {
    const activeCat = category || state.category;
    if (activeCat === ALL_CATEGORY) return QUOTES;
    return QUOTES.filter((q) => q.category === activeCat);
  };

  const getCurrentQuote = () => QUOTE_BY_ID.get(state.currentId) || QUOTES[0];

  const getOtherParticipantIds = () =>
    state.participants
      .map((p) => p && p.id)
      .filter((id) => id && id !== state.me.id);

  const getOwnerParticipant = () =>
    state.participants.find((p) => p && p.role === ROLE.OWNER) || null;

  const applyTheme = (theme) => {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    els.html.setAttribute('data-theme', state.theme);
    if (els.themeMeta) {
      els.themeMeta.setAttribute('content', state.theme === 'dark' ? '#111113' : '#FAFAF7');
    }
    const label = state.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
    els.themeToggle.setAttribute('aria-label', label);
    els.themeToggle.setAttribute('title', label);
    if (state.isParticipantsOpen) {
      renderParticipants();
    }
    persistPrefs();
  };

  const renderCategoryRail = () => {
    els.categoryTrack.textContent = '';
    const counts = new Map();
    QUOTES.forEach((q) => counts.set(q.category, (counts.get(q.category) || 0) + 1));

    const items = [{ name: ALL_CATEGORY, count: QUOTES.length }].concat(
      CATEGORIES.map((name) => ({ name: name, count: counts.get(name) || 0 }))
    );

    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'category-tab' + (state.category === item.name ? ' is-active' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', state.category === item.name ? 'true' : 'false');
      btn.dataset.category = item.name;

      const labelSpan = document.createElement('span');
      labelSpan.textContent = item.name;
      const countSpan = document.createElement('span');
      countSpan.className = 'tab-count';
      countSpan.textContent = String(item.count);

      btn.appendChild(labelSpan);
      btn.appendChild(countSpan);
      btn.addEventListener('click', () => handleCategorySelect(item.name));
      els.categoryTrack.appendChild(btn);
    });
  };

  const updateQuoteDisplay = (animate) => {
    const quote = getCurrentQuote();
    if (!quote) {
      els.quoteCategory.textContent = 'Quiet Quotes';
      els.quoteText.textContent = 'No quotes available.';
      els.quoteAuthor.textContent = '';
      els.quoteSource.textContent = '';
      els.quoteCounter.textContent = '000 / 000';
      return;
    }

    const paint = () => {
      els.quoteCategory.textContent = quote.category;
      els.quoteText.textContent = quote.text;
      els.quoteText.classList.remove('is-medium', 'is-long');
      if (quote.text.length > 135) {
        els.quoteText.classList.add('is-long');
      } else if (quote.text.length > 80) {
        els.quoteText.classList.add('is-medium');
      }
      els.quoteAuthor.textContent = quote.author;
      els.quoteSource.textContent = quote.source || '';

      const promptText = PROMPTS[quote.id] || '';
      const shouldShowPrompt = state.showPrompt && Boolean(promptText);
      els.discussionPrompt.textContent = promptText;
      els.discussionPrompt.hidden = !shouldShowPrompt;
      els.promptBtn.setAttribute('aria-pressed', state.showPrompt ? 'true' : 'false');
      els.promptBtn.setAttribute(
        'aria-label',
        state.showPrompt ? 'Hide discussion prompt' : 'Show discussion prompt'
      );

      const pool = getFilteredQuotes();
      const idxInPool = pool.findIndex((q) => q.id === quote.id);
      const displayIdx = idxInPool >= 0 ? idxInPool + 1 : quote.id;
      const total = idxInPool >= 0 ? pool.length : QUOTES.length;
      els.quoteCounter.textContent = padNumber(displayIdx) + ' / ' + padNumber(total);

      const isSaved = state.savedIds.has(quote.id);
      els.saveBtn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
      els.saveLabel.textContent = isSaved ? 'Saved' : 'Save';
      els.saveBtn.setAttribute('aria-label', isSaved ? 'Remove quote from saved' : 'Save quote');

      els.savedCountBadge.textContent = String(state.savedIds.size);
      updateSyncUI();
      pushParlorStatus(quote, displayIdx, total);
    };

    const reducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!animate || reducedMotion) {
      paint();
      return;
    }

    window.clearTimeout(transitionTimer);
    els.stageInner.classList.add('is-transitioning');
    transitionTimer = window.setTimeout(() => {
      paint();
      els.stageInner.classList.remove('is-transitioning');
    }, 140);
  };

  const updateSyncUI = () => {
    if (!state.inRoom) {
      els.roomRoleBadge.hidden = true;
      els.participantsBtn.hidden = true;
      els.syncToggleBtn.hidden = true;
      els.returnToHostBtn.hidden = true;
      els.syncStatus.hidden = true;
      return;
    }

    els.participantsBtn.hidden = false;
    els.roomCount.textContent = String(Math.max(state.participants.length, 1));
    els.roomRoleBadge.hidden = false;
    els.roomRoleBadge.textContent = state.me.role === ROLE.OWNER ? 'Host' : 'Guest';

    if (state.me.role === ROLE.OWNER) {
      els.syncToggleBtn.hidden = false;
      els.syncToggleBtn.setAttribute('aria-pressed', state.ownerBroadcastEnabled ? 'true' : 'false');
      els.syncToggleLabel.textContent = state.ownerBroadcastEnabled ? 'Spotlight On' : 'Spotlight Paused';
      els.returnToHostBtn.hidden = true;
      els.syncStatus.hidden = false;
      const otherCount = getOtherParticipantIds().length;
      els.syncStatus.textContent = state.ownerBroadcastEnabled
        ? otherCount > 0
          ? 'Synced with ' + otherCount + (otherCount === 1 ? ' listener' : ' listeners')
          : 'Waiting for room listeners'
        : 'Browsing privately';
      return;
    }

    // Guest UI
    els.syncToggleBtn.hidden = false;
    els.syncToggleBtn.setAttribute('aria-pressed', state.followHost ? 'true' : 'false');
    els.syncToggleLabel.textContent = state.followHost ? 'Following Host' : 'Browse Freely';

    const hostExists = Boolean(getOwnerParticipant());
    const diverged =
      state.ownerSpotlight &&
      (state.ownerSpotlight.quoteId !== state.currentId || !state.followHost);

    els.returnToHostBtn.hidden = !(hostExists && diverged && !state.followHost);
    els.syncStatus.hidden = false;
    if (!hostExists) {
      els.syncStatus.textContent = 'Host left session';
    } else if (state.followHost) {
      els.syncStatus.textContent = 'Following host spotlight';
    } else {
      els.syncStatus.textContent = 'Browsing freely';
    }
  };

  const broadcastSpotlight = (targetIds) => {
    if (!state.inRoom || state.me.role !== ROLE.OWNER || !state.ownerBroadcastEnabled) return;
    const recipients = targetIds || getOtherParticipantIds();
    if (!recipients.length) return;
    free4Talk.sendTcpMessage(recipients, {
      type: MSG_TYPE.SPOTLIGHT_QUOTE,
      quoteId: state.currentId,
      category: state.category,
      showPrompt: state.showPrompt,
    });
  };

  const setActiveQuote = (quoteId, options) => {
    const opts = options || {};
    if (!QUOTE_BY_ID.has(quoteId)) return;

    const changed = state.currentId !== quoteId;
    state.currentId = quoteId;

    if (!opts.fromHistory && changed) {
      if (state.historyIndex < state.history.length - 1) {
        state.history = state.history.slice(0, state.historyIndex + 1);
      }
      state.history.push(quoteId);
      if (state.history.length > 200) {
        state.history.shift();
      }
      state.historyIndex = state.history.length - 1;
    }

    if (opts.userAction && state.inRoom && state.me.role === ROLE.GUEST && state.followHost) {
      state.followHost = false;
    }

    persistPrefs();
    updateQuoteDisplay(Boolean(opts.animate !== false && changed));

    if (state.isIndexOpen) {
      renderIndexList();
    }

    if (opts.broadcast !== false) {
      broadcastSpotlight();
    }
  };

  const handleCategorySelect = (category, options) => {
    const opts = options || {};
    state.category = category === ALL_CATEGORY || CATEGORIES.includes(category) ? category : ALL_CATEGORY;
    if (opts.userAction !== false && state.inRoom && state.me.role === ROLE.GUEST && state.followHost) {
      state.followHost = false;
    }
    renderCategoryRail();

    const pool = getFilteredQuotes(state.category);
    if (pool.length && !pool.some((q) => q.id === state.currentId) && opts.keepQuote !== true) {
      state.history = [pool[0].id];
      state.historyIndex = 0;
      setActiveQuote(pool[0].id, {
        animate: true,
        fromHistory: true,
        userAction: opts.userAction !== false,
        broadcast: opts.broadcast !== false,
      });
    } else {
      state.history = [state.currentId];
      state.historyIndex = 0;
      updateQuoteDisplay(false);
      if (opts.broadcast !== false) {
        broadcastSpotlight();
      }
    }
  };

  const goNext = () => {
    const pool = getFilteredQuotes();
    if (!pool.length) return;
    const idx = pool.findIndex((q) => q.id === state.currentId);
    const nextQuote = pool[(idx + 1) % pool.length];
    setActiveQuote(nextQuote.id, { userAction: true });
  };

  const goPrev = () => {
    const pool = getFilteredQuotes();
    if (!pool.length) return;
    if (state.historyIndex > 0) {
      const targetId = state.history[state.historyIndex - 1];
      if (pool.some((q) => q.id === targetId)) {
        state.historyIndex -= 1;
        setActiveQuote(targetId, { fromHistory: true, userAction: true });
        return;
      }
    }
    const idx = pool.findIndex((q) => q.id === state.currentId);
    const prevQuote = pool[(idx - 1 + pool.length) % pool.length];
    setActiveQuote(prevQuote.id, { userAction: true });
  };

  const goShuffle = () => {
    const pool = getFilteredQuotes();
    if (pool.length <= 1) return;
    const candidates = pool.filter((q) => q.id !== state.currentId);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    setActiveQuote(chosen.id, { userAction: true });
  };

  const toggleSave = () => {
    const quote = getCurrentQuote();
    if (!quote) return;
    if (state.savedIds.has(quote.id)) {
      state.savedIds.delete(quote.id);
    } else {
      state.savedIds.add(quote.id);
    }
    persistPrefs();
    updateQuoteDisplay(false);
    if (state.isIndexOpen) {
      renderIndexList();
    }
  };

  const pushParlorStatus = (quote, displayIdx, total) => {
    if (!parlorBridge || !parlorBridge.isConnected() || !quote) return;
    const countLabel = '(' + padNumber(displayIdx) + '/' + padNumber(total) + ')';
    const label =
      quote.category === 'Bhagavad Gita' && quote.source
        ? 'Bhagavad Gita ' +
          quote.source.replace('Chapter ', '').replace(', Verse ', '.') +
          ' ' +
          countLabel
        : quote.category + ': ' + quote.author + ' ' + countLabel;
    parlorBridge.sendStatus(label);
  };

  const shareQuoteToParlorChat = () => {
    if (!parlorBridge || !parlorBridge.isConnected()) return;
    const quote = getCurrentQuote();
    if (!quote) return;

    const attribution =
      quote.author + (quote.source ? ' (' + quote.source + ')' : '');
    const promptPart =
      state.showPrompt && PROMPTS[quote.id] ? ' | Ask: ' + PROMPTS[quote.id] : '';

    // Keep message comfortably within parlor-bridge's 240-char chat limit
    const baseText = '\u201C' + quote.text + '\u201D ' + attribution;
    let payload = baseText + promptPart;
    if (payload.length > 240) {
      const reserve = attribution.length + 7;
      const trimmedQuote = quote.text.slice(0, Math.max(40, 240 - reserve)).trim();
      payload = '\u201C' + trimmedQuote + '\u2026\u201D ' + attribution;
    }

    const res = parlorBridge.sendChat(payload);
    window.clearTimeout(shareTimer);
    if (res.ok) {
      els.shareChatLabel.textContent = 'Shared';
      els.shareChatBtn.classList.add('is-confirmed');
    } else if (res.reason === 'rate-limited') {
      els.shareChatLabel.textContent = 'Wait 3s';
    } else {
      return;
    }
    shareTimer = window.setTimeout(() => {
      els.shareChatLabel.textContent = 'Share';
      els.shareChatBtn.classList.remove('is-confirmed');
    }, 1800);
  };

  const togglePrompt = () => {
    state.showPrompt = !state.showPrompt;
    persistPrefs();
    updateQuoteDisplay(false);
    broadcastSpotlight();
  };

  const copyActiveQuote = () => {
    const quote = getCurrentQuote();
    if (!quote) return;
    const promptLine =
      state.showPrompt && PROMPTS[quote.id] ? '\nDiscussion: ' + PROMPTS[quote.id] : '';
    const formatted =
      '\u201C' +
      quote.text +
      '\u201D\n' +
      quote.author +
      (quote.source ? ' (' + quote.source + ')' : '') +
      promptLine;

    const showCopied = () => {
      window.clearTimeout(copyTimer);
      els.copyLabel.textContent = 'Copied';
      els.copyBtn.classList.add('is-confirmed');
      copyTimer = window.setTimeout(() => {
        els.copyLabel.textContent = 'Copy';
        els.copyBtn.classList.remove('is-confirmed');
      }, 1800);
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(formatted).then(showCopied).catch(() => fallbackCopy(formatted, showCopied));
    } else {
      fallbackCopy(formatted, showCopied);
    }
  };

  const fallbackCopy = (text, onDone) => {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand('copy');
      onDone();
    } catch (err) {
      els.copyLabel.textContent = 'Failed';
      window.setTimeout(() => {
        els.copyLabel.textContent = 'Copy';
      }, 1600);
    }
    document.body.removeChild(area);
  };

  const toggleSyncButton = () => {
    if (!state.inRoom) return;
    if (state.me.role === ROLE.OWNER) {
      state.ownerBroadcastEnabled = !state.ownerBroadcastEnabled;
      updateSyncUI();
      if (state.ownerBroadcastEnabled) {
        broadcastSpotlight();
      }
      return;
    }

    state.followHost = !state.followHost;
    if (state.followHost && state.ownerSpotlight && QUOTE_BY_ID.has(state.ownerSpotlight.quoteId)) {
      state.category = state.ownerSpotlight.category || ALL_CATEGORY;
      renderCategoryRail();
      setActiveQuote(state.ownerSpotlight.quoteId, {
        animate: true,
        userAction: false,
        broadcast: false,
      });
    } else if (state.followHost) {
      const owner = getOwnerParticipant();
      if (owner && owner.id !== state.me.id) {
        free4Talk.sendTcpMessage(owner.id, { type: MSG_TYPE.REQUEST_SYNC });
      }
    }
    updateSyncUI();
  };

  const returnToHost = () => {
    if (!state.inRoom || state.me.role !== ROLE.GUEST) return;
    state.followHost = true;
    if (state.ownerSpotlight && QUOTE_BY_ID.has(state.ownerSpotlight.quoteId)) {
      if (typeof state.ownerSpotlight.showPrompt === 'boolean') {
        state.showPrompt = state.ownerSpotlight.showPrompt;
      }
      state.category = state.ownerSpotlight.category || ALL_CATEGORY;
      renderCategoryRail();
      setActiveQuote(state.ownerSpotlight.quoteId, {
        animate: true,
        userAction: false,
        broadcast: false,
      });
    }
    updateSyncUI();
  };

  /* Participants popover */
  const renderParticipants = () => {
    els.participantList.textContent = '';
    const textColor = state.theme === 'dark' ? '#f5f5f7' : '#1d1d1f';

    if (!state.participants.length) {
      const li = document.createElement('li');
      li.className = 'popover-note';
      li.textContent = 'No participants reported yet.';
      els.participantList.appendChild(li);
      return;
    }

    state.participants.forEach((participant) => {
      if (!participant || !participant.id) return;
      const li = document.createElement('li');
      li.className = 'participant-item';

      const avatarWrap = document.createElement('div');
      avatarWrap.className = 'participant-avatar';
      const avatarFrame = free4Talk.createClientIframe('avatar', participant.id, {
        width: '30px',
        height: '30px',
      });
      avatarWrap.appendChild(avatarFrame);

      const nameWrap = document.createElement('div');
      nameWrap.className = 'participant-name-wrap';
      const nameFrame = free4Talk.createClientIframe('name', participant.id, {
        fontSize: '13px',
        fontWeight: '500',
        color: textColor,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        width: '100%',
        height: '22px',
      });
      nameWrap.appendChild(nameFrame);

      const tag = document.createElement('span');
      tag.className = 'participant-tag';
      const isMe = participant.id === state.me.id;
      tag.textContent =
        participant.role === ROLE.OWNER
          ? isMe
            ? 'Host (You)'
            : 'Host'
          : isMe
          ? 'You'
          : 'Guest';

      li.appendChild(avatarWrap);
      li.appendChild(nameWrap);
      li.appendChild(tag);
      els.participantList.appendChild(li);
    });
  };

  const setParticipantsOpen = (open) => {
    state.isParticipantsOpen = Boolean(open);
    els.participantsPopover.hidden = !state.isParticipantsOpen;
    els.participantsBtn.setAttribute('aria-expanded', state.isParticipantsOpen ? 'true' : 'false');
    if (state.isParticipantsOpen) {
      renderParticipants();
    }
  };

  /* Index / Search / Saved sheet */
  const renderIndexList = () => {
    const query = state.searchQuery.trim().toLowerCase();
    const base =
      state.indexTab === 'saved'
        ? QUOTES.filter((q) => state.savedIds.has(q.id))
        : QUOTES;

    const filtered = query
      ? base.filter((q) => {
          return (
            q.text.toLowerCase().includes(query) ||
            q.author.toLowerCase().includes(query) ||
            (q.source && q.source.toLowerCase().includes(query)) ||
            q.category.toLowerCase().includes(query)
          );
        })
      : base;

    els.indexSubtitle.textContent =
      state.indexTab === 'saved'
        ? filtered.length + (filtered.length === 1 ? ' saved quote' : ' saved quotes')
        : filtered.length + ' of ' + QUOTES.length + ' quotes';

    els.indexList.textContent = '';

    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      const title = document.createElement('strong');
      const body = document.createElement('span');
      if (state.indexTab === 'saved' && !query) {
        title.textContent = 'No saved quotes yet';
        body.textContent = 'Use Save on any quote to keep it here for quick reference.';
      } else {
        title.textContent = 'No matching quotes';
        body.textContent = 'Try searching another word, author, or field.';
      }
      empty.appendChild(title);
      empty.appendChild(body);
      els.indexList.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((quote) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'index-item' + (quote.id === state.currentId ? ' is-current' : '');
      btn.setAttribute('role', 'listitem');

      const num = document.createElement('span');
      num.className = 'index-num';
      num.textContent = padNumber(quote.id);

      const body = document.createElement('span');
      body.className = 'index-body';

      const text = document.createElement('span');
      text.className = 'index-quote';
      text.textContent = quote.text;

      const meta = document.createElement('span');
      meta.className = 'index-meta';
      meta.textContent =
        quote.author + '  /  ' + quote.category + (quote.source ? '  /  ' + quote.source : '');

      body.appendChild(text);
      body.appendChild(meta);
      btn.appendChild(num);
      btn.appendChild(body);

      btn.addEventListener('click', () => {
        if (state.category !== ALL_CATEGORY && state.category !== quote.category) {
          state.category = ALL_CATEGORY;
          renderCategoryRail();
        }
        setActiveQuote(quote.id, { userAction: true });
        setIndexOpen(false);
      });

      fragment.appendChild(btn);
    });

    els.indexList.appendChild(fragment);
  };

  const setIndexOpen = (open) => {
    state.isIndexOpen = Boolean(open);
    els.sheetBackdrop.hidden = !state.isIndexOpen;
    els.indexSheet.hidden = !state.isIndexOpen;

    if (state.isIndexOpen) {
      lastFocusedBeforeSheet = document.activeElement;
      setParticipantsOpen(false);
      renderIndexList();
      els.searchInput.focus();
    } else if (lastFocusedBeforeSheet && typeof lastFocusedBeforeSheet.focus === 'function') {
      lastFocusedBeforeSheet.focus();
    }
  };

  const setIndexTab = (tab) => {
    state.indexTab = tab === 'saved' ? 'saved' : 'all';
    els.tabAll.classList.toggle('is-active', state.indexTab === 'all');
    els.tabSaved.classList.toggle('is-active', state.indexTab === 'saved');
    els.tabAll.setAttribute('aria-selected', state.indexTab === 'all' ? 'true' : 'false');
    els.tabSaved.setAttribute('aria-selected', state.indexTab === 'saved' ? 'true' : 'false');
    renderIndexList();
  };

  /* Event bindings */
  els.themeToggle.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  els.prevBtn.addEventListener('click', goPrev);
  els.nextBtn.addEventListener('click', goNext);
  els.shuffleBtn.addEventListener('click', goShuffle);
  els.saveBtn.addEventListener('click', toggleSave);
  els.copyBtn.addEventListener('click', copyActiveQuote);
  els.promptBtn.addEventListener('click', togglePrompt);
  els.shareChatBtn.addEventListener('click', shareQuoteToParlorChat);
  els.syncToggleBtn.addEventListener('click', toggleSyncButton);
  els.returnToHostBtn.addEventListener('click', returnToHost);

  els.openIndexBtn.addEventListener('click', () => setIndexOpen(true));
  els.closeIndexBtn.addEventListener('click', () => setIndexOpen(false));
  els.sheetBackdrop.addEventListener('click', () => setIndexOpen(false));

  els.tabAll.addEventListener('click', () => setIndexTab('all'));
  els.tabSaved.addEventListener('click', () => setIndexTab('saved'));

  els.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderIndexList();
  });

  els.participantsBtn.addEventListener('click', () => {
    setParticipantsOpen(!state.isParticipantsOpen);
  });

  els.closeParticipantsBtn.addEventListener('click', () => {
    setParticipantsOpen(false);
  });

  document.addEventListener('click', (e) => {
    if (
      state.isParticipantsOpen &&
      !els.participantsPopover.contains(e.target) &&
      !els.participantsBtn.contains(e.target)
    ) {
      setParticipantsOpen(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    const targetTag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
    const isTyping = targetTag === 'input' || targetTag === 'textarea';

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      setIndexOpen(!state.isIndexOpen);
      return;
    }

    if (e.key === 'Escape') {
      if (state.isIndexOpen) {
        setIndexOpen(false);
      } else if (state.isParticipantsOpen) {
        setParticipantsOpen(false);
      }
      return;
    }

    if (isTyping || state.isIndexOpen) return;

    if (e.key === '/') {
      e.preventDefault();
      setIndexOpen(true);
    } else if (e.key === 'ArrowRight' || (e.key === ' ' && targetTag !== 'button')) {
      e.preventDefault();
      goNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    } else if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      goShuffle();
    } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      toggleSave();
    } else if (e.key.toLowerCase() === 'c' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      copyActiveQuote();
    } else if (e.key.toLowerCase() === 'p' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      togglePrompt();
    }
  });

  /* Free4Talk Protocol Listeners */
  window.addEventListener('free4talk:me', (event) => {
    const me = event.detail && event.detail.data;
    if (!me || typeof me !== 'object') return;
    state.inRoom = true;
    state.me = {
      id: typeof me.id === 'string' ? me.id : '',
      role: me.role === ROLE.OWNER ? ROLE.OWNER : ROLE.GUEST,
    };
    updateSyncUI();
  });

  window.addEventListener('free4talk:participant-list', (event) => {
    const list = event.detail && event.detail.data;
    if (!Array.isArray(list)) return;

    const previousIds = new Set(state.participants.map((p) => p && p.id));
    state.participants = list.filter((p) => p && typeof p.id === 'string');
    state.inRoom = true;

    if (state.isParticipantsOpen) {
      renderParticipants();
    }

    // If OWNER sees newly joined guests, send them the active spotlight quote
    if (state.me.role === ROLE.OWNER && state.ownerBroadcastEnabled) {
      const newcomers = state.participants
        .map((p) => p.id)
        .filter((id) => id && id !== state.me.id && !previousIds.has(id));
      if (newcomers.length) {
        broadcastSpotlight(newcomers);
      }
    }

    // If GUEST sees an OWNER and has no spotlight yet, request initial sync
    if (state.me.role === ROLE.GUEST && state.followHost && !state.ownerSpotlight) {
      const owner = getOwnerParticipant();
      if (owner && owner.id !== state.me.id) {
        free4Talk.sendTcpMessage(owner.id, { type: MSG_TYPE.REQUEST_SYNC });
      }
    }

    updateSyncUI();
  });

  window.addEventListener('free4talk:display-mode', (event) => {
    const mode = event.detail && event.detail.data;
    state.displayMode = mode === DISPLAY_MODE.MINIMIZED ? DISPLAY_MODE.MINIMIZED : DISPLAY_MODE.NORMAL;
    els.body.setAttribute('data-display-mode', state.displayMode);
    if (state.displayMode === DISPLAY_MODE.MINIMIZED) {
      setParticipantsOpen(false);
      setIndexOpen(false);
    }
  });

  window.addEventListener('free4talk:message', (event) => {
    const detail = event.detail || {};
    const senderId = detail.from;
    const payload = detail.data;
    if (!senderId || !payload || typeof payload !== 'object') return;

    // Identify sender role strictly from Free4Talk's PARTICIPANT_LIST using `from`
    const sender = state.participants.find((p) => p.id === senderId);

    if (payload.type === MSG_TYPE.REQUEST_SYNC) {
      if (state.me.role === ROLE.OWNER && state.ownerBroadcastEnabled && senderId !== state.me.id) {
        broadcastSpotlight([senderId]);
      }
      return;
    }

    if (payload.type === MSG_TYPE.SPOTLIGHT_QUOTE) {
      if (state.me.role === ROLE.OWNER) return;
      if (!sender || sender.role !== ROLE.OWNER) return;
      if (!QUOTE_BY_ID.has(payload.quoteId)) return;

      const targetCategory =
        payload.category === ALL_CATEGORY || CATEGORIES.includes(payload.category)
          ? payload.category
          : ALL_CATEGORY;

      state.ownerSpotlight = {
        quoteId: payload.quoteId,
        category: targetCategory,
        showPrompt: typeof payload.showPrompt === 'boolean' ? payload.showPrompt : state.showPrompt,
      };

      if (state.followHost) {
        if (typeof payload.showPrompt === 'boolean') {
          state.showPrompt = payload.showPrompt;
        }
        state.category = targetCategory;
        renderCategoryRail();
        setActiveQuote(payload.quoteId, {
          animate: true,
          userAction: false,
          broadcast: false,
        });
      }
      updateSyncUI();
    }
  });

  window.addEventListener('free4talk:ready', () => {
    state.inRoom = true;
    if (state.me.role === ROLE.OWNER) {
      broadcastSpotlight();
    } else if (state.me.role === ROLE.GUEST) {
      const owner = getOwnerParticipant();
      if (owner && owner.id !== state.me.id) {
        free4Talk.sendTcpMessage(owner.id, { type: MSG_TYPE.REQUEST_SYNC });
      }
    }
    updateSyncUI();
  });

  /* Parlor (gamegroup) Bridge Listeners */
  window.addEventListener('parlor:init', () => {
    if (els.shareChatBtn) {
      els.shareChatBtn.hidden = false;
    }
    const quote = getCurrentQuote();
    if (quote) {
      const pool = getFilteredQuotes();
      const idxInPool = pool.findIndex((q) => q.id === quote.id);
      pushParlorStatus(quote, idxInPool >= 0 ? idxInPool + 1 : quote.id, pool.length || QUOTES.length);
    }
  });

  window.addEventListener('parlor:theme', (event) => {
    const theme = event.detail && event.detail.theme;
    if (theme === 'light' || theme === 'dark') {
      applyTheme(theme);
    }
  });

  /* Initial boot */
  applyTheme(state.theme);
  renderCategoryRail();
  updateQuoteDisplay(false);
  free4Talk.sendReady();
  if (parlorBridge) {
    parlorBridge.sendReady();
  }
})();
