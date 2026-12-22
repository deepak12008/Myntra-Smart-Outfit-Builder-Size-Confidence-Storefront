# Myntra Style Edit

**A smart outfit-builder and size-confidence storefront.**

Style Edit helps shoppers find pieces that go together and choose a size with more confidence.

## Features

- Search and filter products by category, occasion, price, and size.
- Build, save, and share outfits made from a top, bottom, and footwear.
- Get a size suggestion based on height, weight, preferred fit, and available sizes.
- Add items to a cart, place a mock order, and submit fit feedback.
- See popular saved outfits and common fit issues in the insights dashboard.

## Run locally

Requires Python 3.10 or newer. No other packages or build tools are needed.

```powershell
python server.py
```

Open <http://127.0.0.1:8000>. Press **Ctrl+C** to stop the server.

## Tech

HTML, CSS, and JavaScript frontend; Python standard-library API; JSON-file persistence. Catalog products are sample data. Product images and fonts load online.

## Demo notes

Checkout does not process payments. The size advisor provides a basic estimate, not a guarantee of fit. Saved outfits are tied to a browser-local profile; share links can be opened by anyone who has the link.
