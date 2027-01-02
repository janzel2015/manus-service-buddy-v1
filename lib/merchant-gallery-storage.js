const BUCKET = "merchant-public-gallery";
const SIGNED_URL_TTL_SECONDS = 3600;

function getObjectPath(imageUrl) {
  if (typeof imageUrl !== "string" || !imageUrl) return "";
  try {
    const parsed = new URL(imageUrl);
    const marker = "/storage/v1/object/public/" + BUCKET + "/";
    const index = parsed.pathname.indexOf(marker);
    if (index < 0) return "";
    return parsed.pathname.slice(index + marker.length).split("/").map((part) => decodeURIComponent(part)).join("/");
  } catch {
    return "";
  }
}

export async function signMerchantGalleryRows(config, rows) {
  return Promise.all((rows || []).map(async (row) => {
    const objectPath = getObjectPath(row.image_url);
    if (!objectPath) return { ...row, image_url: null };
    const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
    const response = await fetch(
      config.url + "/storage/v1/object/sign/" + BUCKET + "/" + encodedPath,
      {
        method: "POST",
        headers: {
          apikey: config.key,
          Authorization: "Bearer " + config.key,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({ expiresIn: SIGNED_URL_TTL_SECONDS }),
        signal: AbortSignal.timeout(10000)
      }
    );
    if (!response.ok) {
      console.error("Merchant gallery signed URL failed:", response.status);
      return { ...row, image_url: null };
    }
    const data = await response.json();
    const signed = data.signedURL || data.signedUrl || "";
    const imageUrl = /^https?:\/\//i.test(signed)
      ? signed
      : config.url + "/storage/v1" + (signed.startsWith("/") ? signed : "/" + signed);
    return { ...row, image_url: imageUrl };
  }));
}
