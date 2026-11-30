# Admin Dashboard (v2.4)

React + Vite admin dashboard for MenuMitra.

## Local development

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and adjust values if needed.

## Deploy on Netlify

This repo is already configured as a Vite SPA (`netlify.toml`).

1. Push this repository (`v2.4_admin_dashboard`) to GitHub.
2. In [Netlify](https://app.netlify.com): **Add new site → Import an existing project**.
3. Select the GitHub repo `MenuMitra/v2.4_admin_dashboard`.
4. Confirm these settings (they also come from `netlify.toml`):
   - **Base directory:** leave empty (the Vite app is at the repo root)
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Node version:** `20`
5. Add environment variables under **Site configuration → Environment variables** before the first production build:

   | Variable | Example |
   | --- | --- |
   | `VITE_API_BASE_URL` | `https://172.105.63.43/production/2.4.0` |
   | `VITE_CUSTOMER_APP_URL` | `https://test-menumitra-customer-v2.netlify.app` |

   Vite bakes these into the client bundle at **build** time, so change a variable and then trigger a new deploy.

6. Deploy. Client-side routes (`/outlets`, `/companies`, etc.) are handled by the SPA redirect in `netlify.toml`.

### Branch deploys

The current working branch is `testing_v2_4`. In Netlify you can:

- Set **production branch** to `testing_v2_4`, or
- Keep `main`/`master` as production and enable **Deploy Previews** / branch deploys for `testing_v2_4`.

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
