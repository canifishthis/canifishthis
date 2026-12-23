/** What `spaceKey` reads of a control's props. The web answers Space (`spaceKey.web.ts`); a phone does nothing (`spaceKey.native.ts`). */
export interface KeyPress { readonly key: string; readonly repeat?: boolean; readonly target: unknown; readonly currentTarget: unknown; preventDefault(): void }
export type SpaceKey = (p: {
  role: string | undefined; disabled: boolean; onPress: ((e: unknown) => void) | null; onKeyDown?: ((e: KeyPress) => void) | undefined;
}) => { onKeyDown?: (e: KeyPress) => void };
export declare const spaceKey: SpaceKey;
