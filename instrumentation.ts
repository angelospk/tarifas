// Runs once, when the web server starts. Not while it is being built, and not on Vercel, where nothing goes on running between two requests.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.VERCEL || process.env.NEXT_PHASE === 'phase-production-build') return;
  (await import('./lib/prompts')).keepUp();
}
