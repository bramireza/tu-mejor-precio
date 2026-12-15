/**
 * Pure store configuration, HTML/JSON parsers, and price ranking helpers
 * shared by Cloudflare Pages Functions and unit tests.
 */

export const VTEX_STORES = [
  { id: 'plazavea', name: 'Plaza Vea', domain: 'www.plazavea.com.pe', color: '#E30613', badge: 'PV', category: 'super' },
  { id: 'makro', name: 'Makro', domain: 'www.makro.plazavea.com.pe', color: '#003A70', badge: 'MK', category: 'super' },
  { id: 'metro', name: 'Metro', domain: 'www.metro.pe', color: '#FFD100', badge: 'MT', category: 'super' },
  { id: 'wong', name: 'Wong', domain: 'www.wong.pe', color: '#D31145', badge: 'WG', category: 'super' },
  { id: 'oechsle', name: 'Oechsle', domain: 'www.oechsle.pe', color: '#E6007E', badge: 'OE', category: 'retail' },
  { id: 'promart', name: 'Promart', domain: 'www.promart.pe', color: '#FF6B00', badge: 'PM', category: 'retail' },
  { id: 'coolbox', name: 'Coolbox', domain: 'www.coolbox.pe', color: '#00AEEF', badge: 'CB', category: 'retail' },
  { id: 'shopstar', name: 'Shopstar', domain: 'www.shopstar.pe', color: '#5856D6', badge: 'SS', category: 'retail' }
];

export const NEXT_STORES = [
  {
    id: 'ripley',
    name: 'Ripley',
    color: '#6B2D8B',
    badge: 'RP',
    type: 'ripley',
    category: 'retail',
    searchUrl: (q) => `https://simple.ripley.com.pe/search/${encodeURIComponent(q)}`
  },
  {
    id: 'falabella',
    name: 'Falabella',
    color: '#AAD500',
    badge: 'FB',
    type: 'falabella',
    category: 'retail',
    searchUrl: (q) => `https://www.falabella.com.pe/falabella-pe/search?Ntt=${encodeURIComponent(q)}`
  },
  {
    id: 'tottus',
    name: 'Tottus',
    color: '#009E49',
    badge: 'TT',
    type: 'falabella',
    category: 'super',
    searchUrl: (q) => `https://www.tottus.com.pe/tottus-pe/buscar?Ntt=${encodeURIComponent(q)}`
  },
  {
    id: 'sodimac',
    name: 'Sodimac',
    color: '#0055A5',
    badge: 'SD',
    type: 'falabella',
    category: 'retail',
    searchUrl: (q) => `https://www.sodimac.com.pe/sodimac-pe/buscar?Ntt=${encodeURIComponent(q)}`
  }
];

export function filterStoresByScope(stores, scope = 'all') {
  if (scope !== 'super' && scope !== 'retail') return stores;
  return stores.filter((s) => s.category === scope);
}

export function normalizeHistoryKey(query) {
  const slug = normalizeText(query)
    .replace(/[^\w\s]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 64);
  return slug ? `ph:${slug}` : null;
}

export function updatePriceHistoryRecord(prevRecord, currentPrice, storeName, todayIso) {
  if (!Number.isFinite(currentPrice) || currentPrice <= 0) {
    return { record: prevRecord || null, shouldWrite: false, insight: null };
  }

  const points = Array.isArray(prevRecord?.points) ? [...prevRecord.points] : [];
  const lastDifferentDay = [...points].reverse().find((p) => p.date !== todayIso) || null;
  const todayIdx = points.findIndex((p) => p.date === todayIso);

  let shouldWrite = false;
  if (todayIdx === -1) {
    points.push({ date: todayIso, price: currentPrice, store: storeName || '' });
    shouldWrite = true;
  } else if (currentPrice < points[todayIdx].price) {
    points[todayIdx] = { date: todayIso, price: currentPrice, store: storeName || '' };
    shouldWrite = true;
  }

  const trimmed = points.slice(-30);
  const prices = trimmed.map((p) => p.price);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const record = { minPrice, maxPrice, points: trimmed };

  const previousPrice = lastDifferentDay ? lastDifferentDay.price : null;
  const deltaVsPrevious =
    previousPrice !== null ? Number((currentPrice - previousPrice).toFixed(2)) : null;

  return {
    record,
    shouldWrite,
    insight: {
      minPrice,
      maxPrice,
      previousPrice,
      deltaVsPrevious,
      isAllTimeLow: trimmed.length >= 2 && currentPrice <= minPrice,
      pointsCount: trimmed.length
    }
  };
}

