/**
 * Typed client for sending messages to the service worker from UI contexts and
 * the content script. Unwraps the standard response envelope.
 */
import type { RequestMessage, ResponseMessage } from './messages';

export async function sendToBackground<T = unknown>(message: RequestMessage): Promise<T> {
  const response = (await chrome.runtime.sendMessage(message)) as ResponseMessage<T> | undefined;
  if (!response) throw new Error('No response from background service worker.');
  if (!response.ok) throw new Error(response.error);
  return response.data;
}
