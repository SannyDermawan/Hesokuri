/** Removes everything the wallet app keeps on this device. All its keys start with this name. */
export const forget = (s: Storage) => { for (const k of Object.keys(s)) if (k.startsWith("hesokuri.")) s.removeItem(k); };
