// Whether the browser can open a picture file, before it is shown as the new avatar or banner and sent with the
// profile: a file named .png that isn't one (damaged, or another kind) would otherwise be accepted and uploaded while the
// avatar quietly falls back to the initial. createImageBitmap where there is one; an <img> decode otherwise.
export const canDecodeImage = async (file) => {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      bitmap.close?.();
      return true;
    } catch {
      return false;
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
};
