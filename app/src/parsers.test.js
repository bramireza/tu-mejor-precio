import { describe, expect, it } from 'vitest';
import {
  VTEX_STORES,
  filterStoresByScope,
  normalizeHistoryKey,
  updatePriceHistoryRecord,
  isBarcodeQuery,
  isAccessoryMismatch,
  isRefurbishedTitle,
  detectCardKey,
  computeDealSignal,
  extractMeasurement,
  computeUnitPriceLabel,
  extractDuckDuckGoTitle,
  parseVtexProducts,
  parseRipleyNextData,
  parseFalabellaNextData,
  pickBestOfferPerStore,
  buildComparisonSummary
} from '../../functions/api/_parsers.js';

describe('isBarcodeQuery', () => {
  it('detects 8 to 14 digit barcodes', () => {
    expect(isBarcodeQuery('7750182001234')).toBe(true);
    expect(isBarcodeQuery(' 7501055311453 ')).toBe(true);
    expect(isBarcodeQuery('coca cola')).toBe(false);
    expect(isBarcodeQuery('123')).toBe(false);
  });
});

describe('parseVtexProducts', () => {
  const store = { id: 'plazavea', name: 'Plaza Vea', domain: 'www.plazavea.com.pe', badge: 'PV', color: '#E30613' };

  it('extracts normal price and card promotion teaser', () => {
    const sample = [
      {
        productName: 'Gaseosa Coca Cola 2.25L',
        brand: 'Coca Cola',
        linkText: 'gaseosa-coca-cola',
        items: [
          {
            ean: '7750182001234',
            images: [{ imageUrl: 'https://img.example.com/coca.jpg' }],
            sellers: [
              {
                commertialOffer: {
                  Price: 10,
                  ListPrice: 12,
                  IsAvailable: true,
                  AvailableQuantity: 5,
                  PromotionTeasers: [
                    {
                      Name: '20% dscto Tarjeta oh!',
                      Effects: { Parameters: [{ Name: 'PercentualDiscount', Value: '20' }] }
                    }
                  ]
                }
              }
            ]
          }
        ]
      }
    ];

    const parsed = parseVtexProducts(sample, store, 'ean');
    expect(parsed).toHaveLength(1);
    expect(parsed[0].price).toBe(10);
    expect(parsed[0].cardPrice).toBe(8);
    expect(parsed[0].cardLabel).toBe('20% dscto Tarjeta oh!');
    expect(parsed[0].effectivePrice).toBe(8);
    expect(parsed[0].discountPct).toBe(33);
  });
});

describe('parseRipleyNextData', () => {
  const ripleyStore = { id: 'ripley', name: 'Ripley', badge: 'RP', color: '#6B2D8B' };

  it('extracts Ripley normal and Tarjeta Ripley prices', () => {
    const nextData = {
      props: {
        pageProps: {
          findabilityProps: {
            data: {
              products: [
                {
                  sku: '2032359639783',
                  name: 'Lego Formula 1',
                  brand: 'LEGO',
                  priceNumber: 129.9,
                  masterPriceNumber: 159.9,
                  ripleyPriceNumber: 99.9,
                  inStock: true,
                  primaryImage: 'https://rimage.ripley.com.pe/sample.webp'
                }
              ]
            }
          }
        }
      }
    };

    const parsed = parseRipleyNextData(nextData, ripleyStore, 'lego');
    expect(parsed).toHaveLength(1);
    expect(parsed[0].price).toBe(129.9);
    expect(parsed[0].cardPrice).toBe(99.9);
    expect(parsed[0].cardLabel).toBe('Tarjeta Ripley');
  });

  it('extracts Ripley PDP product when SKU redirects to product detail', () => {
    const pdpNextData = {
      props: {
        pageProps: {
          canonicalSlug: 'muneca-cry-babies-loving-care-minnie-2032354082331p',
          detailProps: {
            data: {
              product: {
                sku: '2032354082331',
                name: 'MUÑECA CRY BABIES LOVING CARE MINNIE',
                brand: 'CRY BABIES',
                fullImage: 'https://rimage.ripley.com.pe/sample.webp',
                parentpricestock: {
                  price: {
                    master: { valueNumber: 209.9 },
                    sale: { valueNumber: 79.9 },
                    ripley: { valueNumber: 71.9 }
                  }
                }
              }
            }
          }
        }
      }
    };

    const parsed = parseRipleyNextData(pdpNextData, ripleyStore, '2032354082331', 'ean');
    expect(parsed).toHaveLength(1);
    expect(parsed[0].price).toBe(79.9);
    expect(parsed[0].listPrice).toBe(209.9);
    expect(parsed[0].cardPrice).toBe(71.9);
    expect(parsed[0].matchedBy).toBe('ean');
  });
});

