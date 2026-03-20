"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { FileText, ZoomIn, ZoomOut, Download, ChevronDown } from "lucide-react";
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
  const [currentPage, setCurrentPage] = useState(1);
  const [navOpen, setNavOpen] = useState(false);
  const viewerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pdfUrl) setCacheBust((p) => p + 1);
  }, [pdfUrl]);

  const onDocumentLoadSuccess = useCallback(({ numPages: n }: { numPages: number }) => {
    setNumPages(n);
    setCurrentPage(1);
  }, []);

  // Detectar pagina visivel via IntersectionObserver
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || numPages === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestEntry: IntersectionObserverEntry | null = null;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!bestEntry || entry.intersectionRatio > bestEntry.intersectionRatio) {
              bestEntry = entry;
            }
          }
        }
        if (bestEntry) {
          const pageNum = Number((bestEntry.target as HTMLElement).dataset.pageNum);
          if (pageNum) setCurrentPage(pageNum);
        }
      },
      { root: viewer, threshold: [0.3, 0.5, 0.7] },
    );

    // Observar todos os page wrappers registrados
    const timer = setTimeout(() => {
      pageRefs.current.forEach((el) => observer.observe(el));
    }, 500);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [numPages, cacheBust]);

  // Fechar dropdown ao clicar fora
  useEffect(() => {
    if (!navOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setNavOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [navOpen]);

  const scrollToPage = useCallback((pageNum: number) => {
    const el = pageRefs.current.get(pageNum);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      setCurrentPage(pageNum);
      setNavOpen(false);
    }
  }, []);

  const registerPageRef = useCallback((pageNum: number, el: HTMLDivElement | null) => {
    if (el) {
      pageRefs.current.set(pageNum, el);
    } else {
      pageRefs.current.delete(pageNum);
    }
  }, []);

  const scale = zoom / 100;

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <span>preview</span>
          {numPages > 0 && (
            <div className={styles.pageNavWrapper} ref={navRef}>
              <button
                className={styles.pageNavBtn}
                onClick={() => setNavOpen((v) => !v)}
                title="navegar páginas"
              >
                <span>{currentPage}/{numPages}</span>
                <ChevronDown size={10} className={navOpen ? styles.chevronOpen : ""} />
              </button>
              {navOpen && (
                <div className={styles.pageNavDropdown}>
                  <Document file={pdfUrl} loading="">
                    <div className={styles.pageNavGrid}>
                      {Array.from({ length: numPages }, (_, i) => {
                        const pageNum = i + 1;
                        return (
                          <button
                            key={pageNum}
                            className={`${styles.pageNavItem} ${pageNum === currentPage ? styles.pageNavItemActive : ""}`}
                            onClick={() => scrollToPage(pageNum)}
                            title={`ir para página ${pageNum}`}
                          >
                            <div className={styles.pageThumb}>
                              <Page
                                pageNumber={pageNum}
                                width={120}
                                renderTextLayer={false}
                                renderAnnotationLayer={false}
                              />
                            </div>
                            <span className={styles.pageNavLabel}>{pageNum}</span>
                          </button>
                        );
                      })}
                    </div>
                  </Document>
                </div>
              )}
            </div>
          )}
        </div>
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
      <div className={styles.viewer} ref={viewerRef}>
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
              <div
                key={i + 1}
                data-page-num={i + 1}
                ref={(el) => registerPageRef(i + 1, el)}
              >
                <Page
                  pageNumber={i + 1}
                  scale={scale}
                  className={styles.page}
                  renderTextLayer={true}
                  renderAnnotationLayer={true}
                />
              </div>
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
