/**
 * Zod validation for incoming runtime messages. The service worker validates
 * every message before acting on it (spec §8.6, §12).
 */
import { z } from 'zod';
import { folderSchema, settingsSchema, snippetSchema, tagSchema } from '../domain/schemas';

const hostString = z.string().max(253);

export const requestMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('snapshot:getForHost'), host: hostString }),
  z.object({ type: z.literal('snippet:getResolvable'), id: z.string().uuid() }),
  z.object({ type: z.literal('site:getState'), host: hostString }),
  z.object({ type: z.literal('site:setPaused'), host: hostString, paused: z.boolean() }),
  z.object({ type: z.literal('site:setDisabled'), host: hostString, disabled: z.boolean() }),
  z.object({ type: z.literal('site:clearPauses') }),
  z.object({ type: z.literal('snippet:save'), snippet: snippetSchema }),
  z.object({ type: z.literal('snippet:delete'), id: z.string().uuid() }),
  z.object({ type: z.literal('folder:save'), folder: folderSchema }),
  z.object({ type: z.literal('folder:delete'), id: z.string().uuid() }),
  z.object({ type: z.literal('tag:save'), tag: tagSchema }),
  z.object({ type: z.literal('tag:delete'), id: z.string().uuid() }),
  z.object({ type: z.literal('settings:update'), settings: settingsSchema }),
  z.object({
    type: z.literal('data:applyImport'),
    folders: z.array(folderSchema),
    tags: z.array(tagSchema),
    snippets: z.array(snippetSchema),
    replace: z.boolean(),
    settings: settingsSchema.optional(),
  }),
  z.object({ type: z.literal('data:reset') }),
  z.object({ type: z.literal('panel:open') }),
  z.object({ type: z.literal('selection:consumePrefill') }),
]);

export type ValidatedRequest = z.infer<typeof requestMessageSchema>;
