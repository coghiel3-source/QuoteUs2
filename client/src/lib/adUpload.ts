/** Verify the server can serve a new upload before replacing the editor's URL. */
export async function uploadAdvertisementMedia(file: File, fetcher: typeof fetch = fetch): Promise<{ url: string }> {
  const body = new FormData();
  body.append("file", file);
  let response: Response;
  try {
    response = await fetcher("/api/admin/advertisements/upload", { method: "POST", body });
  } catch {
    throw new Error("Upload could not finish. Your existing advertisement has not been changed. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || data?.message || "Upload failed. Your existing advertisement has not been changed.");
  if (typeof data?.url !== "string" || !/^\/uploads\/ad-[a-zA-Z0-9-]+\.(?:jpe?g|png|gif|webp|mp4|webm|mov)$/i.test(data.url)) {
    throw new Error("The upload did not return a valid advertisement image address. Your existing advertisement has not been changed.");
  }
  let preview: Response;
  try {
    preview = await fetcher(data.url, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(15000) });
  } catch {
    throw new Error("The uploaded file could not be checked. Your existing advertisement has not been changed. Please try again.");
  }
  const expectedType = file.type.startsWith("video/") ? "video/" : "image/";
  if (!preview.ok || !preview.headers.get("content-type")?.toLowerCase().startsWith(expectedType)) {
    throw new Error("The uploaded file is not ready to display. Your existing advertisement has not been changed. Please check the hosting storage setup.");
  }
  return { url: data.url };
}
