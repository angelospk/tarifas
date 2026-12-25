'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Keeps a page that others write to as we read it up to date while it is being looked at. What is on it stays where it is. */
export function Fresh({ every }: { every: number }) {
  const router = useRouter();
  useEffect(() => {
    const look = () => document.hidden || router.refresh();
    const t = setInterval(look, every * 1000);
    document.addEventListener('visibilitychange', look);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', look);
    };
  }, [router, every]);
  return null;
}
