/** Calls `then` once the page is still: no scroll event for `ms` and two more frames (a slow glide can pause longer than `ms`) */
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
