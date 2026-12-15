import {
  VTEX_STORES,
  NEXT_STORES,
  extractNextData,
  parseVtexProducts,
  parseRipleyNextData,
  parsePriceNumber
} from './_parsers.js';

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 Chrome/131.0.0.0',
  'Accept-Language': 'es-PE,es;q=0.9,en;q=0.8'
};

function findVtexStoreByHost(hostname) {
  const host = hostname.toLowerCase();
  return VTEX_STORES.find((s) => host === s.domain || host.endsWith(`.${s.domain.replace(/^www\./, '')}`)) || null;
}

function findNextStoreByHost(hostname) {
  const host = hostname.toLowerCase();
  if (host.includes('ripley.com.pe')) return NEXT_STORES.find((s) => s.id === 'ripley');
  if (host.includes('falabella.com.pe')) return NEXT_STORES.find((s) => s.id === 'falabella');
  if (host.includes('tottus.com.pe')) return NEXT_STORES.find((s) => s.id === 'tottus');
  if (host.includes('sodimac.com.pe')) return NEXT_STORES.find((s) => s.id === 'sodimac');
  return null;
}

function extractFalabellaPdpPrice(html, nextData) {
  const productData = nextData?.props?.pageProps?.productData;
  const prices = productData?.variants?.[0]?.prices || productData?.prices || [];
  let internet = null;
  let normal = null;
  let cmr = null;

  if (Array.isArray(prices)) {
    for (const entry of prices) {
      const val = parsePriceNumber(Array.isArray(entry?.price) ? entry.price[0] : entry?.price);
      if (!val) continue;
      if (entry.type === 'cmrPrice') cmr = val;
      else if (entry.type === 'internetPrice' || entry.type === 'eventPrice') internet = val;
      else if (entry.type === 'normalPrice' || entry.crossed) normal = val;
      else if (!internet) internet = val;
    }
  }

  let price = internet || normal || cmr;
  if (!price) {
    const ldMatch = html.match(/"price"\s*:\s*"?(\d+(?:[.,]\d+)?)"?/);
    if (ldMatch) price = parsePriceNumber(ldMatch[1]);
  }
  const cardPrice = cmr && price && cmr < price ? cmr : null;
  return { price, cardPrice, cardLabel: cardPrice ? 'Tarjeta CMR' : null };
}

export async function onRequestGet(context) {
  const reqUrl = new URL(context.request.url);
  const rawTarget = (reqUrl.searchParams.get('url') || '').trim();

  let target;
  try {
    target = new URL(rawTarget);
  } catch {
    return Response.json({ error: 'URL inválida.' }, { status: 400 });
  }

  if (target.protocol !== 'https:') {
    return Response.json({ error: 'Solo se permiten URLs HTTPS.' }, { status: 400 });
  }

  const vtexStore = findVtexStoreByHost(target.hostname);
  if (vtexStore) {
    try {
      const apiUrl = `https://${vtexStore.domain}/api/catalog_system/pub/products/search${target.pathname}`;
      const res = await fetch(apiUrl, {
        headers: { ...BROWSER_HEADERS, Accept: 'application/json' },
        signal: AbortSignal.timeout(5500)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const parsed = parseVtexProducts(data, vtexStore, 'ean');
      if (parsed.length === 0) {
        return Response.json({ error: 'Producto no encontrado en la tienda.' }, { status: 404 });
      }
      const item = parsed[0];
      return Response.json({
        storeId: item.storeId,
        storeName: item.storeName,
        price: item.price,
        cardPrice: item.cardPrice,
        cardLabel: item.cardLabel,
        available: item.available
      });
    } catch {
      return Response.json({ error: 'No se pudo consultar el producto.' }, { status: 502 });
    }
  }

  const nextStore = findNextStoreByHost(target.hostname);
  if (!nextStore) {
    return Response.json({ error: 'Tienda no soportada para verificación directa.' }, { status: 400 });
  }

  try {
    const res = await fetch(target.toString(), {
      headers: { ...BROWSER_HEADERS, Accept: 'text/html' },
      signal: AbortSignal.timeout(6500)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    const nextData = extractNextData(html);

    if (nextStore.type === 'ripley') {
      const parsed = parseRipleyNextData(nextData, nextStore, '', 'ean');
      if (parsed.length === 0) {
        return Response.json({ error: 'Producto no encontrado en Ripley.' }, { status: 404 });
      }
      const item = parsed[0];
      return Response.json({
        storeId: item.storeId,
        storeName: item.storeName,
        price: item.price,
        cardPrice: item.cardPrice,
        cardLabel: item.cardLabel,
        available: item.available
      });
    }

    const { price, cardPrice, cardLabel } = extractFalabellaPdpPrice(html, nextData);
    if (!price) {
      return Response.json({ error: 'No se pudo leer el precio actual.' }, { status: 404 });
    }
    return Response.json({
      storeId: nextStore.id,
      storeName: nextStore.name,
      price,
      cardPrice,
      cardLabel,
      available: true
    });
  } catch {
    return Response.json({ error: 'No se pudo consultar el enlace guardado.' }, { status: 502 });
  }
}