describe('extractDuckDuckGoTitle', () => {
  it('cleans store suffixes from barcode lookup titles', () => {
    const html = '<a class="result__a">Cry babies my first step - Galiani Store</a>';
    expect(extractDuckDuckGoTitle(html)).toBe('Cry babies my first step');
  });
});

describe('parseFalabellaNextData', () => {
  const falabellaStore = {
    id: 'falabella',
    name: 'Falabella',
    badge: 'FB',
    color: '#AAD500',
    searchUrl: (q) => `https://www.falabella.com.pe/falabella-pe/search?Ntt=${q}`
  };

  it('extracts internet, normal, and CMR card prices', () => {
    const nextData = {
      props: {
        pageProps: {
          results: [
            {
              displayName: 'Lego Avengers Tower',
              brand: 'LEGO',
              url: 'https://www.falabella.com.pe/falabella-pe/product/80230612',
              mediaUrls: ['https://media.falabella.com.pe/sample'],
              prices: [
                { type: 'normalPrice', price: ['899'], crossed: true },
                { type: 'internetPrice', price: ['799'], crossed: false },
                { type: 'cmrPrice', price: ['749'], crossed: false }
              ]
            }
          ]
        }
      }
    };

    const parsed = parseFalabellaNextData(nextData, falabellaStore);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].price).toBe(799);
    expect(parsed[0].listPrice).toBe(899);
    expect(parsed[0].cardPrice).toBe(749);
    expect(parsed[0].cardLabel).toBe('Tarjeta CMR');
  });
});

