import { useEffect, useState } from 'react';
import {
  Check,
  CreditCard,
  ExternalLink,
  Scale,
  Search,
  Share2,
  Star,
  Store,
  X
} from 'lucide-react';
import { playClose } from '../utils/feedbackSound.js';

export default function ProductDetailSheet({
  product,
  isSaved,
  inCompare,
  compareCount,
  onClose,
  onSearchModelAcrossStores,
  onToggleCompareItem,
  onOpenCompareTable,
  onToggleSave,
  onShare
}) {
  const [justCopied, setJustCopied] = useState(false);

  useEffect(() => {
    if (!product) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        playClose();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  if (!product) return null;

  const handleShare = async () => {
    const copied = await onShare?.(product, Boolean(product.cardApplied));
    if (copied) {
      setJustCopied(true);
      setTimeout(() => setJustCopied(false), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Detalle del producto"
      onClick={() => {
        playClose();
        onClose();
      }}
    >
      <div
        className="ios-card w-full sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-b-none sm:rounded-3xl p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 rounded-full mx-auto bg-neutral-400/40 sm:hidden" />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {product.storeName && (
              <span
                className="px-2.5 py-0.5 rounded-md text-xs font-bold text-white shrink-0"
                style={{ backgroundColor: product.storeColor || 'var(--ios-tint)' }}
              >
                {product.storeName}
              </span>
            )}
            {product.isRefurbished && (
              <span
                className="px-2 py-0.5 rounded-md text-[11px] font-semibold"
                style={{ backgroundColor: 'var(--ios-fill)', color: 'var(--ios-orange)' }}
              >
                Reacondicionado
              </span>
            )}
            {product.available === false && (
              <span
                className="px-2 py-0.5 rounded-md text-[11px] font-semibold"
                style={{ backgroundColor: 'var(--ios-fill)', color: 'var(--ios-red)' }}
              >
                Sin stock web
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              playClose();
              onClose();
            }}
            className="p-2 rounded-full ios-btn-secondary shrink-0"
            aria-label="Cerrar detalle"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {product.image && (
          <div
            className="w-full h-48 rounded-2xl bg-white border flex items-center justify-center p-3"
            style={{ borderColor: 'var(--ios-separator)' }}
          >
            <img
              src={product.image}
              alt={product.title}
              className="max-h-full max-w-full object-contain"
            />
          </div>
        )}

        <div className="space-y-1.5">
          {product.brand && (
            <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--ios-tertiary)' }}>
              {product.brand}
            </p>
          )}
          <h2 className="text-base font-bold leading-snug">{product.title}</h2>
          {product.isMarketplace && product.sellerName && (
            <p className="text-xs inline-flex items-center gap-1.5" style={{ color: 'var(--ios-secondary)' }}>
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>Vendido por Marketplace: {product.sellerName}</span>
            </p>
          )}
        </div>

        <div className="ios-card p-3.5 space-y-2" style={{ backgroundColor: 'var(--ios-bg)' }}>
          <div className="flex items-baseline gap-2 flex-wrap">
            {Number.isFinite(product.price) && (
              <span className="text-2xl font-bold font-mono tabular-nums">
                S/ {product.price.toFixed(2)}
              </span>
            )}
            {product.listPrice && (
              <span className="text-sm font-mono line-through" style={{ color: 'var(--ios-tertiary)' }}>
                S/ {product.listPrice.toFixed(2)}
              </span>
            )}
            {product.discountPct > 0 && (
              <span className="text-xs font-bold" style={{ color: 'var(--ios-red)' }}>
                -{product.discountPct}%
              </span>
            )}
          </div>

          {product.unitPriceLabel && (
            <p className="text-xs font-mono" style={{ color: 'var(--ios-secondary)' }}>
              Precio unitario: {product.unitPriceLabel}
            </p>
          )}

          {product.cardPrice && (
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold"
              style={{ backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' }}
            >
              <CreditCard className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono tabular-nums">
                {product.cardLabel}: S/ {product.cardPrice.toFixed(2)}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-2.5">
          {product.url && (
            <a
              href={product.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ios-btn-primary w-full py-2.5 text-sm inline-flex items-center justify-center gap-2"
            >
              <span>Ver en {product.storeName || 'tienda'}</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          )}

          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => onSearchModelAcrossStores?.(product)}
              className="ios-btn-secondary py-2 px-1 flex flex-col items-center justify-center gap-1 text-[11px]"
              title="Buscar este modelo en otras tiendas"
            >
              <Search className="w-4 h-4" />
              <span>Tiendas</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (inCompare && compareCount >= 2) {
                  onOpenCompareTable?.();
                } else {
                  onToggleCompareItem?.(product);
                }
              }}
              className="ios-btn-secondary py-2 px-1 flex flex-col items-center justify-center gap-1 text-[11px]"
              style={inCompare ? { backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' } : undefined}
              title={inCompare ? 'En comparativa A vs B' : 'Agregar a comparativa A vs B'}
            >
              <Scale className="w-4 h-4" />
              <span>{inCompare && compareCount >= 2 ? `Ver (${compareCount})` : 'Comparar'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave?.(product, Boolean(product.cardApplied))}
              className="ios-btn-secondary py-2 px-1 flex flex-col items-center justify-center gap-1 text-[11px]"
              style={isSaved ? { backgroundColor: 'var(--ios-tint-soft)', color: '#f59e0b' } : undefined}
            >
              <Star className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
              <span>{isSaved ? 'Guardado' : 'Guardar'}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="ios-btn-secondary py-2 px-1 flex flex-col items-center justify-center gap-1 text-[11px]"
              style={justCopied ? { backgroundColor: 'var(--ios-green-soft)', color: 'var(--ios-green)' } : undefined}
            >
              {justCopied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              <span>{justCopied ? 'Copiado' : 'Compartir'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
