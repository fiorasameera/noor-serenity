import imageCompression from "browser-image-compression";

export const MAX_IMAGE_BYTES = 300 * 1024;
export const MAX_VIDEO_BYTES = 15 * 1024 * 1024;

export async function compressImageToWebP(
  file: File,
  maxDimension = 1920,
): Promise<File> {
  const accepted = ["image/jpeg", "image/png", "image/webp"];
  if (!accepted.includes(file.type)) {
    throw new Error("Format gambar harus JPG, PNG, atau WebP.");
  }

  const qualitySteps = [0.85, 0.72, 0.58, 0.45];
  let bestBlob: Blob | null = null;

  for (const initialQuality of qualitySteps) {
    const compressed = await imageCompression(file, {
      maxSizeMB: 0.28,
      maxWidthOrHeight: maxDimension,
      useWebWorker: true,
      fileType: "image/webp",
      initialQuality,
    });
    bestBlob = compressed;
    if (compressed.size <= MAX_IMAGE_BYTES) {
      return new File([compressed], "image.webp", { type: "image/webp" });
    }
  }

  if (bestBlob && bestBlob.size <= MAX_IMAGE_BYTES) {
    return new File([bestBlob], "image.webp", { type: "image/webp" });
  }

  throw new Error(
    "Ukuran gambar masih melebihi 300 KB setelah dikompresi. Gunakan gambar dengan resolusi atau detail lebih ringan.",
  );
}

export async function validateMp4Video(
  file: File,
): Promise<{ width: number; height: number; durationSec: number }> {
  const lowerName = file.name.toLowerCase();
  if (file.type !== "video/mp4" && !lowerName.endsWith(".mp4")) {
    throw new Error("Video harus berformat .mp4 (codec H.264).");
  }

  if (file.size <= 0 || file.size > MAX_VIDEO_BYTES) {
    throw new Error("Ukuran video melebihi batas maksimal 15 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const metadata = await new Promise<{ width: number; height: number; durationSec: number }>(
      (resolve, reject) => {
        const video = document.createElement("video");
        video.preload = "metadata";
        video.onloadedmetadata = () => {
          resolve({
            width: video.videoWidth,
            height: video.videoHeight,
            durationSec: Math.max(1, Math.round(video.duration || 15)),
          });
        };
        video.onerror = () => {
          reject(new Error("Metadata video MP4 gagal dibaca. Pastikan codec H.264 valid."));
        };
        video.src = objectUrl;
      },
    );

    if (metadata.width > 1280 || metadata.height > 720) {
      throw new Error(
        `Resolusi video (${metadata.width}x${metadata.height}) melebihi batas TV Box 1280x720 (720p).`,
      );
    }

    return metadata;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
