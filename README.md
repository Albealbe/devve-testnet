# Devvio Auth Proxy

A tiny Vercel project that demonstrates talking to the [Devvio testnet](https://devve.testnet.devvio.com) API from a browser without exposing the server-side API key.

The browser loads `index.html`, which talks only to the local `/api/*` routes. Each route is a Vercel serverless function that attaches `DEVVIO_API_KEY` on the server and forwards the request to Devvio.

## Layout

```
api/
  _lib/devvio.js   # shared proxy helper (method guard, auth, forwarding)
  login.js
  register.js
  confirm.js
  checkBalance.js
  createAsset.js   # also generates the sha256 transaction checksum
assets/
  app.js           # front-end controller (single-page UI)
index.html         # markup + Tailwind CDN + <script src="./assets/app.js">
```

## Environment variables

| Name | Required | Purpose |
| ---- | -------- | ------- |
| `DEVVIO_API_KEY` | yes | Server-side API key attached to every upstream call. |
| `DEVVIO_BASE_URL` | no | Override the Devvio host. Defaults to `https://devve.testnet.devvio.com`. |

Copy `.env.example` to `.env.local` (or configure them in the Vercel dashboard) before running.

## Local development

```sh
npm i -g vercel
vercel dev
```

`vercel dev` serves `index.html` at `/` and runs each `api/*.js` file as a function.

## Deploy

Push to the branch Vercel is wired to, or run `vercel --prod`. Ensure `DEVVIO_API_KEY` is set on the project.

## API routes

All routes are `POST`.

| Route | Auth | Body |
| ----- | ---- | ---- |
| `/api/register` | — | `{ username, password, fullName, email }` |
| `/api/confirm` | — | `{ username, verifyCode }` |
| `/api/login` | — | `{ username, password }` |
| `/api/checkBalance` | `Bearer <accessToken>` | `{ coinIds: string[] }` |
| `/api/createAsset` | `Bearer <accessToken>` | `{ coinId, amount, clientId }` (checksum is computed server-side) |

Each route validates required fields, returns `400` on missing input, `401` on missing/bad bearer token, `405` on non-POST, and mirrors the upstream status/body otherwise.
