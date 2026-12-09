import { NextResponse } from "next/server";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { createClient as createServerClient } from "@/lib/supabase/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import {
  normalizePhoneToE164,
  phoneToInternalAuthEmail,
} from "@/lib/auth/employeeIdentifier";

export async function POST(request: Request) {
  try {
    // 1. Verify caller is an authenticated Admin
    const serverSupabase = await createServerClient();
    const {
      data: { user },
      error: authError,
    } = await serverSupabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: callerProfile, error: profileError } = await serverSupabase
      .from("profiles")
      .select("app_role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || callerProfile?.app_role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: Admin access required." },
        { status: 403 }
      );
    }

    // 2. Ensure server-only service_role key is configured
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceRoleKey) {
      return NextResponse.json(
        {
          error:
            "Server configuration missing SUPABASE_SERVICE_ROLE_KEY. Add it to .env.local and Vercel Environment Variables to provision employee login accounts.",
        },
        { status: 500 }
      );
    }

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

    const { url } = getSupabaseEnv();
    const adminSupabase = createSupabaseAdmin(url, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // 3. Load target employee record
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
      // Update existing Auth user's internal email & phone metadata (and password if provided)
      const updatePayload: {
        email: string;
        email_confirm: boolean;
        password?: string;
        user_metadata: {
          full_name: string;
          employee_code: string;
          phone: string;
        };
      } = {
        email: internalEmail,
        email_confirm: true,
        user_metadata: {
          full_name: employee.full_name,
          employee_code: employee.employee_code,
          phone: normalizedPhone,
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
    } else {
      if (!cleanPin || cleanPin.length < 6) {
        return NextResponse.json(
          {
            error:
              "A 6+ character Login PIN / Password is required to provision a new Employee login.",
          },
          { status: 400 }
        );
      }

      // Create new confirmed Email+Password Auth user (no Phone/SMS provider required)
      const { data: createdUser, error: createAuthError } =
        await adminSupabase.auth.admin.createUser({
          email: internalEmail,
          email_confirm: true,
          password: cleanPin,
          user_metadata: {
            full_name: employee.full_name,
            employee_code: employee.employee_code,
            phone: normalizedPhone,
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

          await adminSupabase.auth.admin.updateUserById(existingAuthUser.id, {
            email: internalEmail,
            email_confirm: true,
            password: cleanPin,
            user_metadata: {
              full_name: employee.full_name,
              employee_code: employee.employee_code,
              phone: normalizedPhone,
            },
          });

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

    // 4. Ensure profiles row has app_role = 'employee'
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

    // 5. Link employees.profile_id and store normalized phone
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

    return NextResponse.json({
      ok: true,
      profile_id: targetProfileId,
      phone: normalizedPhone,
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
