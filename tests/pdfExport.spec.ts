import { describe, expect, it } from 'vitest';
import { buildPageSizeCss, buildPdfFilename } from '../src/utils/pdfExport';

describe('buildPageSizeCss (ISO 216 & US Letter)', () => {
  it('generates A4 portrait CSS with 12mm margins', () => {
    expect(buildPageSizeCss('A4')).toBe('@page { size: A4 portrait; margin: 12mm; }');
  });

  it('generates US Letter portrait CSS with 0.5in margins', () => {
    expect(buildPageSizeCss('LETTER')).toBe('@page { size: letter portrait; margin: 0.5in; }');
  });
});

describe('buildPdfFilename', () => {
  it('builds a sanitized filename combining document number and client', () => {
    expect(
      buildPdfFilename({
        mode: 'invoice',
        documentNumber: 'INV-0042',
        client: {
          name: 'Elena Reyes',
          company: 'Harborview / Coffee?',
          email: '',
          phone: '',
          address: '',
        },
      }),
    ).toBe('INV-0042-Harborview-Coffee.pdf');
  });

  it('falls back to document number or prefix default when client is blank', () => {
    expect(
      buildPdfFilename({
        mode: 'quotation',
        documentNumber: 'QT-0007',
        client: { name: '', company: '', email: '', phone: '', address: '' },
      }),
    ).toBe('QT-0007.pdf');

    expect(
      buildPdfFilename({
        mode: 'quotation',
        documentNumber: '   ',
        client: { name: '', company: '', email: '', phone: '', address: '' },
      }),
    ).toBe('QT-0001.pdf');
  });
});
