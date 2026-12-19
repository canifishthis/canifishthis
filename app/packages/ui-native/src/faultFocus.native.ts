/**
 * (T1164) A phone has no keyboard focus for a fault to lose: a screen's fault draws in place and leaves focus as it is (the
 * web twin hands a lost focus to Try again). A screen reader's focus after a fault is not checked on a phone yet.
 */
export function focusFault(_view: unknown): void {}
