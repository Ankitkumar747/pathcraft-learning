<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/3da5d7c3-8798-443c-80b4-940c9bbf148f

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Deploy to Vercel and Render

The Vite frontend can run on Vercel, but the Express API in `server.ts` must also
run on a Node.js host such as Render.

1. Push the project to a GitHub repository. Do not commit `.env.local` or any
   Gemini API key.
2. Create a Render Web Service from the repository. Use `npm install && npm run
   build` as the build command and `npm run start` as the start command.
3. Add these environment variables to Render:
   - `GEMINI_API_KEY`: your server-side Gemini API key.
   - `ASSESSMENT_HMAC_SECRET`: a long, randomly generated secret. Keep it
     unchanged between deployments so assessment tokens remain verifiable.
   - `CORS_ORIGINS`: comma-separated exact origins allowed to call the API, for
     example `https://your-project.vercel.app`.
4. Create a Vercel project from the same repository. Select Vite, use
   `npm run build` as the build command, and `dist` as the output directory.
5. Add `VITE_API_BASE_URL` to Vercel, set to the Render service URL (for example
   `https://your-api.onrender.com`), then redeploy.
6. In Firebase Authentication settings, add the Vercel domain to Authorized
   domains.

For local development, leave `VITE_API_BASE_URL` unset so the app uses the
same-origin API routes provided by `npm run dev`.
