import { useEffect } from 'react';
import { Check, ExternalLink, Scale, Star, Trash2, X } from 'lucide-react';
import { playClose } from '../utils/feedbackSound.js';

export default function CompareTableSheet({
  items,
  open,
  isItemSaved,
  onToggleSaveItem,
  onClose,
  onRemoveItem,
  onClearAll
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        playClose();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !Array.isArray(items) || items.length === 0) return null;

  const pair = items;
  const effectivePrices = pair.map((p) => (p.cardApplied && p.cardPrice ? p.cardPrice : p.price));
  const minPrice = Math.min(...effectivePrices);
  const maxPrice = Math.max(...effectivePrices);
  const diff = Number((maxPrice - minPrice).toFixed(2));
  const savingsPct = maxPrice > 0 ? Math.round((diff / maxPrice) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Comparativa A vs B"
      onClick={() => {
        playClose();
        onClose();
      }}
    >
      <div
        className="ios-card w-full sm:max-w-2xl max-h-[90dvh] rounded-b-none sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-4 pt-3 pb-2.5 border-b space-y-2" style={{ borderColor: 'var(--ios-separator)' }}>
          <div className="w-10 h-1 rounded-full mx-auto bg-neutral-400/40 sm:hidden" />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale className="w-4 h-4" style={{ color: 'var(--ios-tint)' }} />
              <h2 className="text-sm font-bold">Comparativa ({pair.length})</h2>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playClose();
                  onClearAll();
                }}
                className="ios-btn-secondary px-2.5 py-1 text-xs"
              >
                Limpiar
              </button>
              <button
                type="button"
                onClick={() => {
                  playClose();
                  onClose();
                }}
                className="p-2 rounded-full ios-btn-secondary"
                aria-label="Cerrar comparativa"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {pair.length >= 2 && diff > 0 && (
            <p
              className="text-xs font-semibold px-3 py-2 rounded-xl"
              style={{ backgroundColor: 'var(--ios-green-soft)', color: 'var(--ios-green)' }}
            >
              Ahorras S/ {diff.toFixed(2)} ({savingsPct}%) eligiendo la opción más barata. Toca <strong>Elegir y guardar</strong> en tu favorita.
            </p>
          )}

          {pair.length === 1 && (
            <p className="text-xs px-3 py-2 rounded-xl" style={{ backgroundColor: 'var(--ios-fill)', color: 'var(--ios-secondary)' }}>
              Toca la balanza en otro producto para compararlos lado a lado.
            </p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-2 gap-3 items-start">
            {pair.map((item, idx) => {
              const eff = effectivePrices[idx];
              const isCheapest = pair.length >= 2 && eff === minPrice;
              const gap = Number((eff - minPrice).toFixed(2));
              const saved = isItemSaved ? isItemSaved(item) : false;

              return (
                <div
                  key={item.compareId}
                  className="rounded-2xl border p-3 flex flex-col justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--ios-bg)',
                    borderColor: isCheapest ? 'var(--ios-green)' : 'var(--ios-separator)'
                  }}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="px-2 py-0.5 rounded-md text-[11px] font-bold text-white truncate"
                        style={{ backgroundColor: item.storeColor || 'var(--ios-tint)' }}
                      >
                        {item.storeName || 'Tienda'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.compareId)}
                        className="p-1 opacity-65 hover:opacity-100"
                        aria-label="Quitar de comparativa"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div
                      className="w-full h-36 rounded-xl bg-white p-2 border flex items-center justify-center"
                      style={{ borderColor: 'var(--ios-separator)' }}
                    >
                      {item.image ? (
                        <img src={item.image} alt={item.title} className="max-h-full max-w-full object-contain" />
                      ) : (
                        <span className="text-xs font-bold text-neutral-400">{item.storeBadge || 'IMG'}</span>
                      )}
                    </div>

                    <h3 className="text-xs font-semibold leading-snug line-clamp-3">{item.title}</h3>
                  </div>

                  <div className="space-y-2.5 pt-2.5 border-t" style={{ borderColor: 'var(--ios-separator)' }}>
                    <div className="space-y-0.5">
                      {isCheapest && (
                        <span
                          className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold mb-1"
                          style={{ backgroundColor: 'var(--ios-green-soft)', color: 'var(--ios-green)' }}
                        >
                          Mejor precio
                        </span>
                      )}
                      <div
                        className="text-xl font-bold font-mono tabular-nums leading-none"
                        style={isCheapest ? { color: 'var(--ios-green)' } : undefined}
                      >
                        S/ {eff.toFixed(2)}
                      </div>
                      {item.listPrice && (
                        <div className="text-[11px] font-mono line-through" style={{ color: 'var(--ios-tertiary)' }}>
                          S/ {item.listPrice.toFixed(2)}
                        </div>
                      )}
                      {item.cardPrice && (
                        <div className="text-[11px] font-semibold" style={{ color: 'var(--ios-tint)' }}>
                          {item.cardLabel}: S/ {item.cardPrice.toFixed(2)}
                        </div>
                      )}
                      {gap > 0 && (
                        <div className="text-[11px] font-mono" style={{ color: 'var(--ios-secondary)' }}>
                          +S/ {gap.toFixed(2)} más caro
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 text-[11px]" style={{ color: 'var(--ios-secondary)' }}>
                      {item.unitPriceLabel && <div className="font-mono">{item.unitPriceLabel}</div>}
                      <div>
                        {item.isRefurbished ? 'Reacondicionado' : 'Nuevo'}
                        {item.isMarketplace && item.sellerName ? ` · ${item.sellerName}` : ' · Oficial'}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onToggleSaveItem?.(item, Boolean(item.cardApplied))}
                        className="w-full py-2 px-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                        style={
                          saved
                            ? { backgroundColor: 'var(--ios-green-soft)', color: 'var(--ios-green)' }
                            : { backgroundColor: 'var(--ios-tint)', color: '#ffffff' }
                        }
                      >
                        {saved ? <Check className="w-3.5 h-3.5" /> : <Star className="w-3.5 h-3.5" />}
                        <span>{saved ? 'Guardado' : 'Elegir y guardar'}</span>
                      </button>

                      {item.url && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ios-btn-secondary w-full py-1.5 text-[11px] inline-flex items-center justify-center gap-1"
                        >
                          <span>Ver en tienda</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
