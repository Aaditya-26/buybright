# BuyBright Frontend

React + TypeScript + Vite storefront for the **BuyBright** multi-seller e-commerce marketplace.

## Tech Stack
- **Framework:** React 19 + TypeScript + Vite 6
- **Routing:** React Router 7
- **Styling:** Bootstrap 5.3 + SCSS
- **HTTP Client:** Axios (proxied to the FastAPI backend via `/api` and `/auth`)

## Running Locally
```cmd
npm install
npm run dev
```

## Build
```cmd
npm run build
```

## Environment Variables
- `VITE_API_URL` (optional): Override backend base URL for `/auth` requests.
- `VITE_API_BASE_URL` (optional): Override backend base URL for `/api` requests.
- `VITE_USE_MOCKS`: Set to `true` only if you want to preview the storefront with mock catalogue data (displays a `DEMO DATA` banner on every page). Live API is the default.

## Acknowledgements
Frontend base written by <friend's name>, used with permission.
