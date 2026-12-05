let opening;

function database() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('pmb-supporting-previews', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Penyimpanan pratinjau sedang digunakan.'));
  }).catch(error => {
    opening = undefined;
    throw error;
  });
  return opening;
}

async function transact(mode, operate) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('files', mode);
    const result = operate(transaction.objectStore('files'));
    transaction.oncomplete = () => resolve(result?.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

export function saveSupportingFile(id, file) {
  return transact('readwrite', files => files.put(file, id));
}

export function readSupportingFile(id) {
  return transact('readonly', files => files.get(id));
}

export function deleteSupportingFiles(ids) {
  if (!ids.length) return;
  return transact('readwrite', files => {
    for (const id of ids) files.delete(id);
  });
}
