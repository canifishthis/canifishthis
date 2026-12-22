/** Where a kept copy lives (a cache: losing it costs one whole read). */
export interface HeldCopy {
    read(): string | null;
    write(text: string): void;
}
export declare function conditionalJson(url: string, fetchImpl: typeof fetch, held: HeldCopy, check?: (value: unknown) => void): Promise<unknown>;
