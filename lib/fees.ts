// How much test BNB the wallet needs before it starts something. All in wei.
export const RESERVE = 400_000_000_000_000n; // 0.0004 tBNB kept at the recovery address: enough for a few recoveries
export const RESCUE = 150_000_000_000_000n; // one recovery costs about 0.0001
export const LOW = 600_000_000_000_000n; // 0.0006 tBNB: below this an action may not get through
/** `fresh`: no account on the chain yet, so opening it and setting the recovery fee aside come on top. */
export const enough = (fee: bigint, fresh: boolean) => fee >= (fresh ? LOW + RESERVE + RESCUE : LOW);
