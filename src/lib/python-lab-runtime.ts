export const PYTHON_LAB_VERSION = "314.0.7";
export const PYTHON_LAB_PACKAGES = ["numpy", "pandas"] as const;

/** Build the browser origin from the external authority, not the origin's internal port. */
export function pythonLabAssetBase(request: Pick<Request, "url" | "headers">) {
  const internal = new URL(request.url);
  const forwardedScheme = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const protocol = forwardedScheme === "https" || forwardedScheme === "http"
    ? forwardedScheme : internal.protocol.slice(0, -1);
  const authority = request.headers.get("host")?.trim();
  let origin = internal.origin;
  if (authority && /^[a-zA-Z0-9.:[\]-]+$/.test(authority)) {
    try {
      // Setting URL.host on an existing URL can retain its previous port.
      origin = new URL(`${protocol}://${authority}`).origin;
    } catch { /* Use the request origin when the host header is malformed. */ }
  }
  return `${origin}/api/learning-labs/python/${PYTHON_LAB_VERSION}/`;
}
