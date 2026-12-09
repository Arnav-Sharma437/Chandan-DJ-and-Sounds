import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  normalizePhoneToE164,
  phoneToInternalAuthEmail,
} from "@/lib/auth/employeeIdentifier";

async function requireAdminAndClients() {
  const serverSupabase = await createServerClient();
  const {
    data: { user },
    error: authError,
  } = await serverSupabase.auth.getUser();

  if (authError || !user) {
    return {
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const { data: callerProfile, error: profileError } = await serverSupabase
    .from("profiles")
    .select("app_role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || callerProfile?.app_role !== "admin") {
    return {
      errorResponse: NextResponse.json(
        { error: "Forbidden: Admin access required." },
        { status: 403 }
      ),
    };
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return {
      errorResponse: NextResponse.json(
        {
          error:
            "Server configuration missing SUPABASE_SERVICE_ROLE_KEY. Add it to .env.local and Vercel Environment Variables.",
        },
        { status: 500 }
      ),
    };
  }

  const { url } = getSupabaseEnv();
  const adminSupabase = createSupabaseAdmin(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return { adminSupabase };
}

export interface EmployeeAuthStatusInfo {
  provisioned: boolean;
  pinConfigured: boolean;
  emailMatched: boolean;
  profileLinked: boolean;
  issue: string | null;
}

/**
 * GET: Returns per-employee Auth provisioning & PIN configuration status (never exposes secrets/PINs).
 */
export async function GET() {
  try {
    const ctx = await requireAdminAndClients();
    if ("errorResponse" in ctx) return ctx.errorResponse;
    const { adminSupabase } = ctx;

    const [empRes, profRes, usersRes] = await Promise.all([
      adminSupabase
        .from("employees")
        .select("id, profile_id, phone, status"),
      adminSupabase.from("profiles").select("id, app_role"),
      adminSupabase.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);

    if (empRes.error) {
      return NextResponse.json(
        { error: empRes.error.message },
        { status: 500 }
      );
    }

    const profileRoleMap = new Map<string, string>();
    for (const p of profRes.data ?? []) {
      profileRoleMap.set(p.id, p.app_role);
    }

    const authUserMap = new Map<
      string,
      {
        email: string | null;
        confirmed: boolean;
        pinConfigured: boolean;
      }
    >();
    for (const u of usersRes.data?.users ?? []) {
      const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
      authUserMap.set(u.id, {
        email: u.email ?? null,
        confirmed: Boolean(u.email_confirmed_at),
        pinConfigured: meta.pin_configured === true,
      });
    }

    const statuses: Record<string, EmployeeAuthStatusInfo> = {};

    for (const emp of empRes.data ?? []) {
      const normalized = normalizePhoneToE164(emp.phone);
      const expectedEmail = normalized
        ? phoneToInternalAuthEmail(normalized)
        : null;

      if (!emp.profile_id) {
        statuses[emp.id] = {
          provisioned: false,
          pinConfigured: false,
          emailMatched: false,
          profileLinked: false,
          issue: "Auth account not provisioned yet. Set a Login PIN.",
        };
        continue;
      }

      const role = profileRoleMap.get(emp.profile_id);
      const authUser = authUserMap.get(emp.profile_id);
      const emailMatched = Boolean(
        authUser?.email &&
          expectedEmail &&
          authUser.email.toLowerCase() === expectedEmail.toLowerCase()
      );
      const pinConfigured = Boolean(authUser?.pinConfigured);

      let issue: string | null = null;
      if (!authUser) {
        issue = "Linked Auth user missing. Reset PIN to re-provision.";
      } else if (role !== "employee") {
        issue = "Profile role is not set to employee. Reset PIN to repair.";
      } else if (!emailMatched || !authUser.confirmed) {
        issue = "Auth identifier mismatch or unconfirmed. Reset PIN to sync.";
      } else if (!pinConfigured) {
        issue = "Login PIN not set yet (created before PIN login). Reset PIN.";
      }

      statuses[emp.id] = {
        provisioned:
          Boolean(authUser?.confirmed) &&
          role === "employee" &&
          emailMatched,
        pinConfigured,
        emailMatched,
        profileLinked: role === "employee",
        issue,
      };
    }

    return NextResponse.json({ ok: true, statuses });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to check employee Auth statuses.",
      },
      { status: 500 }
    );
  }
}

/**
 * POST: Provisions or resets an employee's Supabase Auth account using internal email + PIN.
 */
export async function POST(request: Request) {
  try {
    const ctx = await requireAdminAndClients();
    if ("errorResponse" in ctx) return ctx.errorResponse;
    const { adminSupabase } = ctx;

    const body = (await request.json().catch(() => null)) as {
      employeeId?: string;
      pin?: string;
    } | null;

    if (!body?.employeeId) {
      return NextResponse.json(
        { error: "employeeId is required." },
        { status: 400 }
      );
    }

    const cleanPin = body.pin?.trim() ?? "";
    if (cleanPin && cleanPin.length < 6) {
      return NextResponse.json(
        { error: "Login PIN / Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    // 1. Load target employee record
    const { data: employee, error: empError } = await adminSupabase
      .from("employees")
      .select("id, profile_id, phone, full_name, employee_code, status")
      .eq("id", body.employeeId)
      .maybeSingle();

    if (empError || !employee) {
      return NextResponse.json(
        { error: empError?.message ?? "Employee not found." },
        { status: 404 }
      );
    }

    const normalizedPhone = normalizePhoneToE164(employee.phone);
    if (!normalizedPhone) {
      return NextResponse.json(
        {
          error: `Invalid employee phone "${employee.phone}". Use a 10-digit mobile number or E.164 format (+91...).`,
        },
        { status: 400 }
      );
    }

    const internalEmail = phoneToInternalAuthEmail(normalizedPhone);
    let targetProfileId = employee.profile_id as string | null;

    if (targetProfileId) {
      const { data: existingUserCheck } =
        await adminSupabase.auth.admin.getUserById(targetProfileId);

      if (!existingUserCheck?.user) {
        // Stale profile_id reference; re-create cleanly
        targetProfileId = null;
      } else {
        const existingMeta = (existingUserCheck.user.user_metadata ??
          {}) as Record<string, unknown>;
        const alreadyHasPin = existingMeta.pin_configured === true;

        if (!cleanPin && !alreadyHasPin) {
          return NextResponse.json(
            {
              error:
                "This employee does not have a Login PIN configured yet. Please enter a 6+ character Login PIN.",
            },
            { status: 400 }
          );
        }

        const updatePayload: {
          email: string;
          email_confirm: boolean;
          password?: string;
          user_metadata: {
            full_name: string;
            employee_code: string;
            phone: string;
            pin_configured: boolean;
          };
        } = {
          email: internalEmail,
          email_confirm: true,
          user_metadata: {
            full_name: employee.full_name,
            employee_code: employee.employee_code,
            phone: normalizedPhone,
            pin_configured: Boolean(cleanPin) || alreadyHasPin,
          },
        };
        if (cleanPin) {
          updatePayload.password = cleanPin;
        }

        const { error: updateAuthError } =
          await adminSupabase.auth.admin.updateUserById(
            targetProfileId,
            updatePayload
          );

        if (updateAuthError) {
          return NextResponse.json(
            { error: `Auth update failed: ${updateAuthError.message}` },
            { status: 400 }
          );
        }
      }
    }

    if (!targetProfileId) {
      if (!cleanPin || cleanPin.length < 6) {
        return NextResponse.json(
          {
            error:
              "A 6+ character Login PIN / Password is required to provision a new Employee login.",
          },
          { status: 400 }
        );
      }

      const { data: createdUser, error: createAuthError } =
        await adminSupabase.auth.admin.createUser({
          email: internalEmail,
          email_confirm: true,
          password: cleanPin,
          user_metadata: {
            full_name: employee.full_name,
            employee_code: employee.employee_code,
            phone: normalizedPhone,
            pin_configured: true,
          },
        });

      if (createAuthError) {
        const msg = createAuthError.message.toLowerCase();
        if (msg.includes("already") || msg.includes("exists")) {
          const { data: usersPage, error: listError } =
            await adminSupabase.auth.admin.listUsers({
              page: 1,
              perPage: 1000,
            });

          if (listError) {
            return NextResponse.json(
              { error: listError.message },
              { status: 400 }
            );
          }

          const phoneDigits = normalizedPhone.replace(/^\+/, "");
          const existingAuthUser = usersPage.users.find(
            (u) =>
              u.email?.toLowerCase() === internalEmail.toLowerCase() ||
              u.phone === normalizedPhone ||
              u.phone === phoneDigits
          );

          if (!existingAuthUser) {
            return NextResponse.json(
              { error: createAuthError.message },
              { status: 400 }
            );
          }

          const { data: existingRole } = await adminSupabase
            .from("profiles")
            .select("app_role")
            .eq("id", existingAuthUser.id)
            .maybeSingle();

          if (existingRole?.app_role === "admin") {
            return NextResponse.json(
              {
                error:
                  "This identifier belongs to an Admin account and cannot be linked to an Employee.",
              },
              { status: 400 }
            );
          }

          const { error: repairErr } =
            await adminSupabase.auth.admin.updateUserById(existingAuthUser.id, {
              email: internalEmail,
              email_confirm: true,
              password: cleanPin,
              user_metadata: {
                full_name: employee.full_name,
                employee_code: employee.employee_code,
                phone: normalizedPhone,
                pin_configured: true,
              },
            });

          if (repairErr) {
            return NextResponse.json(
              { error: `Auth repair failed: ${repairErr.message}` },
              { status: 400 }
            );
          }

          targetProfileId = existingAuthUser.id;
        } else {
          return NextResponse.json(
            { error: `Auth provisioning failed: ${createAuthError.message}` },
            { status: 400 }
          );
        }
      } else if (createdUser.user) {
        targetProfileId = createdUser.user.id;
      }
    }

    if (!targetProfileId) {
      return NextResponse.json(
        { error: "Unable to resolve provisioned Auth user ID." },
        { status: 500 }
      );
    }

    // 2. Ensure profiles row has app_role = 'employee'
    const { error: upsertProfileError } = await adminSupabase
      .from("profiles")
      .upsert(
        { id: targetProfileId, app_role: "employee" },
        { onConflict: "id" }
      );

    if (upsertProfileError) {
      return NextResponse.json(
        { error: `Profile link failed: ${upsertProfileError.message}` },
        { status: 500 }
      );
    }

    // 3. Link employees.profile_id and store normalized phone
    const { error: linkEmployeeError } = await adminSupabase
      .from("employees")
      .update({
        profile_id: targetProfileId,
        phone: normalizedPhone,
      })
      .eq("id", employee.id);

    if (linkEmployeeError) {
      return NextResponse.json(
        { error: `Employee link failed: ${linkEmployeeError.message}` },
        { status: 500 }
      );
    }

    // 4. Verify Auth user is confirmed and matches expected internal email
    const { data: verifiedUser, error: verifyErr } =
      await adminSupabase.auth.admin.getUserById(targetProfileId);

    if (
      verifyErr ||
      !verifiedUser?.user ||
      verifiedUser.user.email?.toLowerCase() !== internalEmail.toLowerCase() ||
      !verifiedUser.user.email_confirmed_at
    ) {
      return NextResponse.json(
        {
          error:
            "Auth account was updated, but verification failed. Please retry PIN reset.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      profile_id: targetProfileId,
      phone: normalizedPhone,
      verified: true,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unexpected provisioning error.",
      },
      { status: 500 }
    );
  }
}
