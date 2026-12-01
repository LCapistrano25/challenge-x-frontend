/** Anexo do edital (RF09), conferido antes do envio. */

export const MAX_PDF_BYTES = 10 * 1024 * 1024;

/** "1,2 MB" / "350 KB". */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Primeiros 5 bytes do arquivo como texto ("%PDF-" num PDF). */
export async function readHeader(file: Blob): Promise<string> {
  const head = file.slice(0, 5);
  if (typeof head.text === 'function') return head.text();
  // Navegadores antigos e ambientes de teste sem Blob.text().
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => resolve('');
    reader.readAsText(head);
  });
}

/**
 * Valida o anexo antes do envio: extensão .pdf, tamanho até 10 MB e assinatura "%PDF-" no
 * início do arquivo (um .docx renomeado não passa). Devolve a mensagem de rejeição ou null.
 */
export async function validatePdfFile(file: File): Promise<string | null> {
  const isPdfName = /\.pdf$/i.test(file.name);
  const isPdfType = !file.type || file.type === 'application/pdf';
  if (!isPdfName || !isPdfType) {
    return 'Formato não aceito. Exporte o documento em PDF e tente novamente. Nenhum arquivo foi anexado.';
  }
  if (file.size === 0) {
    return 'O arquivo está vazio. Selecione um PDF legível. Nenhum arquivo foi anexado.';
  }
  if (file.size > MAX_PDF_BYTES) {
    return `O arquivo tem ${formatFileSize(file.size)}; o limite é 10 MB. Reduza o PDF e tente novamente. Nenhum arquivo foi anexado.`;
  }
  if ((await readHeader(file)) !== '%PDF-') {
    return 'O arquivo não é um PDF válido. Exporte o documento em PDF e tente novamente. Nenhum arquivo foi anexado.';
  }
  return null;
}
