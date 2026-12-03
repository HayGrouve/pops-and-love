/**
 * Calls `then` once the page has come to rest: `ms` after the last `restart` (one per scroll event), and then two frames drawn
 * without another. The frames are what make it safe on a slow device, whose next scroll event may be later than `ms` although
 * the page is still gliding: a scroll event always comes before its frame.
 */
export class Rest {
  private timer = 0;
  private frame = 0;

  constructor(
    private readonly ms: number,
    private readonly then: () => void,
  ) {}

  restart() {
    this.cancel();
    this.timer = window.setTimeout(() => {
      this.frame = requestAnimationFrame(() => {
        this.frame = requestAnimationFrame(this.then);
      });
    }, this.ms);
  }
  cancel() {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
  }
}
