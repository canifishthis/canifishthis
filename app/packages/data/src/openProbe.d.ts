export declare const openProbe: {
    on: () => boolean;
    /** The map's press handler, before its hit test: the trace's zero. */
    press(): void;
    /** A tap resolved to a section, handed to the opener. */
    start(what: string): void;
    /** The first time the open reaches `stage`. */
    mark(stage: string): void;
    /** Time spent in one named piece of work (summed). */
    span(name: string, ms: number): void;
    /** A native SQLite call queued: call `run()` when it starts, `done()` when it answers. */
    sql(what?: string): {
        run(): void;
        done(): void;
    };
    /** (T287) Time a piece of synchronous work on the JS thread: one `[work] <label> <ms>` line when it held it 20 ms or
     *  more (test bed only; otherwise just runs it). */
    work<T>(label: string, f: () => T): T;
    /** (T287) Time a piece of work done in slices: one `[work] <label> sliced <ms>` line (wall time, first slice to last;
     *  test bed only). */
    workAsync<T>(label: string, f: () => Promise<T>): Promise<T>;
    /** The open is drawn: the trace is written, 1.5 s later (what still lands then — the Salmon card, the access
     *  notice, the held pane shown (T716: `shown`, up to `PANE_HOLD_MS` after), the JS thread's stalls — is in it too). */
    end(stage: string): void;
    /** (T1535) One `[info] {"at":<epoch ms>,"ev":…}` line for a step of a water's Facts open (test bed only): the epoch lets the test
     *  bed lay the steps on the device's own clock beside the tap. */
    stamp(ev: string, more?: Record<string, unknown>): void;
    /** (T1569) `stamp(ev)` on the next drawn frame: the commit that made the step true has reached the screen. */
    stampOnFrame(ev: string, more?: Record<string, unknown>): void;
    /** (T1535) a map says it drew (the Facts open's last step). */
    drawn(): void;
    /** (T716) `[<tag>] {wall}` on the next drawn frame: an instant (epoch ms) the test bed sets beside the device clock. */
    instantOnFrame(tag: string): void;
    /** `end(stage)` on the next drawn frame (the screen's commit has reached the screen). Here, not in the component:
     *  the phone components ask the JS thread for no frames (tools/no-per-frame-animation.test.ts). */
    endOnFrame(stage: string): void;
};
