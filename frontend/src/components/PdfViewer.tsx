"use client";

import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import styles from "./PdfViewer.module.css";

interface PdfViewerProps {
  pdfUrl: string | null;
  isCompiling?: boolean;
}

export default function PdfViewer({ pdfUrl, isCompiling }: PdfViewerProps) {
  const [cacheBust, setCacheBust] = useState(0);

  useEffect(() => {
    if (pdfUrl) {
      setCacheBust((prev) => prev + 1);
    }
  }, [pdfUrl]);

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <span>preview</span>
        {isCompiling && <span className={styles.compiling}>compilando...</span>}
      </div>
      <div className={styles.viewer}>
        {pdfUrl ? (
          <iframe
            key={cacheBust}
            src={`${pdfUrl}#toolbar=1&view=FitH`}
            className={styles.iframe}
            title="PDF Preview"
          />
        ) : (
          <div className={styles.placeholder}>
            <FileText size={48} />
            <span>compile um arquivo .tex para visualizar o pdf</span>
            <span className={styles.hint}>Ctrl+Enter ou clique em Compilar</span>
          </div>
        )}
      </div>
    </div>
  );
}
