"use client";

import { useEffect, useState, useCallback } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { FileText, ZoomIn, ZoomOut, Download } from "lucide-react";
import styles from "./PdfViewer.module.css";

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PdfViewerProps {
  pdfUrl: string | null;
  isCompiling?: boolean;
}

export default function PdfViewer({ pdfUrl, isCompiling }: PdfViewerProps) {
  const [numPages, setNumPages] = useState(0);
  const [zoom, setZoom] = useState(140);
  const [cacheBust, setCacheBust] = useState(0);

  useEffect(() => {
    if (pdfUrl) setCacheBust((p) => p + 1);
  }, [pdfUrl]);

  const onDocumentLoadSuccess = useCallback(({ numPages: n }: { numPages: number }) => {
    setNumPages(n);
  }, []);

  const scale = zoom / 100;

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
                onClick={() => setZoom((z) => Math.min(300, z + 10))}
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
          <Document
            key={cacheBust}
            file={pdfUrl}
            onLoadSuccess={onDocumentLoadSuccess}
            loading={<div className={styles.loading}>carregando pdf...</div>}
            error={<div className={styles.loading}>erro ao carregar pdf</div>}
            className={styles.document}
          >
            {Array.from({ length: numPages }, (_, i) => (
              <Page
                key={i + 1}
                pageNumber={i + 1}
                scale={scale}
                className={styles.page}
                renderTextLayer={true}
                renderAnnotationLayer={true}
              />
            ))}
          </Document>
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
