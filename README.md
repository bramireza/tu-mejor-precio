# Tu Mejor Precio

Comparador ligero de precios mobile-first (PWA) para tiendas peruanas. Escanea códigos de barras con la cámara o desde una foto, busca por texto y compara precios al instante incluyendo promociones con tarjeta.

**Demo en vivo:** https://tu-mejor-precio.pages.dev

## Funcionalidades

- **Escáner de código de barras (cámara + foto):** lee EAN-13, UPC, QR y SKUs internos de Ripley (con marco guiado, linterna y subida de foto desde galería).
- **Comparación progresiva en 12 tiendas peruanas:**
  - **Grupo rápido (VTEX):** Plaza Vea, Makro, Metro, Wong, Oechsle, Promart, Coolbox y Shopstar.
  - **Retail SSR:** Ripley (búsqueda + PDP directa por SKU), Saga Falabella, Tottus y Sodimac.
  - **Acciones web directas:** enlaces 1-tap a Mercado Libre, Tai Loy, Hiraoka, Inkafarma, Mifarma y a cada tienda consultada.
- **Coherencia y transparencia de precios:**
  - Filtro de accesorios, coincidencia de tamaños/unidades (`S/ por L`, `S/ por kg`), detector de outliers y hasta 2 alternativas desplegables por tienda.
  - Badges de **Oferta real**, **Descuento inflado**, **Reacondicionado** y **Marketplace tercero** con filtros 1-tap (`Solo nuevos`, `Tienda oficial`).
- **Promociones con "Mis tarjetas" y modo en tienda:** selecciona tus tarjetas (**Ripley**, **CMR**, **oh!**, **Cencosud**), ingresa el precio de etiqueta física para ver el ahorro al instante y guarda productos favoritos para re-chequear precios.
- **PWA instalable:** Service Worker, manifest e íconos listos para instalar en Android e iOS, con tema claro y oscuro.

## Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Lucide Icons, `html5-qrcode`
- **Backend:** Cloudflare Pages Functions (`/api/compare`)
- **Tests:** Vitest (`bun test`)

## Arquitectura

```text
tu-mejor-precio/
├── functions/api/
│   ├── compare.js       # Endpoint GET /api/compare?q=<texto|codigo>&group=vtex|retail|all
│   └── _parsers.js      # Parsers puros (VTEX, Ripley, Falabella/Tottus/Sodimac, ranking)
├── app/
│   ├── public/          # manifest.webmanifest, sw.js, icon-192.png, icon-512.png, _redirects
│   └── src/
│       ├── App.jsx
│       ├── components/  # ScannerSheet, ComparisonFeedback, OfferCard
│       └── parsers.test.js
└── wrangler.toml
```

## Desarrollo local

```bash
cd app
bun install
bun run build
cd ..
npx wrangler pages dev public --port 8788
```

Para desarrollo con hot reload de Vite (con proxy a `:8788` para `/api`):

```bash
cd app && bun run dev
```

## Tests

```bash
cd app && bun test
```

## Deploy (Cloudflare Pages)

```bash
cd app && bun run build
cd .. && npx wrangler pages deploy public --project-name tu-mejor-precio --branch main
```
