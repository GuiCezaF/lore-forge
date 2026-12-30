const DEFAULT_DEV_API_URL = "http://localhost:3000";
const DEFAULT_DEV_SITE_URL = "http://localhost:3001";

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) {
    return trimTrailingSlash(explicit);
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    return `https://${trimTrailingSlash(vercelProd)}`;
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return `https://${trimTrailingSlash(vercelUrl)}`;
  }

  return DEFAULT_DEV_SITE_URL;
}

export function getPublicApiUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL?.trim() || DEFAULT_DEV_API_URL;
}

export function getGoogleAuthUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_GOOGLE_AUTH_URL?.trim();
  if (explicit) {
    return explicit;
  }

  return `${trimTrailingSlash(getPublicApiUrl())}/auth/google`;
}

export function getAuthBypassUrl(): string {
  return `${trimTrailingSlash(getPublicApiUrl())}/auth/bypass`;
}
