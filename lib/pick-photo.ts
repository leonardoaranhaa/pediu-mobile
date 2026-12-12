import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { Platform } from "react-native";
import {
  PHOTO_DATA_URL_LIMIT,
  fittedPhotoEdge,
  photoFileProblem,
  photoWithinLimit,
} from "@/lib/photo-size";

async function shrinkPhoto(uri: string, width: number, height: number) {
  let quality = 0.7;
  let edge = 960;
  let currentWidth = width || 1200;
  let currentHeight = height || 1200;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const size = fittedPhotoEdge(currentWidth, currentHeight, edge);
    const result = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: size.width, height: size.height } }],
      { compress: quality, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );
    if (!result.base64) break;
    const data = `data:image/jpeg;base64,${result.base64}`;
    if (photoWithinLimit(data)) return data;
    quality = Math.max(0.35, quality - 0.15);
    edge = Math.round(edge * 0.75);
    currentWidth = size.width;
    currentHeight = size.height;
    uri = result.uri;
  }
  throw new Error("Essa foto ficou grande demais. Tente outra mais simples.");
}

type PickedImage = { uri: string; width: number; height: number };

/**
 * Web only: a file input of our own. expo-image-picker throws "Unsupported
 * file type" from inside its change handler for a non-image file, so the
 * error escaped uncaught and the person saw nothing.
 */
function pickWebImage(source: "library" | "camera"): Promise<PickedImage | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    if (source === "camera") input.setAttribute("capture", "environment");
    input.style.display = "none";
    let settled = false;
    const finish = (settle: () => void) => {
      if (settled) return;
      settled = true;
      input.remove();
      settle();
    };
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) {
        finish(() => resolve(null));
        return;
      }
      const problem = photoFileProblem(file.type);
      if (problem) {
        finish(() => reject(new Error(problem)));
        return;
      }
      const uri = URL.createObjectURL(file);
      const image = new window.Image();
      image.onload = () =>
        finish(() => resolve({ uri, width: image.naturalWidth, height: image.naturalHeight }));
      image.onerror = () => {
        URL.revokeObjectURL(uri);
        finish(() => reject(new Error("Não conseguimos abrir essa imagem. Tente outra foto, em JPG ou PNG.")));
      };
      image.src = uri;
    });
    input.addEventListener("cancel", () => finish(() => resolve(null)));
    document.body.appendChild(input);
    input.click();
  });
}

export async function pickPhotoDataUrl(source: "library" | "camera" = "library"): Promise<string | null> {
  if (Platform.OS === "web" && typeof document !== "undefined") {
    const picked = await pickWebImage(source);
    if (!picked) return null;
    try {
      return await shrinkPhoto(picked.uri, picked.width || 1200, picked.height || 1200);
    } finally {
      URL.revokeObjectURL(picked.uri);
    }
  }
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error("Permita a câmera para tirar a foto.");
  } else {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error("Permita o acesso às fotos para enviar a imagem.");
  }
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset?.uri) return null;
  const data = await shrinkPhoto(asset.uri, asset.width ?? 1200, asset.height ?? 1200);
  if (data.length > PHOTO_DATA_URL_LIMIT) {
    throw new Error("Essa foto ficou grande demais. Tente outra mais simples.");
  }
  return data;
}