describe('pickBestOfferPerStore and buildComparisonSummary', () => {
  it('computes best offer, card savings, and verdict text', () => {
    const offers = pickBestOfferPerStore(
      [
        {
          storeId: 'plazavea',
          storeName: 'Plaza Vea',
          title: 'Coca Cola 2.25L',
          price: 11.5,
          cardPrice: null,
          effectivePrice: 11.5,
          available: true,
          matchedBy: 'text'
        },
        {
          storeId: 'tottus',
          storeName: 'Tottus',
          title: 'Coca Cola 2.25L',
          price: 10.9,
          cardPrice: 9.5,
          cardLabel: 'Tarjeta CMR',
          effectivePrice: 9.5,
          available: true,
          matchedBy: 'text'
        }
      ],
      'coca cola 2.25l'
    );

    expect(offers).toHaveLength(2);
    const summary = buildComparisonSummary(offers);
    expect(summary.bestPrice).toBe(10.9);
    expect(summary.bestCardPrice).toBe(9.5);
    expect(summary.maxCardSavings).toBe(2);
    expect(summary.verdictText).toContain('Tarjeta CMR');
  });

  it('filters out accessories, size mismatches, and extreme low-price outliers', () => {
    expect(isAccessoryMismatch('iPhone 15', 'Funda silicona iPhone 15')).toBe(true);
    expect(isAccessoryMismatch('funda iPhone 15', 'Funda silicona iPhone 15')).toBe(false);
    expect(extractMeasurement('Gaseosa Coca Cola 2.25L')?.baseValue).toBe(2.25);
    expect(computeUnitPriceLabel(9, 'Gaseosa Coca Cola 2.25L')).toBe('S/ 4.00 / L');

    const ranked = pickBestOfferPerStore(
      [
        { storeId: 'ripley', storeName: 'Ripley', title: 'Funda silicona iPhone 15', price: 29, available: true, matchedBy: 'text', url: 'https://r/1' },
        { storeId: 'ripley', storeName: 'Ripley', title: 'Apple iPhone 15 128GB', price: 3299, available: true, matchedBy: 'text', url: 'https://r/2' },
        { storeId: 'falabella', storeName: 'Falabella', title: 'Apple iPhone 15 128GB', price: 3199, available: true, matchedBy: 'text', url: 'https://f/1' },
        { storeId: 'tottus', storeName: 'Tottus', title: 'Apple iPhone 15 128GB', price: 3399, available: true, matchedBy: 'text', url: 'https://t/1' },
        { storeId: 'shopstar', storeName: 'Shopstar', title: 'iPhone 15 promo error', price: 99, available: true, matchedBy: 'text', url: 'https://s/1' }
      ],
      'iPhone 15'
    );

    expect(ranked.map((o) => o.storeId)).toEqual(['falabella', 'ripley', 'tottus']);
    expect(ranked[0].price).toBe(3199);

    // Must NOT drop legitimate cheap supermarket unit prices when other stores return pricey packs
    const groceryRanked = pickBestOfferPerStore(
      [
        { storeId: 'metro', storeName: 'Metro', title: 'Leche Gloria 400g', price: 4.2, available: true, matchedBy: 'text', url: 'https://m/1' },
        { storeId: 'plazavea', storeName: 'Plaza Vea', title: 'Leche Gloria 400g Pack x6', price: 25, available: true, matchedBy: 'text', url: 'https://p/1' },
        { storeId: 'shopstar', storeName: 'Shopstar', title: 'Leche Gloria 400g Caja x24', price: 98, available: true, matchedBy: 'text', url: 'https://s/1' }
      ],
      'Leche Gloria'
    );
    expect(groceryRanked[0].storeId).toBe('metro');
    expect(groceryRanked[0].price).toBe(4.2);
  });

  it('detects refurbished items, card keys, and real vs inflated deals', () => {
    expect(isRefurbishedTitle('(REACONDICIONADO) IPHONE 15 128GB')).toBe(true);
    expect(isRefurbishedTitle('Apple iPhone 15 128GB Nuevo')).toBe(false);
    expect(detectCardKey('Tarjeta Ripley', 'ripley')).toBe('ripley');
    expect(detectCardKey('20% dscto Tarjeta oh!', 'plazavea')).toBe('oh');
    expect(computeDealSignal({ price: 75, effectivePrice: 75, discountPct: 40 }, 100, 3)).toBe('real_deal');
    expect(computeDealSignal({ price: 105, effectivePrice: 105, discountPct: 35 }, 100, 3)).toBe('inflated');
  });

  it('filters stores by scope and computes price history deltas', () => {
    const superStores = filterStoresByScope(VTEX_STORES, 'super');
    expect(superStores.every((s) => s.category === 'super')).toBe(true);
    expect(normalizeHistoryKey('Coca Cola 2.25L')).toBe('ph:coca-cola-2-25l');

    const first = updatePriceHistoryRecord(null, 100, 'Ripley', '2026-12-10');
    expect(first.shouldWrite).toBe(true);
    expect(first.insight.pointsCount).toBe(1);

    const second = updatePriceHistoryRecord(first.record, 85, 'Tottus', '2026-12-14');
    expect(second.shouldWrite).toBe(true);
    expect(second.insight.deltaVsPrevious).toBe(-15);
    expect(second.insight.isAllTimeLow).toBe(true);
    expect(second.insight.minPrice).toBe(85);
  });
});