export const WEB_ACTION_STORES = [
  {
    id: 'mercadolibre',
    name: 'Mercado Libre',
    badge: 'ML',
    searchUrl: (q) => `https://listado.mercadolibre.com.pe/${encodeURIComponent(q.replace(/\s+/g, '-'))}`
  },
  {
    id: 'tailoy',
    name: 'Tai Loy',
    badge: 'TL',
    searchUrl: (q) => `https://www.tailoy.com.pe/catalogsearch/result/?q=${encodeURIComponent(q)}`
  },
  {
    id: 'hiraoka',
    name: 'Hiraoka',
    badge: 'HK',
    searchUrl: (q) => `https://hiraoka.com.pe/catalogsearch/result/?q=${encodeURIComponent(q)}`
  },
  {
    id: 'inkafarma',
    name: 'Inkafarma',
    badge: 'IF',
    searchUrl: (q) => `https://inkafarma.pe/busqueda?keyword=${encodeURIComponent(q)}`
  },
  {
    id: 'mifarma',
    name: 'Mifarma',
    badge: 'MF',
    searchUrl: (q) => `https://www.mifarma.com.pe/busqueda?keyword=${encodeURIComponent(q)}`
  }
];

export function isBarcodeQuery(raw) {
  const cleaned = String(raw || '').trim();
  return /^\d{8,14}$/.test(cleaned);
}

