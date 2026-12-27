declare module 'html2pdf.js' {
  export interface Html2PdfOptions {
    margin?: number | [number, number] | [number, number, number, number];
    filename?: string;
    image?: { type?: 'jpeg' | 'png' | 'webp'; quality?: number };
    html2canvas?: {
      scale?: number;
      useCORS?: boolean;
      allowTaint?: boolean;
      backgroundColor?: string;
      logging?: boolean;
      scrollX?: number;
      scrollY?: number;
      windowWidth?: number;
      windowHeight?: number;
      onclone?: (clonedDocument: Document, element: HTMLElement) => void;
    };
    jsPDF?: {
      unit?: 'mm' | 'in' | 'pt' | 'px' | 'cm';
      format?: 'a4' | 'letter' | [number, number];
      orientation?: 'portrait' | 'landscape';
    };
    pagebreak?: {
      mode?: Array<'avoid-all' | 'css' | 'legacy'>;
      avoid?: string | string[];
      before?: string | string[];
      after?: string | string[];
    };
  }

  export interface Html2PdfWorker {
    set(options: Html2PdfOptions): Html2PdfWorker;
    from(source: HTMLElement | string): Html2PdfWorker;
    save(filename?: string): Promise<void>;
  }

  export type Html2PdfFactory = () => Html2PdfWorker;

  const html2pdf: Html2PdfFactory;
  export default html2pdf;
}
