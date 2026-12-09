import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key,
  SITEON_ADMIN_EMAIL: email, SITEON_ADMIN_PASSWORD: password } = process.env;

if (!url || !key || !email || !password || password.length < 12) {
  throw new Error("Set the Supabase URL, service role key, admin email and a password of at least 12 characters.");
}

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
if (error) throw new Error(`Account creation failed (${error.code ?? "unknown"}).`);

const { error: profileError } = await db.from("users").insert({
  id: data.user.id, email, name: email, role: "superadmin",
});
if (profileError) {
  const { error: cleanupError } = await db.auth.admin.deleteUser(data.user.id);
  throw new Error(cleanupError
    ? "Profile creation failed. Remove the unprivileged Auth account before retrying."
    : "Profile creation failed. The unprivileged Auth account was removed.");
}
console.log("Superadmin account created. Enroll an authenticator on first sign-in.");
