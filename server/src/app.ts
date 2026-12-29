import { createHash, timingSafeEqual } from 'node:crypto';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { ZodError } from 'zod';
import { config } from './config.ts';
import { UserError } from './errors.ts';
import { identify } from './identify.ts';
import { IdentifyRequest } from './schemas.ts';

/** The API itself. Runs on Netlify (netlify/api.ts) and on a laptop (index.ts). */
export const app = new Hono();
const sha = (value: string) => createHash('sha256').update(value).digest();
const expected = sha(config.passcode);

// The URL is public, so without this anyone who found it could spend your credits.
app.use('/api/*', async (c, next) => {
  if (!timingSafeEqual(sha(c.req.header('x-passcode') ?? ''), expected)) {
    return c.json({ error: 'Wrong passcode. Check it in Settings.' }, 401);
  }
  await next();
});
app.use('/api/*', bodyLimit({ maxSize: 5 * 1024 * 1024 })); // Netlify stops at 6 MB

app.post('/api/identify', async (c) => {
  const { image, note } = IdentifyRequest.parse(await c.req.json());
  return c.json({ foods: await identify(image, note, config.model) });
});

app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

app.onError((error, c) => {
  if (error instanceof UserError) return c.json({ error: error.message }, error.status);
  if (error instanceof ZodError || error instanceof SyntaxError) {
    return c.json({ error: 'That request was not valid.' }, 400);
  }
  console.error(error);
  return c.json({ error: 'Something went wrong. Try again.' }, 500);
});
