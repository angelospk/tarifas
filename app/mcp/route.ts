import { after } from 'next/server';
import { serve } from '@/lib/mcp';

export const maxDuration = 300; // the news and new questions take a while to write

const answer = (req: Request) => serve(req, after);
export { answer as DELETE, answer as GET, answer as POST };
