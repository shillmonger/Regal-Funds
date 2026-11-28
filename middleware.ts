import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";

export async function middleware(req: NextRequest) {
const currentPath = req.nextUrl.pathname;
const authUrl = '/auth/login';
const loginRedirect = () => {
  const url = new URL(authUrl, req.url);
  url.searchParams.set('callbackUrl', currentPath);
  return url;
};
if (currentPath.startsWith('/user-dashboard')) {
  const token =  await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
    cookieName: process.env.NODE_ENV === 'production' ? 'next-auth.session-token' : undefined,
  });
  if (!token) {
    return NextResponse.redirect(loginRedirect());
  }
  //you can do role based authentication here
  return NextResponse.next();
}
// Protect admin routes
if (currentPath.startsWith('/admin-dashboard')) {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
    cookieName: process.env.NODE_ENV === 'production' ? 'next-auth.session-token' : undefined,
  });
  if (!token) {
    return NextResponse.redirect(loginRedirect());
  }
  const isAdmin = (token as any)?.role === 'admin';
  if (!isAdmin) {
    return NextResponse.redirect(loginRedirect());
  }
  return NextResponse.next();
}
return NextResponse.next();
}