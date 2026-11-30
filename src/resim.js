// Fotoğrafı telefonda küçültür: uzun kenar en fazla 1600 px, JPEG.
// Böylece ücretsiz depolama alanı binlerce fişe yeter ve yükleme hızlı olur.
export async function compressImage(file, maxSide = 1600, quality = 0.8) {
  if (!file.type.startsWith("image/")) return file; // PDF olduğu gibi gider
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file; // tarayıcı çözemiyorsa (ör. bazı HEIC) aslını gönder
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d").drawImage(bitmap, 0, 0, w, h);
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", quality));
  return blob ? new File([blob], "fis.jpg", { type: "image/jpeg" }) : file;
}
