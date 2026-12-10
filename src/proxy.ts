import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getSupabaseEnv } from "@/lib/supabase/env";

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const { url, anonKey } = getSupabaseEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isPublicLanding = pathname === "/";
  const isLoginPage = pathname === "/login";

  if (isPublicLanding) {
    return supabaseResponse;
  }

  if (!user) {
    if (isLoginPage) {
      return supabaseResponse;
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    return NextResponse.redirect(loginUrl);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("app_role")
    .eq("id", user.id)
    .maybeSingle();

  const role = profile?.app_role;
  const isAdmin = role === "admin";
  let isValidEmployee = false;
  let isInactiveEmployee = false;

  if (role === "employee") {
    const { data: employeeRecord } = await supabase
      .from("employees")
      .select("id, status")
      .eq("profile_id", user.id)
      .maybeSingle();

    if (employeeRecord?.id) {
      if (employeeRecord.status === "Active") {
        isValidEmployee = true;
      } else {
        isInactiveEmployee = true;
      }
    }
  }

  if (!isAdmin && !isValidEmployee) {
    await supabase.auth.signOut();
    if (isLoginPage) {
      return supabaseResponse;
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set(
      "error",
      isInactiveEmployee ? "inactive" : "unauthorized"
    );
    const redirectResponse = NextResponse.redirect(loginUrl);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie.name, cookie.value, cookie);
    });
    return redirectResponse;
  }

  const isEmployeeRoute =
    pathname === "/employee" || pathname.startsWith("/employee/");

  if (isLoginPage) {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = isAdmin ? "/admin" : "/employee";
    dashboardUrl.search = "";
    return NextResponse.redirect(dashboardUrl);
  }

  if (isValidEmployee && !isEmployeeRoute) {
    const employeeUrl = request.nextUrl.clone();
    employeeUrl.pathname = "/employee";
    employeeUrl.search = "";
    return NextResponse.redirect(employeeUrl);
  }

  if (isAdmin && isEmployeeRoute) {
    const adminUrl = request.nextUrl.clone();
    adminUrl.pathname = "/admin";
    adminUrl.search = "";
    return NextResponse.redirect(adminUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
