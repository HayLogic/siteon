const storage = process.env.NEXT_PUBLIC_SUPABASE_URL;
const bucket = storage && new URL("/storage/v1/object/public/tenant-public/**", storage);

export default {
  skipProxyUrlNormalize: true,
  allowedDevOrigins: ["*.localhost"],
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  images: {
    remotePatterns: bucket ? [bucket] : [],
    formats: ["image/webp"],
    maximumRedirects: 0,
    dangerouslyAllowLocalIP: process.env.SITEON_LOCAL_STORAGE === "1" &&
      ["localhost", "127.0.0.1"].includes(bucket?.hostname),
  },
};
