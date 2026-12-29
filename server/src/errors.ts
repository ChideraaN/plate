/** An error whose message is safe to show in the app. */
export class UserError extends Error {
  readonly status: 422 | 502 | 504;
  constructor(message: string, status: 422 | 502 | 504 = 502) {
    super(message);
    this.status = status;
  }
}