export function parsePriceNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value !== 'string') return null;
  const normalized = value.replace(/[^\d.,]/g, '').replace(/,/g, '');
  const num = Number.parseFloat(normalized);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function extractNextData(html) {
  if (typeof html !== 'string' || !html) return null;
  const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

const ACCESSORY_KEYWORDS = [
  'funda',
  'case',
  'carcasa',
  'mica',
  'vidrio templado',
  'protector',
  'cargador',
  'cable',
  'adaptador',
  'repuesto',
  'correa',
  'estuche',
  'soporte',
  'llavero',
  'sticker',
  'calcomania'
];

const REFURBISHED_PATTERN = /\b(reacondicionado|refurbished|usado|seminuevo|exhibicion|open\s*box)\b/i;

export function isRefurbishedTitle(title) {
  return REFURBISHED_PATTERN.test(normalizeText(title));
}

export function detectCardKey(label, storeId) {
  const norm = normalizeText(label);
  if (!norm) return null;
  if (norm.includes('ripley')) return 'ripley';
  if (norm.includes('cmr')) return 'cmr';
  if (norm.includes('oh!') || norm.includes('tarjeta oh')) return 'oh';
  if (norm.includes('cencosud')) return 'cencosud';
  if (storeId === 'plazavea' || storeId === 'oechsle' || storeId === 'promart' || storeId === 'makro') return 'oh';
  if (storeId === 'metro' || storeId === 'wong') return 'cencosud';
  return 'other';
}

function isOfficialSeller(sellerName, storeName) {
  if (!sellerName) return true;
  const s = normalizeText(sellerName);
  const st = normalizeText(storeName);
  if (s.includes(st) || st.includes(s)) return true;
  return (
    s === '1' ||
    s.includes('supermercados peruanos') ||
    s.includes('cencosud') ||
    s.includes('hipermercados tottus') ||
    s.includes('saga falabella') ||
    s.includes('sodimac') ||
    s.includes('ripley') ||
    s.includes('intercorp') ||
    s.includes('makro')
  );
}

export function computeDealSignal(offer, avgPrice, storeCount) {
  if (!avgPrice || storeCount < 2) return null;
  const eff = offer.effectivePrice ?? offer.price;
  if (eff <= avgPrice * 0.85) return 'real_deal';
  if ((offer.discountPct ?? 0) >= 25 && eff >= avgPrice * 0.98) return 'inflated';
  return null;
}

export function isAccessoryMismatch(query, title) {
  const qNorm = normalizeText(query);
  const tNorm = normalizeText(title);
  for (const word of ACCESSORY_KEYWORDS) {
    if (tNorm.includes(word) && !qNorm.includes(word)) {
      return true;
    }
  }
  return false;
}

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function extractMeasurement(text) {
  const norm = normalizeText(text);
  const match = norm.match(/\b(\d+(?:[.,]\d+)?)\s*(ml|l|lt|lts|litro|litros|kg|kilo|kilos|g|gr|gramos|unid|unidades|und|uds)\b/);
  if (!match) return null;
  const rawNum = Number.parseFloat(match[1].replace(',', '.'));
  if (!Number.isFinite(rawNum) || rawNum <= 0) return null;

  const unit = match[2];
  if (unit === 'ml') return { kind: 'volume', baseValue: rawNum / 1000, unitLabel: 'L' };
  if (unit === 'l' || unit === 'lt' || unit === 'lts' || unit.startsWith('litro')) {
    return { kind: 'volume', baseValue: rawNum, unitLabel: 'L' };
  }
  if (unit === 'g' || unit === 'gr' || unit === 'gramos') {
    return { kind: 'weight', baseValue: rawNum / 1000, unitLabel: 'kg' };
  }
  if (unit === 'kg' || unit.startsWith('kilo')) {
    return { kind: 'weight', baseValue: rawNum, unitLabel: 'kg' };
  }
  return { kind: 'count', baseValue: rawNum, unitLabel: 'unid' };
}

export function computeUnitPriceLabel(price, title) {
  const m = extractMeasurement(title);
  if (!m || !price || m.baseValue <= 0) return null;
  if (m.kind === 'count' && m.baseValue <= 1) return null;
  const perUnit = price / m.baseValue;
  if (!Number.isFinite(perUnit) || perUnit <= 0) return null;
  return `S/ ${perUnit.toFixed(2)} / ${m.unitLabel}`;
}

export function cleanQueryTokens(query) {
  return normalizeText(query)
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

export function scoreTitleRelevance(query, title) {
  const qTokens = cleanQueryTokens(query);
  if (qTokens.length === 0) return 0;
  const tNorm = normalizeText(title);
  let hits = 0;
  for (const token of qTokens) {
    if (tNorm.includes(token)) hits += 1;
  }
  let score = hits / qTokens.length;

  // Penalize mismatched package sizes when the user explicitly asked for a size (e.g. 2.25L vs 300mL)
  const qMeasure = extractMeasurement(query);
  const tMeasure = extractMeasurement(title);
  if (qMeasure && tMeasure && qMeasure.kind === tMeasure.kind) {
    const ratio = Math.min(qMeasure.baseValue, tMeasure.baseValue) / Math.max(qMeasure.baseValue, tMeasure.baseValue);
    if (ratio < 0.65) {
      score *= 0.45;
    } else if (ratio >= 0.9) {
      score = Math.min(1, score + 0.15);
    }
  }

  return score;
}

function extractVtexTeaser(offer, price) {
  const teasers = offer?.PromotionTeasers || offer?.Teasers || [];
  if (!Array.isArray(teasers) || teasers.length === 0) {
    return { cardPrice: null, cardLabel: null, promoText: null };
  }

  for (const teaser of teasers) {
    const name = String(teaser?.Name || teaser?.name || '').trim();
    if (!name) continue;
    const lower = name.toLowerCase();
    const isCardOrWallet =
      lower.includes('tarjeta') ||
      lower.includes('oh!') ||
      lower.includes('cencosud') ||
      lower.includes('cmr') ||
      lower.includes('ripley') ||
      lower.includes('interbank') ||
      lower.includes('bbva') ||
      lower.includes('bcp') ||
      lower.includes('scotiabank') ||
      lower.includes('yape') ||
      lower.includes('plin');

    let promoPrice = null;
    const params = teaser?.Effects?.Parameters || [];
    for (const p of params) {
      if (p?.Name === 'PercentualDiscount') {
        const pct = Number.parseFloat(p.Value);
        if (Number.isFinite(pct) && pct > 0 && pct < 90 && price) {
          promoPrice = Number((price * (1 - pct / 100)).toFixed(2));
        }
      }
    }

    if (isCardOrWallet || promoPrice) {
      return {
        cardPrice: promoPrice && promoPrice < price ? promoPrice : null,
        cardLabel: isCardOrWallet ? name : 'Promo',
        promoText: name
      };
    }
  }

  const firstName = String(teasers[0]?.Name || teasers[0]?.name || '').trim();
  return { cardPrice: null, cardLabel: null, promoText: firstName || null };
}

export function parseVtexProducts(products, store, matchedBy = 'text') {
  if (!Array.isArray(products) || products.length === 0) return [];
  const mapped = [];

  for (const prod of products) {
    const firstItem = prod?.items?.[0];
    const offer = firstItem?.sellers?.[0]?.commertialOffer || {};
    const price = parsePriceNumber(offer.Price);
    if (!price) continue;

    const listPrice = parsePriceNumber(offer.ListPrice) || price;
    const available = offer.IsAvailable === true && (offer.AvailableQuantity ?? 0) > 0;
    const rawUrl = prod?.link || (prod?.linkText ? `https://${store.domain}/${prod.linkText}/p` : '');
    const url = rawUrl.startsWith('http') ? rawUrl : `https://${store.domain}${rawUrl}`;
    const image = firstItem?.images?.[0]?.imageUrl || null;
    const teaser = extractVtexTeaser(offer, price);
    const effectivePrice = teaser.cardPrice || price;
    const discountPct = listPrice > effectivePrice
      ? Math.round(((listPrice - effectivePrice) / listPrice) * 100)
      : 0;

    const seller = firstItem?.sellers?.[0] || {};
    const sellerName = seller.sellerName || null;
    const isMarketplace = !isOfficialSeller(sellerName, store.name);

    mapped.push({
      storeId: store.id,
      storeName: store.name,
      storeBadge: store.badge,
      storeColor: store.color,
      title: prod.productName || '',
      brand: prod.brand || '',
      price,
      listPrice: listPrice > price ? listPrice : null,
      cardPrice: teaser.cardPrice,
      cardLabel: teaser.cardLabel,
      cardKey: teaser.cardPrice ? detectCardKey(teaser.cardLabel, store.id) : null,
      promoText: teaser.promoText,
      effectivePrice,
      discountPct,
      isRefurbished: isRefurbishedTitle(prod.productName || ''),
      sellerName: isMarketplace ? sellerName : null,
      isMarketplace,
      available,
      ean: firstItem?.ean || null,
      image,
      url,
      matchedBy
    });
  }

  return mapped;
}

export function extractDuckDuckGoTitle(html) {
  if (typeof html !== 'string' || !html) return null;
  const matches = [...html.matchAll(/class="result__a"[^>]*>([^<]+)</g)];
  for (const m of matches) {
    const raw = m[1]
      .replace(/&amp;/g, '&')
      .replace(/&#x27;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/\s*[-|–—]\s*[^-|–—]+$/g, '')
      .replace(/\b(asst|assorted|imc|precio|peru|lima|comprar|online)\b/gi, ' ')
      .replace(/\b\d{1,2}-?\b/g, ' ')
      .replace(/[\s-]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (raw.length >= 4 && !/^\d+$/.test(raw)) {
      return raw.slice(0, 60).trim();
    }
  }
  return null;
}

function parseRipleyPdpProduct(detailProduct, canonicalSlug, store, matchedBy) {
  if (!detailProduct?.name) return [];
  const priceObj = detailProduct?.parentpricestock?.price || {};
  const sale = parsePriceNumber(priceObj?.sale?.valueNumber ?? priceObj?.sale?.value);
  const master = parsePriceNumber(priceObj?.master?.valueNumber ?? priceObj?.master?.value);
  const ripleyCard = parsePriceNumber(priceObj?.ripley?.valueNumber ?? priceObj?.ripley?.value);
  const price = sale || master || ripleyCard;
  if (!price) return [];

  const listPrice = master && master > price ? master : null;
  const cardPrice = ripleyCard && ripleyCard < price ? ripleyCard : null;
  const effectivePrice = cardPrice || price;
  const discountPct = listPrice && listPrice > effectivePrice
    ? Math.round(((listPrice - effectivePrice) / listPrice) * 100)
    : 0;
  const slug = canonicalSlug || detailProduct.canonicalSlug || '';
  const url = slug
    ? `https://simple.ripley.com.pe/${slug.replace(/^\//, '')}`
    : `https://simple.ripley.com.pe/search/${encodeURIComponent(detailProduct.sku || detailProduct.name)}`;

  const sellerName = detailProduct?.shop?.name || detailProduct?.seller?.name || null;
  const isMarketplace = !isOfficialSeller(sellerName, store.name);

  return [
    {
      storeId: store.id,
      storeName: store.name,
      storeBadge: store.badge,
      storeColor: store.color,
      title: detailProduct.name,
      brand: detailProduct.brand || '',
      price,
      listPrice,
      cardPrice,
      cardLabel: cardPrice ? 'Tarjeta Ripley' : null,
      cardKey: cardPrice ? 'ripley' : null,
      promoText: cardPrice ? 'Exclusivo Tarjeta Ripley' : null,
      effectivePrice,
      discountPct,
      isRefurbished: isRefurbishedTitle(detailProduct.name),
      sellerName: isMarketplace ? sellerName : null,
      isMarketplace,
      available: detailProduct.isOutOfStock !== true,
      ean: detailProduct.sku || null,
      image: detailProduct.fullImage || detailProduct.images?.[0]?.src || null,
      url,
      matchedBy
    }
  ];
}

export function parseRipleyNextData(nextData, store, query, matchedBy = 'text') {
  const pageProps = nextData?.props?.pageProps || {};
  const pdpProduct = pageProps?.detailProps?.data?.product;
  if (pdpProduct) {
    return parseRipleyPdpProduct(pdpProduct, pageProps.canonicalSlug, store, matchedBy);
  }

  const products = pageProps?.findabilityProps?.data?.products;
  if (!Array.isArray(products) || products.length === 0) return [];

  const mapped = [];
  for (const item of products) {
    const price = parsePriceNumber(item?.priceNumber ?? item?.price);
    if (!price) continue;

    const listPrice = parsePriceNumber(item?.masterPriceNumber);
    const cardPrice = parsePriceNumber(item?.ripleyPriceNumber);
    const slugUrl = item?.url
      ? (item.url.startsWith('http') ? item.url : `https://simple.ripley.com.pe${item.url}`)
      : `https://simple.ripley.com.pe/search/${encodeURIComponent(item?.sku || query)}`;

    const effectivePrice = cardPrice && cardPrice < price ? cardPrice : price;
    const discountPct = listPrice && listPrice > effectivePrice
      ? Math.round(((listPrice - effectivePrice) / listPrice) * 100)
      : 0;

    const sellerName = item?.seller?.name || item?.shop?.name || null;
    const isMarketplace = !isOfficialSeller(sellerName, store.name);

    mapped.push({
      storeId: store.id,
      storeName: store.name,
      storeBadge: store.badge,
      storeColor: store.color,
      title: item.name || '',
      brand: item.brand || '',
      price,
      listPrice: listPrice && listPrice > price ? listPrice : null,
      cardPrice: cardPrice && cardPrice < price ? cardPrice : null,
      cardLabel: cardPrice && cardPrice < price ? 'Tarjeta Ripley' : null,
      cardKey: cardPrice && cardPrice < price ? 'ripley' : null,
      promoText: cardPrice && cardPrice < price ? 'Exclusivo Tarjeta Ripley' : null,
      effectivePrice,
      discountPct,
      isRefurbished: isRefurbishedTitle(item.name || ''),
      sellerName: isMarketplace ? sellerName : null,
      isMarketplace,
      available: item.inStock !== false,
      ean: null,
      image: item.primaryImage || item.images?.[0] || null,
      url: slugUrl,
      matchedBy
    });
  }

  return mapped;
}

function pickFalabellaPrices(prices) {
  if (!Array.isArray(prices)) return { price: null, listPrice: null, cardPrice: null };
  let internet = null;
  let normal = null;
  let cmr = null;

  for (const entry of prices) {
    const val = parsePriceNumber(Array.isArray(entry?.price) ? entry.price[0] : entry?.price);
    if (!val) continue;
    if (entry.type === 'cmrPrice') cmr = val;
    else if (entry.type === 'internetPrice' || entry.type === 'eventPrice') internet = val;
    else if (entry.type === 'normalPrice' || entry.crossed) normal = val;
    else if (!internet) internet = val;
  }

  const price = internet || normal || cmr;
  const listPrice = normal && price && normal > price ? normal : null;
  const cardPrice = cmr && price && cmr < price ? cmr : null;
  return { price, listPrice, cardPrice };
}

export function parseFalabellaNextData(nextData, store) {
  const results = nextData?.props?.pageProps?.results;
  if (!Array.isArray(results) || results.length === 0) return [];

  const mapped = [];
  for (const item of results) {
    const { price, listPrice, cardPrice } = pickFalabellaPrices(item?.prices);
    if (!price) continue;

    const effectivePrice = cardPrice || price;
    const discountPct = listPrice && listPrice > effectivePrice
      ? Math.round(((listPrice - effectivePrice) / listPrice) * 100)
      : 0;

    const sellerName = item.sellerName || null;
    const isMarketplace = !isOfficialSeller(sellerName, store.name);

    mapped.push({
      storeId: store.id,
      storeName: store.name,
      storeBadge: store.badge,
      storeColor: store.color,
      title: item.displayName || '',
      brand: item.brand || '',
      price,
      listPrice,
      cardPrice,
      cardLabel: cardPrice ? 'Tarjeta CMR' : null,
      cardKey: cardPrice ? 'cmr' : null,
      promoText: cardPrice ? 'Precio con Tarjeta CMR' : null,
      effectivePrice,
      discountPct,
      isRefurbished: isRefurbishedTitle(item.displayName || ''),
      sellerName: isMarketplace ? sellerName : null,
      isMarketplace,
      available: item?.availability?.homeDelivery !== false,
      ean: null,
      image: item.mediaUrls?.[0] || null,
      url: item.url || store.searchUrl(item.displayName || ''),
      matchedBy: 'text'
    });
  }

  return mapped;
}

export function pickBestOfferPerStore(offers, query) {
  const grouped = new Map();

  for (const offer of offers) {
    const isExact = offer.matchedBy === 'ean';
    if (!isExact && isAccessoryMismatch(query, offer.title)) continue;

    const relevance = isExact ? 1 : scoreTitleRelevance(query, offer.title);
    if (!isExact && relevance < 0.4) continue;

    const candidate = {
      ...offer,
      relevance: Number(relevance.toFixed(2)),
      unitPriceLabel: computeUnitPriceLabel(offer.effectivePrice ?? offer.price, offer.title)
    };

    const list = grouped.get(offer.storeId) || [];
    list.push(candidate);
    grouped.set(offer.storeId, list);
  }

  const winners = [];
  for (const list of grouped.values()) {
    list.sort((a, b) => {
      if (a.available !== b.available) return a.available ? -1 : 1;
      if (Math.abs(a.relevance - b.relevance) > 0.15) return b.relevance - a.relevance;
      return a.price - b.price;
    });

    const [best, ...rest] = list;
    const seenUrls = new Set([best.url]);
    const alternatives = [];
    for (const alt of rest) {
      if (seenUrls.has(alt.url)) continue;
      seenUrls.add(alt.url);
      alternatives.push({
        title: alt.title,
        price: alt.price,
        listPrice: alt.listPrice,
        discountPct: alt.discountPct,
        cardPrice: alt.cardPrice,
        cardLabel: alt.cardLabel,
        unitPriceLabel: alt.unitPriceLabel,
        available: alt.available,
        isRefurbished: alt.isRefurbished,
        isMarketplace: alt.isMarketplace,
        sellerName: alt.sellerName,
        image: alt.image || null,
        url: alt.url
      });
      if (alternatives.length >= 4) break;
    }

    winners.push({ ...best, alternatives });
  }

  // Filter extreme low-price outliers (< 25% of median) when we have >= 3 stores
  const filtered = filterPriceOutliers(winners);

  return filtered.sort((a, b) => {
    if (a.available !== b.available) return a.available ? -1 : 1;
    return a.price - b.price;
  });
}

function filterPriceOutliers(offers) {
  if (offers.length < 3) return offers;
  const prices = offers.map((o) => o.price).sort((a, b) => a - b);
  const median = prices[Math.floor(prices.length / 2)];
  // Only drop extreme catalog/accessory outliers on high-ticket items (e.g. S/ 29 case vs S/ 3000 phone),
  // never legitimate supermarket unit prices when other stores return multi-packs.
  if (median < 150) return offers;
  const floor = median * 0.15;
  const kept = offers.filter((o) => o.matchedBy === 'ean' || o.price >= floor);
  return kept.length > 0 ? kept : offers;
}

export function buildComparisonSummary(offers) {
  if (!Array.isArray(offers) || offers.length === 0) {
    return {
      bestPrice: null,
      bestCardPrice: null,
      highestPrice: null,
      avgPrice: null,
      maxSavings: 0,
      maxCardSavings: 0,
      savingsPct: 0,
      storeCount: 0,
      bestStoreName: null,
      bestCardStoreName: null,
      bestCardLabel: null,
      verdictText: 'No encontramos coincidencias exactas en las tiendas consultadas.'
    };
  }

  const availableOffers = offers.filter((o) => o.available);
  const pool = availableOffers.length > 0 ? availableOffers : offers;

  const sortedByNormal = [...pool].sort((a, b) => a.price - b.price);
  const sortedByEffective = [...pool].sort(
    (a, b) => (a.effectivePrice ?? a.price) - (b.effectivePrice ?? b.price)
  );

  const bestNormal = sortedByNormal[0];
  const bestEffective = sortedByEffective[0];
  const highestPrice = Math.max(...pool.map((o) => o.price));
  const avgPrice = Number((pool.reduce((acc, o) => acc + o.price, 0) / pool.length).toFixed(2));
  const maxSavings = Number((highestPrice - bestNormal.price).toFixed(2));
  const bestEffVal = bestEffective.effectivePrice ?? bestEffective.price;
  const maxCardSavings = Number((highestPrice - bestEffVal).toFixed(2));
  const savingsPct = highestPrice > 0 ? Math.round((maxCardSavings / highestPrice) * 100) : 0;

  let verdictText = `Mejor precio normal en ${bestNormal.storeName} (S/ ${bestNormal.price.toFixed(2)}).`;
  if (bestEffective.cardPrice && bestEffective.cardPrice < bestNormal.price) {
    verdictText = `¡Más barato con ${bestEffective.cardLabel} en ${bestEffective.storeName} (S/ ${bestEffective.cardPrice.toFixed(2)})! Ahorras hasta S/ ${maxCardSavings.toFixed(2)}.`;
  } else if (maxSavings > 0 && pool.length > 1) {
    verdictText = `Gana ${bestNormal.storeName} a S/ ${bestNormal.price.toFixed(2)} — ahorras S/ ${maxSavings.toFixed(2)} (${savingsPct}%) vs la tienda más cara.`;
  }

  return {
    bestPrice: bestNormal.price,
    bestCardPrice: bestEffective.cardPrice ? bestEffective.cardPrice : null,
    highestPrice,
    avgPrice,
    maxSavings,
    maxCardSavings,
    savingsPct,
    storeCount: offers.length,
    bestStoreName: bestNormal.storeName,
    bestCardStoreName: bestEffective.cardPrice ? bestEffective.storeName : null,
    bestCardLabel: bestEffective.cardPrice ? bestEffective.cardLabel : null,
    verdictText
  };
}
