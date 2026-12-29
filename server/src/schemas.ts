import { z } from 'zod';

export const IdentifyRequest = z.object({
  /** Base64 JPEG with no data: prefix. The app resizes it first. */
  image: z.string().min(1),
  note: z.string().trim().max(500).optional(),
});
