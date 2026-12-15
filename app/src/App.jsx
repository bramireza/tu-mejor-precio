import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Barcode,
  Bookmark,
  CreditCard,
  Download,
  ExternalLink,
  History,
  Loader2,
  Mic,
  MicOff,
  Moon,
  RefreshCw,
  Scale,
  Search,
  Settings,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import ScannerSheet from './components/ScannerSheet.jsx';
import ComparisonFeedback from './components/ComparisonFeedback.jsx';
import OfferCard from './components/OfferCard.jsx';
import ProductDetailSheet from './components/ProductDetailSheet.jsx';
import CompareTableSheet from './components/CompareTableSheet.jsx';
import { buildComparisonSummary, computeDealSignal } from '../../functions/api/_parsers.js';
import {
  isSoundEnabled,
  playClose,
  playMicStart,
  playMicStop,
  playSuccess,
  setSoundEnabled
} from './utils/feedbackSound.js';

const THEME_KEY = 'tu_mejor_precio_theme';
const HISTORY_KEY = 'tu_mejor_precio_history';
const SAVED_KEY = 'tu_mejor_precio_saved';
const CARDS_KEY = 'tu_mejor_precio_cards';
const MAX_HISTORY = 8;

const CARD_OPTIONS = [
  { key: 'ripley', label: 'Ripley' },
  { key: 'cmr', label: 'CMR' },
  { key: 'oh', label: 'Tarjeta oh!' },
  { key: 'cencosud', label: 'Cencosud' }
];

const SCOPE_OPTIONS = [
  { key: 'all', label: 'Todas' },
  { key: 'super', label: 'Supermercados' },
  { key: 'retail', label: 'Tiendas y Hogar' }
];

const QUICK_SUGGESTIONS = [
  'Coca Cola 2.25L',
  'Arroz Costeño 5kg',
  'Lego',
  'iPhone 15'
];

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function getRouteFromLocation() {
  try {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    if (path === '/guardados') return 'saved';
    if (path === '/escanear') return 'scan';
    if (path === '/preferencias') return 'prefs';
    return 'search';
  } catch {
    return 'search';
  }
}

function getInitialQueryFromUrl() {
  try {
    return (new URLSearchParams(window.location.search).get('q') || '').trim();
  } catch {
    return '';
  }
}

function pushPath(path, replace = false) {
  try {
    const current = window.location.pathname + window.location.search;
    if (current === path) return;
    if (replace) window.history.replaceState({}, '', path);
    else window.history.pushState({}, '', path);
  } catch {
    // Ignore history errors
  }
}

function syncQueryToUrl(term) {
  const path = term ? `/?q=${encodeURIComponent(term)}` : '/';
  pushPath(path, true);
}

