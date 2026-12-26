// Does the encryption away from the page's own thread. See encrypt in client.ts.
import { encryptHere } from "./fhe";

const page = self as unknown as { onmessage: (e: MessageEvent) => void; postMessage: (m: unknown) => void };
page.onmessage = async ({ data: { id, args } }) => {
  try { page.postMessage({ id, ok: await encryptHere(...(args as Parameters<typeof encryptHere>)) }); }
  catch (e) { page.postMessage({ id, error: String((e as Error)?.message ?? e) }); }
};
