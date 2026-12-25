// What the driver has said, written down by ElevenLabs. The browser asks for it, and where something keeps the browser from them our own server does: app/talk/[what].
/** Words that it would not expect. */
export const TERMS = ['υποκλοπές', 'Predator', 'ΕΥΠ', 'ΔΕΗ', 'ταρίφας', 'μουστακαλής', 'πράκτορες', 'Κολωνάκι', 'Σύνταγμα', 'Ομόνοια', 'Συγγρού', 'Πεντέλη', 'Νταβέλης', 'Μασόνοι', 'ψεκάζουν', 'εξωγήινοι', 'Ακρόπολη', 'περίπτερο', 'κεραίες', 'Λιακόπουλος'];

/** pcm: a Blob, 16 kHz with 16 bits. token: a one-time pass. english: a tourist may be answered in either language, and in no third one: left to guess, it took a Greek accent for Dutch, Hebrew or Armenian. An error with a `status` is an answer: they were reached. */
export async function scribe(pcm, { token, english = false, signal }) {
  const u = new URL('https://api.elevenlabs.io/v1/speech-to-text'), f = new FormData();
  u.searchParams.set('token', token);
  const set = { model_id: 'scribe_v3', file_format: 'pcm_s16le_16', tag_audio_events: false, timestamps_granularity: 'none' };
  for (const k in set) f.set(k, set[k]);
  f.set('language_code', english ? 'en' : 'el');
  if (english) f.append('secondary_language_codes', 'el');
  else TERMS.forEach((t) => f.append('keyterms', t));
  f.set('file', pcm, 'story.pcm');
  const r = await fetch(u, { method: 'POST', body: f, signal });
  if (!r.ok) throw Object.assign(new Error(`scribe ${r.status} ${(await r.text().catch(() => '')).slice(0, 150)}`), { status: r.status });
  return (await r.json()).text.replace(/\[[^\]]*\]/g, '').trim(); // [γέλια] is not something the driver said
}
