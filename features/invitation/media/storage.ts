export const maxImageBytes = 5 * 1024 * 1024;
export const imageTypes = ["image/jpeg", "image/png", "image/webp"];

export async function validateImage(file: Blob) {
  if (!imageTypes.includes(file.type))
    throw new Error("Choose a JPEG, PNG or WebP image.");
  if (!file.size || file.size > maxImageBytes)
    throw new Error("Choose a non-empty image up to 5 MiB.");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const starts = (...values: number[]) =>
    values.every((n, i) => bytes[i] === n);
  const signature =
    file.type === "image/jpeg"
      ? starts(255, 216, 255)
      : file.type === "image/png"
        ? starts(137, 80, 78, 71, 13, 10, 26, 10)
        : starts(82, 73, 70, 70) &&
          String.fromCharCode(...bytes.slice(8)) === "WEBP";
  if (!signature)
    throw new Error("Image contents do not match the selected file type.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This image could not be decoded.");
  });
  bitmap.close();
}

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("wishora-media", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("images");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function withImages<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => () => T,
) {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction("images", mode);
      transaction.onabort = () => reject(transaction.error);
      try {
        const result = operation(transaction.objectStore("images"));
        transaction.oncomplete = () => resolve(result());
      } catch (error) {
        transaction.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}

// Validate the entire selection first and commit all blobs in one transaction.
export async function storeImages(files: File[]) {
  for (const file of files) await validateImage(file);
  return withImages("readwrite", (store) => {
    const ids = files.map((file) => {
      const id = "local:" + crypto.randomUUID();
      store.put(file.slice(0, file.size, file.type), id);
      return id;
    });
    return () => ids;
  });
}

// A remote adapter can return a URL instead. Blob URL lifetime belongs to the view.
export type MediaResolver = (id: string) => Promise<Blob | string | undefined>;
export const resolveMedia: MediaResolver = async (id) =>
  id.startsWith("local:")
    ? withImages("readonly", (store) => {
        const request = store.get(id);
        return () =>
          request.result instanceof Blob ? request.result : undefined;
      })
    : id;
