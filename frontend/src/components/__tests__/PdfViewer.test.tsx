import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import PdfViewer from "../PdfViewer";

describe("PdfViewer", () => {
  it("mostra placeholder quando não há pdf", () => {
    render(<PdfViewer pdfUrl={null} />);
    expect(screen.getByText(/compile um arquivo .tex/)).toBeInTheDocument();
    expect(screen.getByText(/Ctrl\+Enter/)).toBeInTheDocument();
  });

  it("renderiza iframe quando pdfUrl está disponível", () => {
    render(<PdfViewer pdfUrl="http://test/api/compile/pdf/doc.pdf" />);
    const iframe = screen.getByTitle("PDF Preview");
    expect(iframe).toBeInTheDocument();
    expect(iframe).toHaveAttribute("src", expect.stringContaining("doc.pdf"));
  });

  it("não mostra placeholder quando pdf está disponível", () => {
    render(<PdfViewer pdfUrl="http://test/doc.pdf" />);
    expect(screen.queryByText(/compile um arquivo .tex/)).not.toBeInTheDocument();
  });

  it("mostra 'compilando...' quando isCompiling é true", () => {
    render(<PdfViewer pdfUrl={null} isCompiling={true} />);
    expect(screen.getByText("compilando...")).toBeInTheDocument();
  });

  it("não mostra 'compilando...' quando isCompiling é false", () => {
    render(<PdfViewer pdfUrl={null} isCompiling={false} />);
    expect(screen.queryByText("compilando...")).not.toBeInTheDocument();
  });

  it("mostra header 'preview'", () => {
    render(<PdfViewer pdfUrl={null} />);
    expect(screen.getByText("preview")).toBeInTheDocument();
  });
});
