import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, CreditCard, ExternalLink, Scale, Share2, Star } from 'lucide-react';

function ActionIcons({ isSaved, inCompare, justCopied, onToggleCompare, onSave, onShare }) {
  return (
    <div className="flex items-center gap-0.5 shrink-0 -mr-1">
      <button
        type="button"
        onClick={onToggleCompare}
        className="p-1.5 rounded-lg transition-colors"
        style={
          inCompare
            ? { backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' }
            : { color: 'var(--ios-tertiary)' }
        }
        aria-label={inCompare ? 'Quitar de comparativa' : 'Agregar a comparativa A vs B'}
        title={inCompare ? 'En comparativa' : 'Comparar A vs B'}
      >
        <Scale className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={onSave}
        className="p-1.5 rounded-lg transition-colors"
        style={{ color: isSaved ? '#f59e0b' : 'var(--ios-tertiary)' }}
        aria-label={isSaved ? 'Quitar de guardados' : 'Guardar producto'}
        title={isSaved ? 'Guardado' : 'Guardar'}
      >
        <Star className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
      </button>
      <button
        type="button"
        onClick={onShare}
        className="p-1.5 rounded-lg transition-colors"
        style={{ color: justCopied ? 'var(--ios-green)' : 'var(--ios-tertiary)' }}
        aria-label="Compartir producto"
        title={justCopied ? 'Enlace copiado' : 'Compartir'}
      >
        {justCopied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
      </button>
    </div>
  );
}

function buildMetaLine(item) {
  const parts = [];
  if (item.unitPriceLabel) parts.push(item.unitPriceLabel);
  if (item.isRefurbished) parts.push('Reacondicionado');
  if (item.isMarketplace && item.sellerName) parts.push(`Vende ${item.sellerName}`);
  return parts.join(' · ');
}

export default function OfferCard({
  offer,
  cardApplied,
  bestDisplayPrice,
  storeCount,
  dealSignal,
  isSaved,
  inCompare,
  isFocused,
  isOfferSaved,
  isOfferInCompare,
  onSelectOffer,
  onToggleCompareOffer,
  onToggleSaveOffer,
  onShareOffer
}) {
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [copiedId, setCopiedId] = useState('');
  const displayPrice = cardApplied && offer.cardPrice ? offer.cardPrice : offer.price;
  const diff = Number((displayPrice - bestDisplayPrice).toFixed(2));
  const isWinner = storeCount > 1 && diff <= 0 && offer.available;
  const alternatives = Array.isArray(offer.alternatives) ? offer.alternatives : [];

  let primaryTag = null;
  if (isFocused) {
    primaryTag = { label: 'Tu guardado', bg: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' };
  } else if (isWinner) {
    primaryTag = { label: 'Más barato', bg: 'var(--ios-green-soft)', color: 'var(--ios-green)' };
  } else if (!offer.available) {
    primaryTag = { label: 'Sin stock', bg: 'var(--ios-fill)', color: 'var(--ios-red)' };
  } else if (dealSignal === 'real_deal') {
    primaryTag = { label: 'Buena oferta', bg: 'var(--ios-green-soft)', color: 'var(--ios-green)' };
  } else if (dealSignal === 'inflated') {
    primaryTag = { label: 'Precio promedio', bg: 'var(--ios-fill)', color: 'var(--ios-orange)' };
  }

  const metaLine = buildMetaLine(offer);

  const handleShare = async (item, key) => {
    const copied = await onShareOffer?.(item, cardApplied);
    if (copied) {
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? '' : prev)), 1800);
    }
  };

  return (
    <article
      className="ios-card p-3 space-y-2.5 ios-offer-enter"
      style={
        isFocused
          ? { borderColor: 'var(--ios-tint)', boxShadow: '0 0 0 1px var(--ios-tint-soft)' }
          : undefined
      }
    >
      {/* Primary store offer */}
      <div className="flex gap-3 items-stretch">
        <button
          type="button"
          onClick={() => onSelectOffer?.(offer)}
          className="w-24 h-24 rounded-xl overflow-hidden bg-white shrink-0 border flex items-center justify-center self-center"
          style={{ borderColor: 'var(--ios-separator)' }}
          aria-label={`Ver detalle de ${offer.title}`}
        >
          {offer.image ? (
            <img
              src={offer.image}
              alt={offer.title}
              loading="lazy"
              className="w-full h-full object-contain p-1.5"
            />
          ) : (
            <span className="text-sm font-bold text-neutral-400">{offer.storeBadge}</span>
          )}
        </button>

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="px-2 py-0.5 rounded-md text-[10px] font-bold text-white shrink-0"
                  style={{ backgroundColor: offer.storeColor }}
                >
                  {offer.storeName}
                </span>
                {primaryTag && (
                  <span
                    className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold truncate"
                    style={{ backgroundColor: primaryTag.bg, color: primaryTag.color }}
                  >
                    {primaryTag.label}
                  </span>
                )}
              </div>

              <ActionIcons
                isSaved={isSaved}
                inCompare={inCompare}
                justCopied={copiedId === 'main'}
                onToggleCompare={() => onToggleCompareOffer?.(offer)}
                onSave={() => onToggleSaveOffer?.(offer, cardApplied)}
                onShare={() => handleShare(offer, 'main')}
              />
            </div>

            <button
              type="button"
              onClick={() => onSelectOffer?.(offer)}
              className="text-left block w-full"
            >
              <h3 className="text-[13px] font-medium leading-snug line-clamp-2">{offer.title}</h3>
            </button>

            {metaLine && (
              <p className="text-[11px] truncate" style={{ color: 'var(--ios-secondary)' }}>
                {metaLine}
              </p>
            )}
          </div>

          <div className="flex items-end justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="text-lg font-bold font-mono tabular-nums leading-none">
                  S/ {offer.price.toFixed(2)}
                </span>
                {offer.listPrice && (
                  <span className="text-[11px] font-mono line-through" style={{ color: 'var(--ios-tertiary)' }}>
                    S/ {offer.listPrice.toFixed(2)}
                  </span>
                )}
                {offer.discountPct > 0 && (
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--ios-red)' }}>
                    -{offer.discountPct}%
                  </span>
                )}
                {!isWinner && diff > 0 && (
                  <span className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--ios-secondary)' }}>
                    +S/ {diff.toFixed(2)}
                  </span>
                )}
              </div>

              {offer.cardPrice && (
                <div
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold"
                  style={
                    cardApplied
                      ? { backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' }
                      : { backgroundColor: 'var(--ios-fill)', color: 'var(--ios-secondary)' }
                  }
                >
                  <CreditCard className="w-3 h-3 shrink-0" />
                  <span className="font-mono tabular-nums">
                    {offer.cardLabel}: S/ {offer.cardPrice.toFixed(2)}
                  </span>
                </div>
              )}
            </div>

            <a
              href={offer.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ios-btn-primary px-2.5 py-1.5 text-xs inline-flex items-center gap-1 shrink-0"
            >
              <span>Ver</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Subordinate alternatives using the exact same visual anatomy */}
      {alternatives.length > 0 && (
        <div className="pt-2 border-t" style={{ borderColor: 'var(--ios-separator)' }}>
          <button
            type="button"
            onClick={() => setShowAlternatives((v) => !v)}
            className="text-xs font-semibold inline-flex items-center gap-1"
            style={{ color: 'var(--ios-tint)' }}
          >
            {showAlternatives ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>
              {showAlternatives
                ? `Ocultar opciones de ${offer.storeName}`
                : `Ver ${alternatives.length} ${alternatives.length === 1 ? 'opción más' : 'opciones más'} en ${offer.storeName}`}
            </span>
          </button>

          <div className="ios-accordion" data-open={showAlternatives ? 'true' : 'false'}>
            <div>
              <div className="mt-2 divide-y" style={{ borderColor: 'var(--ios-separator)' }}>
                {alternatives.map((alt) => {
                const altOffer = {
                  ...offer,
                  ...alt,
                  image: alt.image || offer.image,
                  alternatives: []
                };
                const altEffective = cardApplied && alt.cardPrice ? alt.cardPrice : alt.price;
                const altDiff = Number((altEffective - displayPrice).toFixed(2));
                const altMeta = buildMetaLine(altOffer);
                const altSaved = isOfferSaved ? isOfferSaved(altOffer) : false;
                const altInCompare = isOfferInCompare ? isOfferInCompare(altOffer) : false;

                return (
                  <div
                    key={alt.url}
                    className="flex gap-2.5 py-2.5 first:pt-1 last:pb-0 items-stretch"
                    style={{ borderColor: 'var(--ios-separator)' }}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectOffer?.(altOffer)}
                      className="w-14 h-14 rounded-lg overflow-hidden bg-white shrink-0 border flex items-center justify-center self-center"
                      style={{ borderColor: 'var(--ios-separator)' }}
                      aria-label={`Ver detalle de ${alt.title}`}
                    >
                      {altOffer.image ? (
                        <img
                          src={altOffer.image}
                          alt={alt.title}
                          loading="lazy"
                          className="w-full h-full object-contain p-1"
                        />
                      ) : (
                        <span className="text-[10px] font-bold text-neutral-400">{offer.storeBadge}</span>
                      )}
                    </button>

                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
                      <div className="flex items-start justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectOffer?.(altOffer)}
                          className="text-left min-w-0 flex-1 space-y-0.5"
                        >
                          <div className="text-xs font-medium leading-snug line-clamp-2">{alt.title}</div>
                          {altMeta && (
                            <div className="text-[11px] truncate" style={{ color: 'var(--ios-secondary)' }}>
                              {altMeta}
                            </div>
                          )}
                        </button>

                        <ActionIcons
                          isSaved={altSaved}
                          inCompare={altInCompare}
                          justCopied={copiedId === alt.url}
                          onToggleCompare={() => onToggleCompareOffer?.(altOffer)}
                          onSave={() => onToggleSaveOffer?.(altOffer, cardApplied)}
                          onShare={() => handleShare(altOffer, alt.url)}
                        />
                      </div>

                      <div className="flex items-end justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-baseline gap-1.5 flex-wrap">
                            <span className="text-sm font-bold font-mono tabular-nums leading-none">
                              S/ {alt.price.toFixed(2)}
                            </span>
                            {alt.listPrice && (
                              <span className="text-[11px] font-mono line-through" style={{ color: 'var(--ios-tertiary)' }}>
                                S/ {alt.listPrice.toFixed(2)}
                              </span>
                            )}
                            {alt.discountPct > 0 && (
                              <span className="text-[11px] font-semibold" style={{ color: 'var(--ios-red)' }}>
                                -{alt.discountPct}%
                              </span>
                            )}
                            {altDiff !== 0 && (
                              <span
                                className="text-[11px] font-mono tabular-nums"
                                style={{ color: altDiff < 0 ? 'var(--ios-green)' : 'var(--ios-secondary)' }}
                              >
                                {altDiff < 0 ? `-S/ ${Math.abs(altDiff).toFixed(2)}` : `+S/ ${altDiff.toFixed(2)}`}
                              </span>
                            )}
                          </div>

                          {alt.cardPrice && (
                            <div
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold"
                              style={
                                cardApplied
                                  ? { backgroundColor: 'var(--ios-tint-soft)', color: 'var(--ios-tint)' }
                                  : { backgroundColor: 'var(--ios-fill)', color: 'var(--ios-secondary)' }
                              }
                            >
                              <CreditCard className="w-3 h-3 shrink-0" />
                              <span className="font-mono tabular-nums">
                                {alt.cardLabel}: S/ {alt.cardPrice.toFixed(2)}
                              </span>
                            </div>
                          )}
                        </div>

                        <a
                          href={alt.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ios-btn-secondary px-2 py-1 text-[11px] inline-flex items-center gap-1 shrink-0"
                        >
                          <span>Ver</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
