import {
  VTEX_STORES,
  NEXT_STORES,
  WEB_ACTION_STORES,
  filterStoresByScope,
  normalizeHistoryKey,
  updatePriceHistoryRecord,
  isBarcodeQuery,
  extractNextData,
  extractDuckDuckGoTitle,
  parseVtexProducts,
  parseRipleyNextData,
  parseFalabellaNextData,
  pickBestOfferPerStore,
  buildComparisonSummary
} from './_parsers.js';

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 Chrome/131.0.0.0',
  'Accept-Language': 'es-PE,es;q=0.9,en;q=0.8'
};

const VTEX_TIMEOUT_MS = 4500;
const RETAIL_TIMEOUT_MS = 6500;

async function fetchJsonWithTimeout(url, timeoutMs) {
  const res = await fetch(url, {
    headers: { ...BROWSER_HEADERS, Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function fetchHtmlWithTimeout(url, timeoutMs) {
  const res = await fetch(url, {
    headers: { ...BROWSER_HEADERS, Accept: 'text/html,application/xhtml+xml' },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function queryVtexByEan(store, ean) {
  const url = `https://${store.domain}/api/catalog_system/pub/products/search?fq=alternateIds_Ean:${encodeURIComponent(ean)}&_from=0&_to=2`;
  const data = await fetchJsonWithTimeout(url, VTEX_TIMEOUT_MS);
  return parseVtexProducts(data, store, 'ean');
}

async function queryVtexByText(store, text) {
  const url = `https://${store.domain}/api/catalog_system/pub/products/search?ft=${encodeURIComponent(text)}&_from=0&_to=4`;
  const data = await fetchJsonWithTimeout(url, VTEX_TIMEOUT_MS);
  return parseVtexProducts(data, store, 'text');
}

async function queryNextStore(store, text, matchedBy = 'text') {
  const html = await fetchHtmlWithTimeout(store.searchUrl(text), RETAIL_TIMEOUT_MS);
  const nextData = extractNextData(html);
  if (!nextData) return [];
  if (store.type === 'ripley') return parseRipleyNextData(nextData, store, text, matchedBy);
  return parseFalabellaNextData(nextData, store);
}

async function resolveBarcodeFromDuckDuckGo(ean) {
  try {
    const html = await fetchHtmlWithTimeout(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(ean)}`,
      3500
    );
    return extractDuckDuckGoTitle(html);
  } catch {
    return null;
  }
}

async function resolveBarcodeFromOpenFoodFacts(ean) {
  try {
    const data = await fetchJsonWithTimeout(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(ean)}.json?fields=product_name,brands`,
      3500
    );
    const name = data?.product?.product_name;
    const brand = data?.product?.brands;
    if (!name) return null;
    return brand ? `${brand} ${name}`.trim() : name.trim();
  } catch {
    return null;
  }
}

async function runStoreSearch(store, fn, searchUrl) {
  try {
    const items = await fn();
    return {
      storeId: store.id,
      storeName: store.name,
      storeBadge: store.badge,
      storeColor: store.color,
      status: items.length > 0 ? 'found' : 'not_found',
      searchUrl,
      items
    };
  } catch (err) {
    const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return {
      storeId: store.id,
      storeName: store.name,
      storeBadge: store.badge,
      storeColor: store.color,
      status: isTimeout ? 'timeout' : 'error',
      searchUrl,
      items: []
    };
  }
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const rawQuery = (url.searchParams.get('q') || '').trim();
  const group = (url.searchParams.get('group') || 'all').toLowerCase();
  const scope = (url.searchParams.get('scope') || 'all').toLowerCase();

  if (rawQuery.length < 2) {
    return Response.json(
      { error: 'Ingresa un producto o código de barras válido.' },
      { status: 400 }
    );
  }

  const vtexStores = filterStoresByScope(VTEX_STORES, scope);
  const nextStores = filterStoresByScope(NEXT_STORES, scope);
  const includeVtex = group === 'all' || group === 'vtex';
  const includeRetail = group === 'all' || group === 'retail';
  const isBarcode = isBarcodeQuery(rawQuery);

  let resolvedQuery = rawQuery;
  const eanHits = [];
  const eanHitStores = new Set();

  if (isBarcode && includeVtex) {
    const ripleyStore = NEXT_STORES.find((s) => s.id === 'ripley');
    const [vtexEanResults, ripleyDirect, offTitle, ddgTitle] = await Promise.all([
      Promise.all(
        VTEX_STORES.map((store) =>
          runStoreSearch(
            store,
            () => queryVtexByEan(store, rawQuery),
            `https://${store.domain}/${encodeURIComponent(rawQuery)}`
          )
        )
      ),
      ripleyStore
        ? runStoreSearch(
            ripleyStore,
            () => queryNextStore(ripleyStore, rawQuery, 'ean'),
            ripleyStore.searchUrl(rawQuery)
          )
        : Promise.resolve(null),
      resolveBarcodeFromOpenFoodFacts(rawQuery),
      resolveBarcodeFromDuckDuckGo(rawQuery)
    ]);

    if (ripleyDirect?.items?.length > 0) {
      eanHits.push(...ripleyDirect.items);
      eanHitStores.add(ripleyDirect.storeId);
    }

    for (const res of vtexEanResults) {
      if (res.items.length > 0) {
        eanHits.push(...res.items);
        eanHitStores.add(res.storeId);
      }
    }

    if (eanHits.length > 0) {
      resolvedQuery = eanHits[0].title;
    } else if (offTitle) {
      resolvedQuery = offTitle;
    } else if (ddgTitle) {
      resolvedQuery = ddgTitle;
    }
  }

  const promises = [];

  if (includeVtex) {
    if (eanHitStores.has('ripley')) {
      const ripleyStore = NEXT_STORES.find((s) => s.id === 'ripley');
      const items = eanHits.filter((i) => i.storeId === 'ripley');
      promises.push(
        Promise.resolve({
          storeId: ripleyStore.id,
          storeName: ripleyStore.name,
          storeBadge: ripleyStore.badge,
          storeColor: ripleyStore.color,
          status: 'found',
          searchUrl: ripleyStore.searchUrl(resolvedQuery),
          items
        })
      );
    }
    for (const store of vtexStores) {
      const searchUrl = `https://${store.domain}/${encodeURIComponent(resolvedQuery)}?_q=${encodeURIComponent(resolvedQuery)}&map=ft`;
      if (eanHitStores.has(store.id)) {
        const items = eanHits.filter((i) => i.storeId === store.id);
        promises.push(
          Promise.resolve({
            storeId: store.id,
            storeName: store.name,
            storeBadge: store.badge,
            storeColor: store.color,
            status: 'found',
            searchUrl,
            items
          })
        );
      } else {
        promises.push(runStoreSearch(store, () => queryVtexByText(store, resolvedQuery), searchUrl));
      }
    }
  }

  if (includeRetail) {
    for (const store of nextStores) {
      promises.push(
        runStoreSearch(store, () => queryNextStore(store, resolvedQuery), store.searchUrl(resolvedQuery))
      );
    }
  }

  const storeResults = await Promise.all(promises);
  const allItems = storeResults.flatMap((r) => r.items);
  const offers = pickBestOfferPerStore(allItems, resolvedQuery);
  const summary = buildComparisonSummary(offers);

  const enrichedOffers = offers.map((offer) => {
    const bestNormal = summary.bestPrice ?? offer.price;
    const diffFromBest = Number((offer.price - bestNormal).toFixed(2));
    return {
      ...offer,
      isBestNormal: offer.price === bestNormal,
      isBestCard:
        summary.bestCardPrice !== null &&
        offer.cardPrice === summary.bestCardPrice &&
        offer.storeName === summary.bestCardStoreName,
      diffFromBest
    };
  });

  const storeStatuses = storeResults.map(({ items: _items, ...status }) => ({
    ...status,
    matched: enrichedOffers.some((o) => o.storeId === status.storeId)
  }));

  const webActions = WEB_ACTION_STORES.map((store) => ({
    id: store.id,
    name: store.name,
    badge: store.badge,
    url: store.searchUrl(resolvedQuery)
  }));

  let priceHistory = null;
  const kv = context.env?.PRICE_HISTORY_KV;
  const historyBest = summary.bestCardPrice ?? summary.bestPrice;
  const historyKey = normalizeHistoryKey(isBarcode ? rawQuery : resolvedQuery);

  if (kv && historyKey && historyBest) {
    try {
      const prev = await kv.get(historyKey, 'json');
      const todayIso = new Date().toISOString().slice(0, 10);
      const { record, shouldWrite, insight } = updatePriceHistoryRecord(
        prev,
        historyBest,
        summary.bestCardStoreName || summary.bestStoreName,
        todayIso
      );
      priceHistory = insight;
      if (shouldWrite && record) {
        const writePromise = kv.put(historyKey, JSON.stringify(record), { expirationTtl: 60 * 60 * 24 * 90 });
        if (context.waitUntil) context.waitUntil(writePromise);
        else await writePromise;
      }
    } catch {
      // KV unavailable or quota reached — keep response fast without failing
    }
  }

  return Response.json(
    {
      group,
      scope,
      query: rawQuery,
      resolvedQuery,
      isBarcode,
      barcode: isBarcode ? rawQuery : null,
      offers: enrichedOffers,
      summary,
      priceHistory,
      storeStatuses,
      webActions
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=180'
      }
    }
  );
}
