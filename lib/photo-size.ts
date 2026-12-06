export const PHOTO_DATA_URL_LIMIT = 350_000;

export function fittedPhotoEdge(width: number, height: number, maxEdge = 960) {
  const safeWidth = Math.max(1, Math.round(width) || 1);
  const safeHeight = Math.max(1, Math.round(height) || 1);
  const longest = Math.max(safeWidth, safeHeight);
  if (longest <= maxEdge) return { width: safeWidth, height: safeHeight };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(safeWidth * scale)),
    height: Math.max(1, Math.round(safeHeight * scale)),
  };
}

export function photoWithinLimit(dataUrl: string, limit = PHOTO_DATA_URL_LIMIT) {
  return dataUrl.length > 0 && dataUrl.length <= limit;
}

/** Why a chosen file cannot be used as a photo (the web file picker lets any file through). Null for an image. */
export function photoFileProblem(mimeType: string | null | undefined): string | null {
  return /^image\//i.test(mimeType ?? "")
    ? null
    : "Esse arquivo não é uma foto. Escolha uma imagem, por exemplo JPG ou PNG.";
}
