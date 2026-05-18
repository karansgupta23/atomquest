import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname

  if (
    !user &&
    (pathname.startsWith('/dashboard') ||
     pathname.startsWith('/manager') ||
     pathname.startsWith('/admin'))
  ) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (user) {
    // Role-based redirects are handled after reading the Prisma User.role from
    // /api/auth/me or the login server action. Supabase metadata can be stale
    // when roles are changed directly in the application database.
  }

  // Legacy deep links → App Router paths
  if (pathname === '/goals' || pathname.startsWith('/goals/')) {
    const url = request.nextUrl.clone()
    url.pathname = `/dashboard${pathname}`
    return NextResponse.redirect(url)
  }

  if (pathname === '/team/approvals') {
    const url = request.nextUrl.clone()
    url.pathname = '/manager'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}
