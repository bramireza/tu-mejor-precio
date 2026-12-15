import { useState } from 'react';
import { Bookmark, CheckCircle2, Share2, Tag, TrendingDown } from 'lucide-react';

export default function ComparisonFeedback({
  summary,
  priceHistory,
  resolvedQuery,
  barcode,
  bestDisplayPrice,
  inStorePrice,
  onInStorePriceChange,
  isSaved,
  onToggleSave,
  onShare,
  copiedToast
}) {
  const [showShelfCompare, setShowShelfCompare] = useState(Boolean(inStorePrice));

  if (!summary || summary.storeCount === 0) {
    return (
      <div className="ios-card p-3 space-y-1">
        <p className="text-xs font-semibold">No hay tiendas con estos filtros</p>
        <p className="text-[11px]" style={{ color: 'var(--ios-secondary)' }}>
          Desactiva algún filtro o usa los enlaces web directos de abajo.
        </p>
      </div>
    );
  }

  const parsedShelf = Number.parseFloat(String(inStorePrice || '').replace(',', '.'));
  const hasShelf = Number.isFinite(parsedShelf) && parsedShelf > 0 && bestDisplayPrice > 0;
  const shelfDiff = hasShelf ? Number((parsedShelf - bestDisplayPrice).toFixed(2)) : 0;

  return (
    <div className="ios-card p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--ios-green)' }} />
          <div className="min-w-0">
            <h2 className="text-xs font-semibold leading-snug">{summary.verdictText}</h2>
            {barcode && (
              <p className="text-[10px] font-mono truncate" style={{ color: 'var(--ios-tertiary)' }}>
                {barcode} → {resolvedQuery}
              </p>
            )}
            {priceHistory && priceHistory.pointsCount >= 2 && (
              <p
                className="text-[11px] font-medium inline-flex items-center gap-1"
                style={{ color: priceHistory.deltaVsPrevious <= 0 ? 'var(--ios-green)' : 'var(--ios-secondary)' }}
              >
                <TrendingDown className="w-3 h-3 shrink-0" />
                <span>
                  {priceHistory.deltaVsPrevious < 0
                    ? `Bajó S/ ${Math.abs(priceHistory.deltaVsPrevious).toFixed(2)} · `
                    : priceHistory.deltaVsPrevious > 0
                      ? `Subió S/ ${priceHistory.deltaVsPrevious.toFixed(2)} · `
                      : ''}
                  Mín: S/ {priceHistory.minPrice.toFixed(2)}
                </span>
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1.5 border-t text-[11px]" style={{ borderColor: 'var(--ios-separator)' }}>
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span>
            <span style={{ color: 'var(--ios-tertiary)' }}>Min </span>
            <strong style={{ color: 'var(--ios-green)' }}>S/{bestDisplayPrice.toFixed(2)}</strong>
          </span>
          <span>
            <span style={{ color: 'var(--ios-tertiary)' }}>Prom </span>
            <strong>S/{summary.avgPrice?.toFixed(2)}</strong>
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowShelfCompare((v) => !v)}
            className="ios-btn-secondary px-2 py-1 text-[11px] inline-flex items-center gap-1"
            style={showShelfCompare ? { backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' } : undefined}
          >
            <Tag className="w-3 h-3" />
            <span>Tienda</span>
          </button>
          <button
            type="button"
            onClick={onToggleSave}
            className="ios-btn-secondary p-1.5"
            style={isSaved ? { backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' } : undefined}
            aria-label={isSaved ? 'Quitar búsqueda guardada' : 'Guardar búsqueda'}
            title={isSaved ? 'Guardado' : 'Guardar búsqueda'}
          >
            <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={onShare}
            className="ios-btn-secondary p-1.5"
            style={copiedToast ? { backgroundColor: 'var(--ios-green-soft)', color: 'var(--ios-green)' } : undefined}
            aria-label="Compartir comparativa"
            title={copiedToast ? 'Copiado' : 'Compartir'}
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showShelfCompare && (
        <div className="pt-2 border-t space-y-1.5" style={{ borderColor: 'var(--ios-separator)' }}>
          <div className="flex items-center gap-2">
            <label htmlFor="shelf-price-input" className="text-[11px] font-medium shrink-0" style={{ color: 'var(--ios-secondary)' }}>
              Precio en etiqueta:
            </label>
            <div className="relative flex-1">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono" style={{ color: 'var(--ios-tertiary)' }}>
                S/
              </span>
              <input
                id="shelf-price-input"
                type="text"
                inputMode="decimal"
                value={inStorePrice}
                onChange={(e) => onInStorePriceChange(e.target.value)}
                placeholder="Ej: 169.90"
                className="ios-input w-full pl-7 pr-2.5 py-1 text-xs font-mono"
              />
            </div>
          </div>

          {hasShelf && (
            <p
              className="text-xs font-semibold px-2.5 py-1.5 rounded-xl"
              style={
                shelfDiff > 0
                  ? { backgroundColor: 'var(--ios-green-soft)', color: 'var(--ios-green)' }
                  : { backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' }
              }
            >
              {shelfDiff > 0
                ? `Ahorras S/ ${shelfDiff.toFixed(2)} comprando online o con retiro en tienda.`
                : shelfDiff === 0
                  ? 'Mismo precio que en tienda física.'
                  : `En tienda está S/ ${Math.abs(shelfDiff).toFixed(2)} más barato.`}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
