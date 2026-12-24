/** What went wrong, for the log. Of a query that failed only what the database says and which one it was: under it stand its values, and among those are players and payments. */
export function why(e: unknown): string {
  const { message = String(e), cause } = (e || {}) as Error, first = message.split('\n')[0].slice(0, 300);
  return cause ? `${why(cause)} (${first})` : first;
}
