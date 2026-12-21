# FoodFleet — Food Delivery with Live Order Tracking

**▶ Live Demo: [https://foodfleet-two.vercel.app](https://foodfleet-two.vercel.app)**

A Foodpanda-style food delivery platform with an animated live-tracking map.

## Features

- **Restaurant discovery** — 8 seeded Dhaka restaurants, search, cuisine
  chips, ratings, delivery time/fee, offer tags
- **Menus & cart** — categorized menus with photos, popular badges,
  single-restaurant cart rule with reset prompt, cart drawer with quantities
- **Promo codes** — `WELCOME20` (20% off over ৳300), `FREEDEL`
  (free delivery over ৳400), validated server-side
- **Checkout** — address, phone, Cash on Delivery / bKash / Nagad / Card
- **Live order tracking** — animated SVG street map with the rider moving
  along the route, status timeline (confirmed → preparing → picked up →
  on the way → delivered) and ETA countdown. Status is derived from elapsed
  time on the server, so tracking works on serverless hosting with no
  background timers. The demo delivery is accelerated to ~100 seconds.
- **My orders** — history, live status, reorder, cancel before pickup
- **Admin fleet control** — order stats, all orders, manual status advance
- **Auth** — JWT + bcrypt, customer and admin roles

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Customer | `demo@foodfleet.app` | `Demo@123` |
| Admin | `admin@foodfleet.app` | `Admin@123` |

## Stack

React 19 · Vite · Express 5 · JWT · JSON-file data store
(`server/data.json`, seeded on first run; `/tmp` on Vercel)

## Run locally

```bash
npm install --include=dev
npm run build
npm start        # http://localhost:3000
npm test         # smoke tests
```

On Windows, `start.bat` does all of the above.

## Deploy

Vercel-ready (`vercel.json` + `api/index.js` serverless entry) and
Render-ready (`render.yaml`). Note: the JSON store is ephemeral on free
hosting — data resets to the demo seed on redeploy.
