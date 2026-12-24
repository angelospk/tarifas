import { authorize, register, revoke, token } from '@/lib/connect';

const nothing = () => new Response(null, { status: 404 });

/** The program sends the admin's browser to `authorize`; the rest it asks by itself. See lib/connect.ts. */
export async function GET(req: Request, { params }: RouteContext<'/oauth/[what]'>) {
  return (await params).what === 'authorize' ? authorize(req) : nothing();
}
export async function POST(req: Request, { params }: RouteContext<'/oauth/[what]'>) {
  const { what } = await params, to = { register, token, revoke };
  return Object.hasOwn(to, what) ? to[what as keyof typeof to](req) : nothing();
}
