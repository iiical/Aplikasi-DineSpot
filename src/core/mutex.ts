/**
 * AsyncMutex menserialisasi seluruh operasi mutasi database (BR04)
 * untuk mencegah race condition dan double-booking pada alokasi meja.
 */
export class AsyncMutex {
  private queue: Promise<void> = Promise.resolve();

  public async runExclusive<T>(task: () => Promise<T> | T): Promise<T> {
    let release!: () => void;
    const nextLock = new Promise<void>(resolve => {
      release = resolve;
    });

    const previousLock = this.queue;
    this.queue = previousLock.then(() => nextLock);

    await previousLock;
    try {
      return await task();
    } finally {
      release();
    }
  }
}
