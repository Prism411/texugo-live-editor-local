"use client";

import { useEffect, useState } from "react";
import { FileText } from "lucide-react";

interface PdfViewerProps {
  pdfUrl: string | null;
}

export default function PdfViewer({ pdfUrl }: PdfViewerProps) {
  const [cacheBust, setCacheBust] = useState(0);

  useEffect(() => {
    if (pdfUrl) {
      setCacheBust((prev) => prev + 1);
    }
  }, [pdfUrl]);

  if (!pdfUrl) {
    return (
      <div className="pdf-placeholder">
        <FileText size={48} />
        <span>compile um arquivo .tex para visualizar o pdf</span>
        <span style={{ fontSize: 12, opacity: 0.6 }}>Ctrl+Enter ou clique em Compilar</span>
      </div>
    );
  }

  return (
    <iframe
      key={cacheBust}
      src={`${pdfUrl}#toolbar=1&view=FitH`}
      style={{ width: "100%", height: "100%", border: "none" }}
      title="PDF Preview"
    />
  );
}
