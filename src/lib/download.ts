/** Saves content as a file through a temporary download link. */
export function downloadFile(content: BlobPart, filename: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Far more than any real backup or CSV; anything bigger isn't read at all.
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

/** A chosen file over MAX_IMPORT_BYTES; the message is shown as is. */
export class FileTooLargeError extends Error {
  constructor() {
    super("That file is over 5 MB, too big to be an Expense Tracker file.");
  }
}

/**
 * Opens the file picker and resolves with the chosen file's text (null if
 * cancelled). Rejects with FileTooLargeError for files over 5 MB.
 */
export function pickTextFile(accept: string): Promise<{ name: string; text: string } | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.style.display = "none";
    input.onchange = async () => {
      const file = input.files?.[0];
      input.remove();
      if (file && file.size > MAX_IMPORT_BYTES) return reject(new FileTooLargeError());
      try {
        resolve(file ? { name: file.name, text: await file.text() } : null);
      } catch (err) {
        reject(err);
      }
    };
    input.oncancel = () => {
      input.remove();
      resolve(null);
    };
    document.body.appendChild(input);
    input.click();
  });
}
