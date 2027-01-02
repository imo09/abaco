"""Genera i PDF di prova: un modulo con campi, una scansione senza testo, un file protetto. Dati inventati.   python3 prova/genera-pdf.py"""
import io
import pathlib

import pypdfium2
from pypdf import PdfReader, PdfWriter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.platypus import Table

QUI = pathlib.Path(__file__).parent / 'file'
L, A = A4


def modulo():
    b = io.BytesIO()
    c = canvas.Canvas(b, pagesize=A4, invariant=1)
    c.setTitle('Richiesta di fornitura')
    c.setFont('Helvetica-Bold', 18); c.drawString(60, A - 70, 'Richiesta di fornitura')
    c.setFont('Helvetica', 11)
    f = c.acroForm
    righe = [('Ragione sociale', 'ragione_sociale', 'Nome della ditta che chiede la fornitura'), ('Città', 'citta', ''), ('Importo in euro', 'importo', ''), ('Data della consegna', 'data', 'gg/mm/aaaa')]
    for i, (etichetta, nome, aiuto) in enumerate(righe):
        y = A - 120 - i * 34
        c.drawString(60, y, etichetta)
        f.textfield(name=nome, tooltip=aiuto or None, x=200, y=y - 6, width=260, height=20, borderWidth=1, maxlen=10 if nome == 'data' else 100)
    c.drawString(60, A - 262, 'Regione')
    f.choice(name='regione', value='LAZ', options=[('Lazio', 'LAZ'), ('Umbria', 'UMB'), ('Toscana', 'TOS')], x=200, y=A - 268, width=120, height=20, borderWidth=1)
    f.checkbox(name='accetto', x=60, y=A - 308, size=16, buttonStyle='check'); c.drawString(84, A - 304, 'Accetto le condizioni di fornitura')
    c.drawString(60, A - 340, 'Trasporto')
    for i, v in enumerate(['incluso', 'escluso']):
        f.radio(name='trasporto', value=v, selected=False, x=200 + i * 110, y=A - 344, size=14); c.drawString(220 + i * 110, A - 340, v)
    f.textfield(name='codice', value='MF-7', x=200, y=A - 388, width=120, height=20, borderWidth=1, fieldFlags='readOnly'); c.drawString(60, A - 382, 'Codice')
    c.drawString(60, A - 440, 'Firma'); c.line(200, A - 440, 420, A - 440)
    c.showPage()
    c.setFont('Helvetica-Bold', 14); c.drawString(60, A - 70, 'Condizioni')
    c.setFont('Helvetica', 11)
    for i, r in enumerate(['La consegna avviene entro 30 giorni dall\'ordine presso il magazzino', 'della Ditta Esempio. Il pagamento è a 60 giorni.', '', '1. I colli sono etichettati.', '2. I resi si accettano entro 14 giorni.']):
        c.drawString(60, A - 95 - i * 16, r)
    t = Table([['Voce', 'Quantità', 'Importo'], ['Cemento', '12', '1.234,50'], ['Acciaio', '8', '2.600,00'], ['Totale', '', '3.834,50']], colWidths=[140, 90, 110])
    t.setStyle([('GRID', (0, 0), (-1, -1), .5, colors.grey), ('BACKGROUND', (0, 0), (-1, 0), colors.lightgrey), ('ALIGN', (1, 0), (-1, -1), 'RIGHT')])
    t.wrapOn(c, L, A); t.drawOn(c, 60, A - 270)
    c.drawString(60, A - 320, 'Giorno di consegna')
    f.listbox(name='giorno', value='Lunedì', options=['Lunedì', 'Giovedì'], x=200, y=A - 340, width=120, height=36, borderWidth=1)
    c.save()
    return b.getvalue()


def scansione(pdf):
    """La seconda pagina del modulo come fotografia: nessun testo da leggere."""
    b = io.BytesIO()
    pypdfium2.PdfDocument(pdf)[1].render(scale=1.5).to_pil().convert('L').save(b, 'PDF', resolution=108, quality=60)
    return b.getvalue()


def protetto(pdf):
    w = PdfWriter(clone_from=PdfReader(io.BytesIO(pdf))); b = io.BytesIO()
    w.encrypt('prova', algorithm='AES-128'); w.write(b)
    return b.getvalue()


m = modulo()
for nome, dati in (('modulo.pdf', m), ('scansione.pdf', scansione(m)), ('protetto.pdf', protetto(m))):
    (QUI / nome).write_bytes(dati); print(nome, len(dati))
