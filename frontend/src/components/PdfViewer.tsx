"use client";

import { useEffect, useState } from "react";
import { FileText, ZoomIn, ZoomOut, Download } from "lucide-react";
import styles from "./PdfViewer.module.css";

interface PdfViewerProps {
  pdfUrl: string | null;
  isCompiling?: boolean;
}

export default function PdfViewer({ pdfUrl, isCompiling }: PdfViewerProps) {
  const [cacheBust, setCacheBust] = useState(0);
  const [zoom, setZoom] = useState(100);

  useEffect(() => {
    if (pdfUrl) {
      setCacheBust((prev) => prev + 1);
    }
  }, [pdfUrl]);

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <span>preview</span>
        <div className={styles.controls}>
          {pdfUrl && (
            <>
              <button
                className={styles.controlBtn}
                onClick={() => setZoom((z) => Math.max(50, z - 10))}
                title="diminuir zoom"
              >
                <ZoomOut size={12} />
              </button>
              <span className={styles.zoomLabel}>{zoom}%</span>
              <button
                className={styles.controlBtn}
                onClick={() => setZoom((z) => Math.min(200, z + 10))}
                title="aumentar zoom"
              >
                <ZoomIn size={12} />
              </button>
              <a className={styles.controlBtn} href={pdfUrl} download title="baixar pdf">
                <Download size={12} />
              </a>
            </>
          )}
          {isCompiling && <span className={styles.compiling}>compilando...</span>}
        </div>
      </div>
      <div className={styles.viewer}>
        {pdfUrl ? (
          <div className={styles.pdfContainer}>
            <iframe
              key={cacheBust}
              src={`${pdfUrl}#toolbar=0&navpanes=0&view=FitH`}
              className={styles.iframe}
              title="PDF Preview"
              style={{ transform: `scale(${zoom / 100})`, transformOrigin: "top center" }}
            />
          </div>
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
