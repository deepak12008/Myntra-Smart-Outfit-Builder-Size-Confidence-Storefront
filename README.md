# Myntra Style Edit

A Myntra-inspired storefront for product discovery, outfit building, and size confidence.

## Features

- Search and filter a sample catalog by category, occasion, price range, and size.
- Browse three outfit pairs shipped within the last 30 days in New In.
- Build, save, and share outfits from the lookbook; shared outfit links open in the Pair builder.
- Set Regular as your preferred fit directly from the Pair builder.
- Switch between light and dark themes; the selected theme is saved on this device.
- Get a fit recommendation from height, weight, preferred fit, and item-specific fit feedback.
- Add products to a cart, place mock orders, and submit feedback for a specific ordered item.
- File a product-specific complaint with written details; a majority of size complaints shifts that item's recommendation one size up or down.

## Run locally

Requires Node.js 20.9 or newer.

```powershell
npm install
npm run dev
```

Open <http://localhost:3000>. SQLite data is stored locally; set `OUTFIT_DATABASE_PATH` to choose another database file.

## Tech and demo notes

Next.js App Router, React, TypeScript, and SQLite (`better-sqlite3`). Catalog and shipment dates are sample data. Checkout is a demo flow, fit advice is an estimate, and product images load online.