function mergeGroupResults(vtexData, retailData) {
  const byStore = new Map();
  for (const offer of [...(vtexData?.offers || []), ...(retailData?.offers || [])]) {
    if (!byStore.has(offer.storeId)) byStore.set(offer.storeId, offer);
  }
  const offers = Array.from(byStore.values());
  const summary = buildComparisonSummary(offers);

  const statusMap = new Map();
  for (const st of [...(vtexData?.storeStatuses || []), ...(retailData?.storeStatuses || [])]) {
    statusMap.set(st.storeId, {
      ...st,
      matched: offers.some((o) => o.storeId === st.storeId)
    });
  }

  return {
    query: vtexData?.query || retailData?.query || '',
    resolvedQuery: vtexData?.resolvedQuery || retailData?.resolvedQuery || '',
    isBarcode: Boolean(vtexData?.isBarcode),
    barcode: vtexData?.barcode || null,
    offers,
    summary,
    priceHistory: retailData?.priceHistory || vtexData?.priceHistory || null,
    storeStatuses: Array.from(statusMap.values()),
    webActions: vtexData?.webActions || retailData?.webActions || []
  };
}

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem(THEME_KEY) === 'dark');
  const [soundOn, setSoundOn] = useState(isSoundEnabled);
  const initialRoute = getRouteFromLocation();
  const [activeTab, setActiveTab] = useState(
    initialRoute === 'saved' ? 'saved' : initialRoute === 'prefs' ? 'prefs' : 'search'
  );
  const [pageDir, setPageDir] = useState(''); // '' | 'right' | 'left'
  const [scope, setScope] = useState('all'); // 'all' | 'super' | 'retail'
  const [query, setQuery] = useState(getInitialQueryFromUrl);
  const [listeningVoice, setListeningVoice] = useState(false);
  const [refreshingSaved, setRefreshingSaved] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(initialRoute === 'scan');
  const [loadingFast, setLoadingFast] = useState(false);
  const [loadingRetail, setLoadingRetail] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [useCardPromos, setUseCardPromos] = useState(true);
  const [myCards, setMyCards] = useState(() => loadJson(CARDS_KEY, ['ripley', 'cmr', 'oh', 'cencosud']));
  const [onlyNew, setOnlyNew] = useState(false);
  const [onlyOfficial, setOnlyOfficial] = useState(false);
  const [inStorePrice, setInStorePrice] = useState('');
  const [history, setHistory] = useState(() => loadJson(HISTORY_KEY, []));
  const [savedItems, setSavedItems] = useState(() => loadJson(SAVED_KEY, []));
  const [focusedSaved, setFocusedSaved] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [compareBasket, setCompareBasket] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [copiedToast, setCopiedToast] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showIosInstall, setShowIosInstall] = useState(false);
  const [isStandalone, setIsStandalone] = useState(() =>
    window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
  );
  const requestSeqRef = useRef(0);
  const didBootSearchRef = useRef(false);
  const touchStartRef = useRef(null);

  const isIos = useMemo(() => /iphone|ipad|ipod/i.test(navigator.userAgent), []);
  const speechSupported = useMemo(
    () => typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition),
    []
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#1c1c1e' : '#ffffff');
  }, [dark]);

  useEffect(() => {
    localStorage.setItem(CARDS_KEY, JSON.stringify(myCards));
  }, [myCards]);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice?.outcome === 'accepted') setInstallPrompt(null);
      return;
    }
    if (isIos) setShowIosInstall((v) => !v);
  };

  const toggleCard = (cardKey) => {
    setMyCards((prev) =>
      prev.includes(cardKey) ? prev.filter((k) => k !== cardKey) : [...prev, cardKey]
    );
  };

  const saveHistory = useCallback((term) => {
    setHistory((prev) => {
      const next = [term, ...prev.filter((item) => item.toLowerCase() !== term.toLowerCase())].slice(0, MAX_HISTORY);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const runCompare = useCallback(async (rawTerm, scopeOverride, savedFocus = null) => {
    const term = String(rawTerm || '').trim();
    if (term.length < 2) return;

    const activeScope = scopeOverride || scope;
    const seq = ++requestSeqRef.current;
    setActiveTab('search');
    setFocusedSaved(savedFocus);
    setQuery(term);
    syncQueryToUrl(term);
    setInStorePrice('');
    setLoadingFast(true);
    setLoadingRetail(true);
    setError('');
    setResult(null);
    saveHistory(term);

    const isBarcode = /^\d{8,14}$/.test(term);

    const fetchGroup = async (searchTerm, group) => {
      const res = await fetch(
        `/api/compare?q=${encodeURIComponent(searchTerm)}&group=${group}&scope=${encodeURIComponent(activeScope)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Error al consultar tiendas');
      return data;
    };

    try {
      if (isBarcode) {
        const vtexData = await fetchGroup(term, 'vtex');
        if (seq !== requestSeqRef.current) return;
        setResult(vtexData);
        setLoadingFast(false);

        const retailData = await fetchGroup(vtexData.resolvedQuery || term, 'retail').catch(() => null);
        if (seq !== requestSeqRef.current) return;
        if (retailData) setResult(mergeGroupResults(vtexData, retailData));
        setLoadingRetail(false);
        return;
      }

      let vtexData = null;
      let retailData = null;

      const vtexPromise = fetchGroup(term, 'vtex')
        .then((data) => {
          if (seq !== requestSeqRef.current) return;
          vtexData = data;
          setResult(retailData ? mergeGroupResults(vtexData, retailData) : vtexData);
          setLoadingFast(false);
        })
        .catch((err) => {
          if (seq !== requestSeqRef.current) return;
          setLoadingFast(false);
          if (!retailData) setError(err.message || 'No pudimos conectar con el comparador.');
        });

      const retailPromise = fetchGroup(term, 'retail')
        .then((data) => {
          if (seq !== requestSeqRef.current) return;
          retailData = data;
          setResult(vtexData ? mergeGroupResults(vtexData, retailData) : retailData);
          setLoadingFast(false);
          setLoadingRetail(false);
        })
        .catch(() => {
          if (seq !== requestSeqRef.current) return;
          setLoadingRetail(false);
        });

      await Promise.allSettled([vtexPromise, retailPromise]);
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      setError(err.message || 'No pudimos conectar con el comparador.');
      setLoadingFast(false);
      setLoadingRetail(false);
    }
  }, [saveHistory, scope]);

  const startVoiceSearch = () => {
    const SpeechApi = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechApi || listeningVoice) return;
    const recognition = new SpeechApi();
    recognition.lang = 'es-PE';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setListeningVoice(true);
    playMicStart();
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      setListeningVoice(false);
      playSuccess();
      if (transcript && transcript.length >= 2) {
        runCompare(transcript);
      }
    };
    recognition.onerror = () => {
      setListeningVoice(false);
      playMicStop();
    };
    recognition.onend = () => {
      setListeningVoice((wasListening) => {
        if (wasListening) playMicStop();
        return false;
      });
    };
    try {
      recognition.start();
    } catch {
      setListeningVoice(false);
      playMicStop();
    }
  };

  const handleScopeChange = (nextScope) => {
    setScope(nextScope);
    if (result && query.trim().length >= 2) {
      runCompare(query, nextScope);
    }
  };

  const refreshSavedPrices = async () => {
    if (savedItems.length === 0 || refreshingSaved) return;
    setRefreshingSaved(true);
    try {
      const updated = await Promise.all(
        savedItems.map(async (item) => {
          try {
            if (item.url) {
              const res = await fetch(`/api/check-url?url=${encodeURIComponent(item.url)}`);
              if (!res.ok) return item;
              const data = await res.json();
              const nextPrice =
                useCardPromos && data.cardPrice ? data.cardPrice : data.price;
              if (!Number.isFinite(nextPrice)) return item;
              const prevPrice = Number.isFinite(item.lastPrice) ? item.lastPrice : nextPrice;
              const priceDelta = Number((nextPrice - prevPrice).toFixed(2));
              return {
                ...item,
                lastPrice: nextPrice,
                priceDelta,
                available: data.available !== false
              };
            }
            const res = await fetch(`/api/compare?q=${encodeURIComponent(item.query)}&group=all`);
            const data = await res.json();
            const best = data?.summary?.bestCardPrice ?? data?.summary?.bestPrice ?? item.lastPrice;
            const prevPrice = Number.isFinite(item.lastPrice) ? item.lastPrice : best;
            const priceDelta = Number.isFinite(best) ? Number((best - prevPrice).toFixed(2)) : 0;
            return {
              ...item,
              lastPrice: best,
              lastStore: item.lastStore || data?.summary?.bestCardStoreName || data?.summary?.bestStoreName,
              priceDelta
            };
          } catch {
            return item;
          }
        })
      );
      setSavedItems(updated);
      localStorage.setItem(SAVED_KEY, JSON.stringify(updated));
      playSuccess();
    } finally {
      setRefreshingSaved(false);
    }
  };

  const savedTotal = useMemo(
    () => savedItems.reduce((sum, item) => sum + (Number.isFinite(item.lastPrice) ? item.lastPrice : 0), 0),
    [savedItems]
  );

  // Restore active search from ?q=... on page reload when on '/'
  useEffect(() => {
    if (didBootSearchRef.current) return;
    didBootSearchRef.current = true;
    const route = getRouteFromLocation();
    const initial = getInitialQueryFromUrl();
    if (route === 'search' && initial.length >= 2) {
      runCompare(initial);
    }
  }, [runCompare]);

  // Keep routes in sync with browser Back / Forward buttons
  useEffect(() => {
    const onPopState = () => {
      const route = getRouteFromLocation();
      if (route === 'saved' || route === 'prefs') {
        setScannerOpen(false);
        setActiveTab(route);
        return;
      }
      if (route === 'scan') {
        setActiveTab('search');
        setScannerOpen(true);
        return;
      }
      setScannerOpen(false);
      setActiveTab('search');
      const q = getInitialQueryFromUrl();
      if (q.length >= 2) {
        setQuery(q);
        runCompare(q);
      } else {
        setResult(null);
        setError('');
        setQuery('');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [runCompare]);

  const transitionToPage = (targetPage) => {
    const order = ['search', 'scan', 'saved', 'prefs'];
    const currentPage = scannerOpen ? 'scan' : activeTab;
    const fromIdx = order.indexOf(currentPage);
    const toIdx = order.indexOf(targetPage);
    if (fromIdx !== toIdx) {
      setPageDir(toIdx > fromIdx ? 'right' : 'left');
    }
  };

  const openSearchPage = () => {
    transitionToPage('search');
    setScannerOpen(false);
    setActiveTab('search');
    const q = query.trim();
    pushPath(result && q.length >= 2 ? `/?q=${encodeURIComponent(q)}` : '/');
  };

  const openScannerPage = () => {
    transitionToPage('scan');
    setScannerOpen(true);
    pushPath('/escanear');
  };

  const closeScannerPage = () => {
    transitionToPage('search');
    setScannerOpen(false);
    if (getRouteFromLocation() === 'scan') {
      const q = query.trim();
      pushPath(result && q.length >= 2 ? `/?q=${encodeURIComponent(q)}` : '/', true);
    }
  };

  const openSavedPage = () => {
    transitionToPage('saved');
    setScannerOpen(false);
    setActiveTab('saved');
    pushPath('/guardados');
  };

  const openPrefsPage = () => {
    transitionToPage('prefs');
    setScannerOpen(false);
    setActiveTab('prefs');
    pushPath('/preferencias');
  };

  const handleTouchStart = (e) => {
    const tag = e.target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    const touch = e.touches?.[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches?.[0];
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 65 || Math.abs(dx) < Math.abs(dy) * 1.4) return;

    const currentPage = scannerOpen ? 'scan' : activeTab;
    const order = ['search', 'scan', 'saved', 'prefs'];
    const idx = order.indexOf(currentPage);
    const nextIdx = dx < 0 ? idx + 1 : idx - 1;
    if (nextIdx < 0 || nextIdx >= order.length) return;

    const target = order[nextIdx];
    if (target === 'search') openSearchPage();
    else if (target === 'scan') openScannerPage();
    else if (target === 'saved') openSavedPage();
    else if (target === 'prefs') openPrefsPage();
  };

  const goHome = () => {
    requestSeqRef.current += 1;
    setActiveTab('search');
    setFocusedSaved(null);
    setResult(null);
    setError('');
    setLoadingFast(false);
    setLoadingRetail(false);
    setQuery('');
    setInStorePrice('');
    syncQueryToUrl('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    runCompare(query);
  };

  const handleDetected = useCallback((code) => {
    setScannerOpen(false);
    runCompare(code);
  }, [runCompare]);

  const isOfferCardEligible = useCallback(
    (offer) => {
      if (!useCardPromos || !offer.cardPrice) return false;
      if (!offer.cardKey || offer.cardKey === 'other') return true;
      return myCards.includes(offer.cardKey);
    },
    [useCardPromos, myCards]
  );

  const filteredOffers = useMemo(() => {
    if (!result?.offers) return [];
    return result.offers
      .filter((o) => (!onlyNew || !o.isRefurbished) && (!onlyOfficial || !o.isMarketplace))
      .map((o) => {
        const eligible = isOfferCardEligible(o);
        return {
          ...o,
          cardApplied: eligible,
          effectivePrice: eligible ? o.cardPrice : o.price
        };
      })
      .sort((a, b) => {
        if (a.available !== b.available) return a.available ? -1 : 1;
        return a.effectivePrice - b.effectivePrice;
      });
  }, [result, onlyNew, onlyOfficial, isOfferCardEligible]);

  const activeSummary = useMemo(() => {
    const normalized = filteredOffers.map((o) => ({
      ...o,
      cardPrice: o.cardApplied ? o.cardPrice : null
    }));
    return buildComparisonSummary(normalized);
  }, [filteredOffers]);

  const bestDisplayPrice = useMemo(() => {
    if (filteredOffers.length === 0) return 0;
    const available = filteredOffers.filter((o) => o.available);
    const pool = available.length > 0 ? available : filteredOffers;
    return Math.min(...pool.map((o) => o.effectivePrice));
  }, [filteredOffers]);

  const hasRefurbished = useMemo(
    () => Boolean(result?.offers?.some((o) => o.isRefurbished)),
    [result]
  );

  const hasMarketplace = useMemo(
    () => Boolean(result?.offers?.some((o) => o.isMarketplace)),
    [result]
  );

  const currentSaveKey = result?.barcode || result?.resolvedQuery || '';
  const isSaved = useMemo(
    () => Boolean(currentSaveKey && savedItems.some((s) => s.query === currentSaveKey)),
    [savedItems, currentSaveKey]
  );

  const toggleSaveCurrent = () => {
    if (!result || !currentSaveKey) return;
    setSavedItems((prev) => {
      const exists = prev.some((s) => s.query === currentSaveKey);
      if (exists) playClose();
      else playSuccess();
      const next = exists
        ? prev.filter((s) => s.query !== currentSaveKey)
        : [
            {
              query: currentSaveKey,
              label: result.resolvedQuery || result.query,
              lastPrice: bestDisplayPrice || null,
              lastStore: filteredOffers[0]?.storeName || null
            },
            ...prev
          ].slice(0, 15);
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      return next;
    });
  };

  const toggleSaveOffer = (offer, cardApplied) => {
    const saveId = offer.url || `${offer.storeId}:${offer.title}`;
    const price = cardApplied && offer.cardPrice ? offer.cardPrice : offer.price;
    setSavedItems((prev) => {
      const exists = prev.some((s) => (s.id || s.query) === saveId);
      if (exists) playClose();
      else playSuccess();
      const next = exists
        ? prev.filter((s) => (s.id || s.query) !== saveId)
        : [
            {
              id: saveId,
              query: offer.ean || offer.title,
              label: offer.title,
              lastPrice: price,
              lastStore: offer.storeName,
              image: offer.image || null,
              url: offer.url
            },
            ...prev
          ].slice(0, 20);
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      return next;
    });
  };

  const shareSingleOffer = async (offer, cardApplied) => {
    const price = cardApplied && offer.cardPrice ? offer.cardPrice : offer.price;
    const cardSuffix = cardApplied && offer.cardLabel ? ` (${offer.cardLabel})` : '';
    const text = `${offer.title} — ${offer.storeName}: S/ ${price.toFixed(2)}${cardSuffix}\n${offer.url}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: `${offer.storeName} — S/ ${price.toFixed(2)}`, text });
        playSuccess();
        return false;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard?.writeText(text);
    playSuccess();
    return true;
  };

  const toggleCompareItem = (product) => {
    const compareId = product.url || `${product.storeName || ''}:${product.title}`;
    setCompareBasket((prev) => {
      const exists = prev.some((p) => p.compareId === compareId);
      if (exists) {
        playClose();
        return prev.filter((p) => p.compareId !== compareId);
      }
      playSuccess();
      return [...prev, { ...product, compareId }].slice(-4);
    });
  };

  const handleShare = async () => {
    if (!result) return;
    const top3 = filteredOffers.slice(0, 3);
    const lines = top3.map(
      (o) => `• ${o.storeName}: S/ ${o.effectivePrice.toFixed(2)}${o.cardApplied && o.cardLabel ? ` (${o.cardLabel})` : ''} ${o.url}`
    );
    const text =
      top3.length > 0
        ? `Tu Mejor Precio — ${result.resolvedQuery}:\n${lines.join('\n')}`
        : `Comparar "${result.resolvedQuery}" en Tu Mejor Precio`;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'Tu Mejor Precio', text });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await navigator.clipboard?.writeText(text);
    playSuccess();
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2000);
  };

  const showingResults = activeTab === 'search' && (loadingFast || Boolean(result) || Boolean(error));

  return (
    <div
      className="h-[100dvh] flex flex-col overflow-hidden"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {!scannerOpen && (
        <header className="shrink-0 z-20 ios-bar border-b px-4 py-2.5">
          <div className="max-w-xl mx-auto space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={goHome} className="text-left min-w-0">
                <h1 className="text-base font-bold tracking-tight truncate">Tu Mejor Precio</h1>
              </button>

              {!isStandalone && (installPrompt || isIos) && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="ios-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1 shrink-0"
                  style={{ backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Instalar</span>
                </button>
              )}
            </div>

            {showIosInstall && (
              <div className="ios-card p-2.5 text-xs flex items-center justify-between gap-2">
                <p style={{ color: 'var(--ios-secondary)' }}>
                  En Safari: toca <strong>Compartir</strong> y luego <strong>Agregar a inicio</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setShowIosInstall(false)}
                  className="p-1 shrink-0"
                  aria-label="Cerrar aviso"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {activeTab === 'search' && (
              <div className="space-y-2">
                <form onSubmit={handleSubmit} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                      style={{ color: 'var(--ios-tertiary)' }}
                    />
                    <input
                      type="text"
                      enterKeyHint="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={listeningVoice ? 'Escuchando...' : 'Busca producto, marca o código...'}
                      className="ios-input w-full pl-9 pr-9 py-2 text-sm"
                    />
                    {query ? (
                      <button
                        type="button"
                        onClick={() => setQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1"
                        aria-label="Limpiar búsqueda"
                      >
                        <X className="w-3.5 h-3.5" style={{ color: 'var(--ios-tertiary)' }} />
                      </button>
                    ) : speechSupported ? (
                      <button
                        type="button"
                        onClick={startVoiceSearch}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg"
                        style={{ color: listeningVoice ? 'var(--ios-red)' : 'var(--ios-tint)' }}
                        aria-label="Buscar por voz"
                        title="Buscar por voz"
                      >
                        {listeningVoice ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="submit"
                    disabled={query.trim().length < 2}
                    className="ios-btn-primary px-3.5 py-2 text-sm shrink-0 disabled:opacity-40"
                  >
                    Buscar
                  </button>
                </form>

                <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl" style={{ backgroundColor: 'var(--ios-fill)' }}>
                  {SCOPE_OPTIONS.map((opt) => {
                    const active = scope === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleScopeChange(opt.key)}
                        className="py-1 px-2 rounded-lg text-[11px] font-semibold transition-colors"
                        style={
                          active
                            ? { backgroundColor: 'var(--ios-surface)', color: 'var(--ios-label)' }
                            : { color: 'var(--ios-secondary)' }
                        }
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {!loadingFast && result && !(loadingRetail && filteredOffers.length === 0) && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={goHome}
                      className="ios-btn-secondary px-2 py-1 text-[11px] inline-flex items-center gap-1 shrink-0"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      <span>Inicio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setUseCardPromos((v) => !v)}
                      className="ios-btn-secondary px-2.5 py-1 text-[11px] inline-flex items-center gap-1 shrink-0"
                      style={useCardPromos ? { backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' } : undefined}
                    >
                      <CreditCard className="w-3 h-3" />
                      <span>{useCardPromos ? 'Con tarjetas' : 'Sin tarjetas'}</span>
                    </button>
                    {hasRefurbished && (
                      <button
                        type="button"
                        onClick={() => setOnlyNew((v) => !v)}
                        className="ios-btn-secondary px-2.5 py-1 text-[11px] shrink-0"
                        style={onlyNew ? { backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' } : undefined}
                      >
                        Solo nuevos
                      </button>
                    )}
                    {hasMarketplace && (
                      <button
                        type="button"
                        onClick={() => setOnlyOfficial((v) => !v)}
                        className="ios-btn-secondary px-2.5 py-1 text-[11px] shrink-0"
                        style={onlyOfficial ? { backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' } : undefined}
                      >
                        Oficial
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'saved' && (
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <p className="text-xs font-semibold truncate">
                  Guardados ({savedItems.length})
                  {savedTotal > 0 && (
                    <span className="font-mono ml-2" style={{ color: 'var(--ios-green)' }}>
                      Total S/ {savedTotal.toFixed(2)}
                    </span>
                  )}
                </p>
                {savedItems.length > 0 && (
                  <button
                    type="button"
                    disabled={refreshingSaved}
                    onClick={refreshSavedPrices}
                    className="ios-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${refreshingSaved ? 'animate-spin' : ''}`} />
                    <span>{refreshingSaved ? 'Revisando...' : 'Actualizar'}</span>
                  </button>
                )}
              </div>
            )}

            {activeTab === 'prefs' && (
              <p className="text-xs font-semibold" style={{ color: 'var(--ios-secondary)' }}>
                Preferencias de la app
              </p>
            )}
          </div>
        </header>
      )}

      {scannerOpen ? (
        <ScannerSheet
          open={scannerOpen}
          onClose={closeScannerPage}
          onDetected={handleDetected}
          slideClass={pageDir === 'right' ? 'ios-page-from-right' : pageDir === 'left' ? 'ios-page-from-left' : ''}
        />
      ) : (
        <main
          key={activeTab}
          className={`flex-1 overflow-y-auto overscroll-y-contain ${
            pageDir === 'right' ? 'ios-page-from-right' : pageDir === 'left' ? 'ios-page-from-left' : ''
          }`}
        >
          <div className="max-w-xl mx-auto px-4 py-3 space-y-3">
        {activeTab === 'prefs' && (
          <section className="space-y-3">
            <div className="ios-card p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {dark ? (
                  <Moon className="w-4 h-4 shrink-0" style={{ color: 'var(--ios-tint)' }} />
                ) : (
                  <Sun className="w-4 h-4 shrink-0" style={{ color: 'var(--ios-tint)' }} />
                )}
                <div>
                  <h2 className="text-sm font-semibold">Apariencia</h2>
                  <p className="text-xs" style={{ color: 'var(--ios-secondary)' }}>
                    {dark ? 'Modo oscuro OLED' : 'Modo claro para tienda'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDark((d) => !d)}
                className="ios-btn-secondary px-3 py-1.5 text-xs"
              >
                {dark ? 'Cambiar a claro' : 'Cambiar a oscuro'}
              </button>
            </div>

            <div className="ios-card p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {soundOn ? (
                  <Volume2 className="w-4 h-4 shrink-0" style={{ color: 'var(--ios-tint)' }} />
                ) : (
                  <VolumeX className="w-4 h-4 shrink-0" style={{ color: 'var(--ios-secondary)' }} />
                )}
                <div>
                  <h2 className="text-sm font-semibold">Sonidos y vibración</h2>
                  <p className="text-xs" style={{ color: 'var(--ios-secondary)' }}>
                    Feedback al escanear, dictar o guardar
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !soundOn;
                  setSoundOn(next);
                  setSoundEnabled(next);
                  if (next) playSuccess();
                }}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold"
                style={
                  soundOn
                    ? { backgroundColor: 'var(--ios-tint)', color: '#ffffff' }
                    : { backgroundColor: 'var(--ios-fill)', color: 'var(--ios-secondary)' }
                }
              >
                {soundOn ? 'Activado' : 'Silencio'}
              </button>
            </div>

            <div className="ios-card p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4" style={{ color: 'var(--ios-tint)' }} />
                <h2 className="text-sm font-semibold">Mis tarjetas</h2>
              </div>
              <p className="text-xs" style={{ color: 'var(--ios-secondary)' }}>
                Elige qué tarjetas tienes para aplicar solo descuentos reales que puedas usar:
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {CARD_OPTIONS.map((card) => {
                  const active = myCards.includes(card.key);
                  return (
                    <button
                      key={card.key}
                      type="button"
                      onClick={() => toggleCard(card.key)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors"
                      style={
                        active
                          ? { backgroundColor: 'var(--ios-tint)', color: '#ffffff' }
                          : { backgroundColor: 'var(--ios-fill)', color: 'var(--ios-secondary)' }
                      }
                    >
                      {card.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'saved' && (
          <section className="space-y-2">

            {savedItems.length === 0 ? (
              <div className="ios-card p-6 text-center space-y-2">
                <p className="text-sm font-semibold">Tu lista está vacía</p>
                <p className="text-xs" style={{ color: 'var(--ios-secondary)' }}>
                  Toca la estrella en cualquier producto para guardarlo aquí y seguir su precio real en su tienda.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {savedItems.map((item) => {
                  const itemKey = item.id || item.query;
                  return (
                    <div
                      key={itemKey}
                      className="ios-card p-3 flex items-center gap-3"
                    >
                      {item.image && (
                        <img
                          src={item.image}
                          alt={item.label}
                          className="w-14 h-14 rounded-xl object-contain bg-white p-1 shrink-0 border"
                          style={{ borderColor: 'var(--ios-separator)' }}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedProduct({
                            title: item.label,
                            storeName: item.lastStore || '',
                            price: item.lastPrice,
                            image: item.image || null,
                            url: item.url || null,
                            available: item.available !== false,
                            ean: /^\d{8,14}$/.test(item.query || '') ? item.query : null,
                            savedItem: item
                          })
                        }
                        className="flex-1 text-left min-w-0 space-y-0.5"
                      >
                        <div className="text-xs font-semibold line-clamp-2 leading-snug">{item.label}</div>
                        <div className="text-[11px] flex items-center gap-1.5 flex-wrap" style={{ color: 'var(--ios-secondary)' }}>
                          {item.lastStore && <span>{item.lastStore}</span>}
                          {item.available === false && (
                            <span style={{ color: 'var(--ios-red)' }}>· Sin stock</span>
                          )}
                          {typeof item.priceDelta === 'number' && item.priceDelta !== 0 && (
                            <span
                              className="font-semibold"
                              style={{ color: item.priceDelta < 0 ? 'var(--ios-green)' : 'var(--ios-red)' }}
                            >
                              · {item.priceDelta < 0 ? `Bajó S/ ${Math.abs(item.priceDelta).toFixed(2)}` : `Subió S/ ${item.priceDelta.toFixed(2)}`}
                            </span>
                          )}
                        </div>
                        {item.lastPrice && (
                          <div className="text-sm font-bold font-mono tabular-nums" style={{ color: 'var(--ios-green)' }}>
                            S/ {item.lastPrice.toFixed(2)}
                          </div>
                        )}
                      </button>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ios-btn-primary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                            aria-label="Abrir producto en tienda"
                          >
                            <span>Ver</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            playClose();
                            const next = savedItems.filter((s) => (s.id || s.query) !== itemKey);
                            setSavedItems(next);
                            localStorage.setItem(SAVED_KEY, JSON.stringify(next));
                          }}
                          className="p-1.5 rounded-lg opacity-65 hover:opacity-100"
                          aria-label="Eliminar guardado"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'search' && !showingResults && (
          <section className="space-y-5">
            <div className="ios-card p-5 space-y-3">
              <h2 className="text-base font-bold">Compara precios en 12 tiendas de Perú</h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ios-secondary)' }}>
                Escribe lo que buscas arriba o escanea el código de barras (en vivo o desde una foto) para ver dónde está más barato.
              </p>
              <button
                type="button"
                onClick={openScannerPage}
                className="ios-btn-primary w-full py-3 text-sm inline-flex items-center justify-center gap-2"
              >
                <Barcode className="w-5 h-5" />
                Escanear código de barras
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold px-1" style={{ color: 'var(--ios-secondary)' }}>
                Búsquedas de ejemplo
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_SUGGESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => runCompare(item)}
                    className="ios-btn-secondary px-3 py-2 text-xs"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {history.length > 0 && (
              <div className="ios-card p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--ios-secondary)' }}>
                    <History className="w-3.5 h-3.5" />
                    Búsquedas recientes
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.removeItem(HISTORY_KEY);
                      setHistory([]);
                    }}
                    className="text-xs"
                    style={{ color: 'var(--ios-tertiary)' }}
                  >
                    Limpiar
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {history.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => runCompare(item)}
                      className="ios-btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {activeTab === 'search' && (loadingFast || (loadingRetail && result && filteredOffers.length === 0)) && (
          <div className="space-y-3" aria-busy="true">
            <div className="ios-card p-4 flex items-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin shrink-0" style={{ color: 'var(--ios-tint)' }} />
              <div className="text-xs">
                <p className="font-semibold">
                  {result?.resolvedQuery && result.resolvedQuery !== result.query
                    ? `Buscando "${result.resolvedQuery}"...`
                    : `Buscando "${query}"...`}
                </p>
                <p style={{ color: 'var(--ios-secondary)' }}>
                  Consultando 12 tiendas peruanas
                </p>
              </div>
            </div>
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="ios-card p-3 animate-pulse flex gap-3 items-center">
                <div className="w-24 h-24 rounded-xl bg-neutral-300/40 shrink-0" />
                <div className="flex-1 space-y-2.5">
                  <div className="h-3 w-20 rounded bg-neutral-300/40" />
                  <div className="h-4 w-full rounded bg-neutral-300/30" />
                  <div className="h-5 w-24 rounded bg-neutral-300/40" />
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'search' && error && (
          <div className="ios-card p-4 text-sm" style={{ color: 'var(--ios-red)' }}>
            {error}
          </div>
        )}

        {activeTab === 'search' && !loadingFast && result && !(loadingRetail && filteredOffers.length === 0) && (
          <section className="space-y-2.5">
            {loadingRetail && (
              <div
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium"
                style={{ backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' }}
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Sumando Ripley, Falabella, Tottus y Sodimac...</span>
              </div>
            )}

            <ComparisonFeedback
              summary={activeSummary}
              priceHistory={result.priceHistory}
              resolvedQuery={result.resolvedQuery}
              barcode={result.barcode}
              bestDisplayPrice={bestDisplayPrice}
              inStorePrice={inStorePrice}
              onInStorePriceChange={setInStorePrice}
              isSaved={isSaved}
              onToggleSave={toggleSaveCurrent}
              onShare={handleShare}
              copiedToast={copiedToast}
            />

            {focusedSaved && (
              <div
                className="ios-card p-3 flex items-center gap-3"
                style={{ borderColor: 'var(--ios-tint)', boxShadow: '0 0 0 1px var(--ios-tint-soft)' }}
              >
                {focusedSaved.image && (
                  <img
                    src={focusedSaved.image}
                    alt={focusedSaved.label}
                    className="w-12 h-12 rounded-lg object-contain bg-white p-1 shrink-0 border"
                    style={{ borderColor: 'var(--ios-separator)' }}
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold" style={{ color: 'var(--ios-tint)' }}>
                    Producto guardado{focusedSaved.lastStore ? ` · ${focusedSaved.lastStore}` : ''}
                  </p>
                  <p className="text-xs font-medium truncate">{focusedSaved.label}</p>
                  {focusedSaved.lastPrice && (
                    <p className="text-xs font-mono font-bold" style={{ color: 'var(--ios-green)' }}>
                      Guardado a S/ {focusedSaved.lastPrice.toFixed(2)}
                    </p>
                  )}
                </div>
                {focusedSaved.url && (
                  <a
                    href={focusedSaved.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ios-btn-primary px-2.5 py-1.5 text-xs inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Ver</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}

            <div className="space-y-2.5">
              {filteredOffers.map((offer) => {
                const offerSaveId = offer.url || `${offer.storeId}:${offer.title}`;
                const offerSaved = savedItems.some((s) => (s.id || s.query) === offerSaveId);
                const offerInCompare = compareBasket.some(
                  (p) => p.compareId === (offer.url || `${offer.storeName || ''}:${offer.title}`)
                );
                const isFocused = Boolean(
                  focusedSaved &&
                    ((focusedSaved.url && offer.url === focusedSaved.url) ||
                      (focusedSaved.lastStore && offer.storeName === focusedSaved.lastStore))
                );
                return (
                  <OfferCard
                    key={`${offer.storeId}-${offer.url}`}
                    offer={offer}
                    cardApplied={offer.cardApplied}
                    bestDisplayPrice={bestDisplayPrice}
                    storeCount={filteredOffers.length}
                    dealSignal={computeDealSignal(offer, activeSummary.avgPrice, activeSummary.storeCount)}
                    isSaved={offerSaved}
                    inCompare={offerInCompare}
                    isFocused={isFocused}
                    isOfferSaved={(item) =>
                      savedItems.some((s) => (s.id || s.query) === (item.url || `${item.storeId}:${item.title}`))
                    }
                    isOfferInCompare={(item) =>
                      compareBasket.some(
                        (p) => p.compareId === (item.url || `${item.storeName || ''}:${item.title}`)
                      )
                    }
                    onSelectOffer={setSelectedProduct}
                    onToggleCompareOffer={toggleCompareItem}
                    onToggleSaveOffer={toggleSaveOffer}
                    onShareOffer={shareSingleOffer}
                  />
                );
              })}
            </div>

            <div className="ios-card p-3.5 space-y-2.5">
              <p className="text-xs font-semibold" style={{ color: 'var(--ios-secondary)' }}>
                Buscar también en la web de otras tiendas
              </p>
              <div className="flex flex-wrap gap-1.5">
                {result.webActions?.map((action) => (
                  <a
                    key={action.id}
                    href={action.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ios-btn-secondary px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
                  >
                    <span>{action.name}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
                {result.storeStatuses
                  ?.filter((s) => !s.matched)
                  .map((store) => (
                    <a
                      key={store.storeId}
                      href={store.searchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ios-btn-secondary px-2.5 py-1.5 text-xs inline-flex items-center gap-1 opacity-80"
                    >
                      <span>{store.storeName}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
              </div>
            </div>
          </section>
        )}
          </div>
        </main>
      )}

      {compareBasket.length > 0 && !scannerOpen && (
        <div className="shrink-0 px-4 py-1.5 border-t ios-bar">
          <div className="max-w-xl mx-auto flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="ios-btn-primary flex-1 py-2 px-3 text-xs inline-flex items-center justify-center gap-1.5"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>
                {compareBasket.length === 1
                  ? 'Comparativa (1) · Agrega 1 más para comparar A vs B'
                  : `Ver comparativa lado a lado (${compareBasket.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                playClose();
                setCompareBasket([]);
              }}
              className="ios-btn-secondary p-2"
              aria-label="Vaciar comparativa"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <nav
        aria-label="Navegación principal"
        className="shrink-0 z-20 ios-bar border-t px-2 py-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="max-w-xl mx-auto grid grid-cols-4 gap-1">
          <button
            type="button"
            onClick={openSearchPage}
            className="flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-semibold gap-0.5 transition-colors"
            style={{ color: activeTab === 'search' && !scannerOpen ? 'var(--ios-tint)' : 'var(--ios-secondary)' }}
          >
            <Search className="w-5 h-5" />
            <span>Buscar</span>
          </button>

          <button
            type="button"
            onClick={openScannerPage}
            className="flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-semibold gap-0.5 transition-colors"
            style={{ color: scannerOpen ? 'var(--ios-tint)' : 'var(--ios-secondary)' }}
          >
            <Barcode className="w-5 h-5" />
            <span>Escanear</span>
          </button>

          <button
            type="button"
            onClick={openSavedPage}
            className="flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-semibold gap-0.5 transition-colors"
            style={{ color: activeTab === 'saved' && !scannerOpen ? 'var(--ios-tint)' : 'var(--ios-secondary)' }}
          >
            <Bookmark className="w-5 h-5" fill={activeTab === 'saved' && !scannerOpen ? 'currentColor' : 'none'} />
            <span>{savedItems.length > 0 ? `Guardados (${savedItems.length})` : 'Guardados'}</span>
          </button>

          <button
            type="button"
            onClick={openPrefsPage}
            className="flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-semibold gap-0.5 transition-colors"
            style={{ color: activeTab === 'prefs' && !scannerOpen ? 'var(--ios-tint)' : 'var(--ios-secondary)' }}
          >
            <Settings className="w-5 h-5" />
            <span>Ajustes</span>
          </button>
        </div>
      </nav>

      <ProductDetailSheet
        product={selectedProduct}
        isSaved={Boolean(
          selectedProduct &&
            savedItems.some(
              (s) => (s.id || s.query) === (selectedProduct.url || selectedProduct.savedItem?.id || selectedProduct.title)
            )
        )}
        inCompare={Boolean(
          selectedProduct &&
            compareBasket.some(
              (p) => p.compareId === (selectedProduct.url || `${selectedProduct.storeName || ''}:${selectedProduct.title}`)
            )
        )}
        compareCount={compareBasket.length}
        onClose={() => setSelectedProduct(null)}
        onSearchModelAcrossStores={(prod) => {
          setSelectedProduct(null);
          const searchTerm = prod.ean || prod.savedItem?.query || prod.title;
          runCompare(searchTerm, 'all', prod.savedItem || {
            label: prod.title,
            lastStore: prod.storeName,
            lastPrice: prod.cardApplied && prod.cardPrice ? prod.cardPrice : prod.price,
            image: prod.image,
            url: prod.url
          });
        }}
        onToggleCompareItem={toggleCompareItem}
        onOpenCompareTable={() => {
          setSelectedProduct(null);
          setCompareOpen(true);
        }}
        onToggleSave={toggleSaveOffer}
        onShare={shareSingleOffer}
      />

      <CompareTableSheet
        items={compareBasket}
        open={compareOpen}
        isItemSaved={(item) =>
          savedItems.some((s) => (s.id || s.query) === (item.url || `${item.storeId || item.storeName || ''}:${item.title}`))
        }
        onToggleSaveItem={toggleSaveOffer}
        onClose={() => setCompareOpen(false)}
        onRemoveItem={(id) => {
          playClose();
          setCompareBasket((prev) => prev.filter((p) => p.compareId !== id));
        }}
        onClearAll={() => {
          setCompareBasket([]);
          setCompareOpen(false);
        }}
      />
    </div>
  );
}
