// Runs the API on your laptop, or in Docker. Netlify doesn't use this file.
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { app } from './app.ts';
import { config } from './config.ts';

// In Docker this also serves the built app, so there is no CORS to set up.
app.use('*', serveStatic({ root: './public' }));
app.get('*', serveStatic({ path: './public/index.html' }));

serve({ fetch: app.fetch, port: config.port, hostname: '0.0.0.0' }, ({ port }) =>
  console.log(`Plate server on http://localhost:${port}`),
);
