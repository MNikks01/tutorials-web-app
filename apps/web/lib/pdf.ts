import { PDFDocument, StandardFonts, type PDFFont } from 'pdf-lib'

export interface PdfSection {
  heading: string
  body: string
}

/** Strip common Markdown syntax to readable plain text for PDF rendering. */
function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```\w*/g, '').trim())
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*|\*|`|_/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[^\x20-\x7E\n]/g, '')
    .trim()
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let current = ''
    for (const word of paragraph.split(/\s+/)) {
      const candidate = current ? `${current} ${word}` : word
      if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
        lines.push(current)
        current = word
      } else {
        current = candidate
      }
    }
    lines.push(current)
  }
  return lines
}

/** Render a document (title + sections) to a simple, multi-page PDF. */
export async function buildPdf(title: string, sections: PdfSection[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)

  const pageWidth = 595
  const pageHeight = 842
  const margin = 50
  const maxWidth = pageWidth - margin * 2

  let page = pdf.addPage([pageWidth, pageHeight])
  let y = pageHeight - margin

  const write = (text: string, f: PDFFont, size: number, gap: number) => {
    for (const ln of wrap(text, f, size, maxWidth)) {
      if (y < margin) {
        page = pdf.addPage([pageWidth, pageHeight])
        y = pageHeight - margin
      }
      page.drawText(ln, { x: margin, y, size, font: f })
      y -= size + gap
    }
  }

  write(title, bold, 20, 8)
  y -= 10
  for (const section of sections) {
    write(section.heading, bold, 14, 6)
    write(stripMarkdown(section.body), font, 11, 4)
    y -= 12
  }

  return pdf.save()
}
