import { app } from '../src/app.ts';

export default (request: Request) => app.fetch(request);

export const config = { path: '/api/*' };
