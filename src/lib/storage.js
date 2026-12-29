const DB = "emoji-kitchen-studio";

function database() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("settings");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function storeFolder(handle) {
  try {
    const db = await database();
    const tx = db.transaction("settings", "readwrite");
    tx.objectStore("settings").put(handle, "folder");
    return new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* The selected folder remains available for this session. */
  }
}

export async function restoreFolder() {
  try {
    const db = await database();
    return await new Promise((resolve) => {
      const request = db
        .transaction("settings")
        .objectStore("settings")
        .get("folder");
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export function readFavorites() {
  try {
    return JSON.parse(localStorage.getItem("emoji-kitchen-favorites") || "[]");
  } catch {
    return [];
  }
}

export function writeFavorites(favorites) {
  try {
    localStorage.setItem("emoji-kitchen-favorites", JSON.stringify(favorites));
  } catch {
    /* Private browsing can disable storage. */
  }
}
