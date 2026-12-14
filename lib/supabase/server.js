import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";

export async function getSupabase() {
  const config = supabaseConfig();
  if (!config) return null;
  const jar = await cookies();

  return createServerClient(config.url, config.key, {
    cookieOptions: { httpOnly: true },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(entries) {
        try {
          for (const { name, value, options } of entries) jar.set(name, value, options);
        } catch {
          // Server Components are read-only. Proxy refreshes cookies before rendering.
        }
      },
    },
  });
}
