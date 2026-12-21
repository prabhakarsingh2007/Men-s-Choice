"""
MEN'S CHOICE — Pure-Python A4 PDF Invoice / Bill Generator.

Generates a clean, standards-compliant PDF 1.4 retail invoice for an Order
using Type1 Helvetica / Helvetica-Bold fonts with zero external dependencies.
"""

from datetime import timedelta, timezone
from decimal import Decimal
import textwrap

IST_TZ = timezone(timedelta(hours=5, minutes=30))

PAGE_WIDTH = 595.28
PAGE_HEIGHT = 841.89
MARGIN_X = 42.0
CONTENT_RIGHT = PAGE_WIDTH - MARGIN_X
CONTENT_WIDTH = CONTENT_RIGHT - MARGIN_X


def _pdf_safe_text(value) -> str:
    """Normalize text for PDF WinAnsi Type1 strings and escape special chars."""
    if value is None:
        return ''
    text = str(value)
    replacements = {
        '\u20b9': 'Rs. ',
        '\u2013': '-',
        '\u2014': '-',
        '\u2018': "'",
        '\u2019': "'",
        '\u201c': '"',
        '\u201d': '"',
        '\u2022': '*',
        '\r': ' ',
        '\n': ' ',
        '\t': ' ',
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    text = text.encode('latin-1', errors='replace').decode('latin-1')
    return text.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')


def _format_inr(amount) -> str:
    """Format Decimal/numeric amount as Rs. X,XX,XXX.XX."""
    try:
        val = Decimal(str(amount or '0'))
    except Exception:
        val = Decimal('0')
    sign = '-' if val < 0 else ''
    val = abs(val).quantize(Decimal('0.01'))
    whole, frac = f"{val:.2f}".split('.')
    if len(whole) > 3:
        last3 = whole[-3:]
        rest = whole[:-3]
        groups = []
        while len(rest) > 2:
            groups.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.append(rest)
        formatted_whole = ','.join(reversed(groups)) + ',' + last3
    else:
        formatted_whole = whole
    return f"{sign}Rs. {formatted_whole}.{frac}"


def _format_ist_datetime(dt) -> str:
    if not dt:
        return 'N/A'
    return dt.astimezone(IST_TZ).strftime('%d %b %Y, %I:%M %p IST')


def _wrap_lines(text: str, width_chars: int) -> list[str]:
    clean = ' '.join(str(text or '').split())
    if not clean:
        return ['']
    return textwrap.wrap(clean, width=max(10, width_chars)) or ['']


class _PdfCanvas:
    """Minimal multi-page PDF 1.4 canvas supporting rectangles, lines, and aligned text."""

    def __init__(self):
        self.pages: list[list[str]] = []
        self._current: list[str] = []
        self.new_page()

    def new_page(self):
        self._current = []
        self.pages.append(self._current)

    def set_fill_rgb(self, r: float, g: float, b: float):
        self._current.append(f"{r:.3f} {g:.3f} {b:.3f} rg")

    def set_stroke_rgb(self, r: float, g: float, b: float):
        self._current.append(f"{r:.3f} {g:.3f} {b:.3f} RG")

    def fill_rect(self, x: float, y_top: float, w: float, h: float, rgb: tuple[float, float, float]):
        y_bottom = PAGE_HEIGHT - y_top - h
        self._current.append(
            f"q {rgb[0]:.3f} {rgb[1]:.3f} {rgb[2]:.3f} rg {x:.2f} {y_bottom:.2f} {w:.2f} {h:.2f} re f Q"
        )

    def stroke_rect(self, x: float, y_top: float, w: float, h: float, rgb: tuple[float, float, float], lw: float = 0.75):
        y_bottom = PAGE_HEIGHT - y_top - h
        self._current.append(
            f"q {lw:.2f} w {rgb[0]:.3f} {rgb[1]:.3f} {rgb[2]:.3f} RG {x:.2f} {y_bottom:.2f} {w:.2f} {h:.2f} re S Q"
        )

    def line(self, x1: float, y1_top: float, x2: float, y2_top: float, rgb: tuple[float, float, float] = (0.85, 0.87, 0.90), lw: float = 0.75):
        y1 = PAGE_HEIGHT - y1_top
        y2 = PAGE_HEIGHT - y2_top
        self._current.append(
            f"q {lw:.2f} w {rgb[0]:.3f} {rgb[1]:.3f} {rgb[2]:.3f} RG {x1:.2f} {y1:.2f} m {x2:.2f} {y2:.2f} l S Q"
        )

    def text(
        self,
        x: float,
        y_top: float,
        content: str,
        *,
        font: str = 'F1',
        size: float = 9.5,
        rgb: tuple[float, float, float] = (0.09, 0.09, 0.11),
        align: str = 'left',
    ):
        safe = _pdf_safe_text(content)
        y = PAGE_HEIGHT - y_top
        if align == 'right':
            # Approximate Helvetica glyph width (~0.52 * size) with slight bold allowance
            factor = 0.545 if font == 'F2' else 0.505
            approx_w = len(str(content or '')) * size * factor
            x = x - approx_w
        elif align == 'center':
            factor = 0.545 if font == 'F2' else 0.505
            approx_w = len(str(content or '')) * size * factor
            x = x - (approx_w / 2.0)

        self._current.append(
            f"BT /{font} {size:.2f} Tf {rgb[0]:.3f} {rgb[1]:.3f} {rgb[2]:.3f} rg 1 0 0 1 {x:.2f} {y:.2f} Tm ({safe}) Tj ET"
        )

    def build(self) -> bytes:
        objects: list[bytes] = []

        def add_obj(body: bytes) -> int:
            objects.append(body)
            return len(objects)

        font_regular_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
        font_bold_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")
        pages_placeholder_idx = len(objects)
        objects.append(b"")  # Placeholder for /Pages root object
        pages_root_id = pages_placeholder_idx + 1

        page_ids: list[int] = []
        for stream_cmds in self.pages:
            stream_bytes = ('\n'.join(stream_cmds)).encode('latin-1', errors='replace')
            content_id = add_obj(
                f"<< /Length {len(stream_bytes)} >>\nstream\n".encode('ascii')
                + stream_bytes
                + b"\nendstream"
            )
            page_dict = (
                f"<< /Type /Page /Parent {pages_root_id} 0 R "
                f"/MediaBox [0 0 {PAGE_WIDTH:.2f} {PAGE_HEIGHT:.2f}] "
                f"/Resources << /Font << /F1 {font_regular_id} 0 R /F2 {font_bold_id} 0 R >> >> "
                f"/Contents {content_id} 0 R >>"
            ).encode('ascii')
            page_ids.append(add_obj(page_dict))

        kids_str = ' '.join(f"{pid} 0 R" for pid in page_ids)
        objects[pages_placeholder_idx] = (
            f"<< /Type /Pages /Kids [{kids_str}] /Count {len(page_ids)} >>"
        ).encode('ascii')

        catalog_id = add_obj(f"<< /Type /Catalog /Pages {pages_root_id} 0 R >>".encode('ascii'))

        chunks: list[bytes] = [b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"]
        offsets: list[int] = [0]
        cursor = len(chunks[0])

        for idx, obj_body in enumerate(objects, start=1):
            offsets.append(cursor)
            entry = f"{idx} 0 obj\n".encode('ascii') + obj_body + b"\nendobj\n"
            chunks.append(entry)
            cursor += len(entry)

        xref_offset = cursor
        xref_lines = [f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode('ascii')]
        for off in offsets[1:]:
            xref_lines.append(f"{off:010d} 00000 n \n".encode('ascii'))

        trailer = (
            f"trailer\n<< /Size {len(objects) + 1} /Root {catalog_id} 0 R >>\n"
            f"startxref\n{xref_offset}\n%%EOF\n"
        ).encode('ascii')

        chunks.extend(xref_lines)
        chunks.append(trailer)
        return b''.join(chunks)


def _draw_header(canvas: _PdfCanvas, order) -> float:
    """Draw MEN'S CHOICE dark header band and return next Y coordinate."""
    canvas.fill_rect(MARGIN_X, 34, CONTENT_WIDTH, 66, (0.08, 0.08, 0.09))
    canvas.text(MARGIN_X + 18, 62, "MEN'S CHOICE", font='F2', size=18, rgb=(1, 1, 1))
    canvas.text(MARGIN_X + 18, 79, "YOUR STYLE. YOUR CHOICE.  |  menschoice.in", font='F1', size=8.5, rgb=(0.78, 0.80, 0.84))

    canvas.text(CONTENT_RIGHT - 18, 59, "TAX INVOICE / ORDER BILL", font='F2', size=11.5, rgb=(1, 1, 1), align='right')
    canvas.text(
        CONTENT_RIGHT - 18,
        77,
        f"Invoice #INV-{order.order_number}",
        font='F1',
        size=8.5,
        rgb=(0.82, 0.84, 0.88),
        align='right',
    )
    return 118.0


def _draw_table_header(canvas: _PdfCanvas, y: float) -> float:
    canvas.fill_rect(MARGIN_X, y, CONTENT_WIDTH, 22, (0.12, 0.13, 0.15))
    canvas.text(MARGIN_X + 10, y + 14.5, "#", font='F2', size=8.5, rgb=(1, 1, 1))
    canvas.text(MARGIN_X + 34, y + 14.5, "PRODUCT DESCRIPTION", font='F2', size=8.5, rgb=(1, 1, 1))
    canvas.text(MARGIN_X + 265, y + 14.5, "VARIANT", font='F2', size=8.5, rgb=(1, 1, 1))
    canvas.text(MARGIN_X + 365, y + 14.5, "QTY", font='F2', size=8.5, rgb=(1, 1, 1), align='right')
    canvas.text(MARGIN_X + 435, y + 14.5, "UNIT PRICE", font='F2', size=8.5, rgb=(1, 1, 1), align='right')
    canvas.text(CONTENT_RIGHT - 10, y + 14.5, "AMOUNT", font='F2', size=8.5, rgb=(1, 1, 1), align='right')
    return y + 22.0


def build_order_invoice_pdf(order) -> bytes:
    """
    Build a complete PDF invoice for a Store Order instance.
    Expects `order.items.all()` (or prefetched items) and `order.user`.
    """
    canvas = _PdfCanvas()
    y = _draw_header(canvas, order)

    # Customer & Order Metadata two-column cards
    card_top = y
    left_w = 252.0
    right_x = MARGIN_X + left_w + 14.0
    right_w = CONTENT_WIDTH - left_w - 14.0

    addr_lines = _wrap_lines(order.shipping_address, 40)
    city_line = ', '.join(p for p in [order.shipping_city, order.shipping_state] if p)
    if order.shipping_pincode:
        city_line = f"{city_line} - {order.shipping_pincode}".strip(' -')

    customer_email = order.user.email if getattr(order, 'user', None) and order.user.email else ''
    left_rows = [
        ("Billed & Shipped To:", True),
        (order.shipping_name or 'Valued Customer', True),
        *[(ln, False) for ln in addr_lines],
        (city_line or 'India', False),
        (f"Phone: {order.shipping_phone}" if order.shipping_phone else '', False),
        (f"Email: {customer_email}" if customer_email else '', False),
    ]
    left_rows = [row for row in left_rows if row[0]]

    pay_method = (order.payment_method or 'COD').upper()
    pay_status = (order.payment_status or 'PENDING').replace('_', ' ')
    ord_status = (order.status or 'PROCESSING').replace('_', ' ')

    meta_rows = [
        ("Order Number:", order.order_number),
        ("Order Date:", _format_ist_datetime(order.created_at)),
        ("Order Status:", ord_status),
        ("Payment Method:", "Online (Razorpay)" if pay_method == 'RAZORPAY' else "Cash on Delivery"),
        ("Payment Status:", pay_status),
    ]
    if order.razorpay_payment_id:
        meta_rows.append(("Payment ID:", order.razorpay_payment_id))
    if order.shiprocket_awb:
        meta_rows.append(("AWB Tracking:", order.shiprocket_awb))

    card_h = max(len(left_rows) * 13.5 + 22.0, len(meta_rows) * 15.0 + 36.0, 114.0)
    canvas.fill_rect(MARGIN_X, card_top, left_w, card_h, (0.975, 0.980, 0.988))
    canvas.stroke_rect(MARGIN_X, card_top, left_w, card_h, (0.86, 0.88, 0.92))
    canvas.fill_rect(right_x, card_top, right_w, card_h, (0.975, 0.980, 0.988))
    canvas.stroke_rect(right_x, card_top, right_w, card_h, (0.86, 0.88, 0.92))

    cy = card_top + 18.0
    for idx, (line_text, is_bold) in enumerate(left_rows):
        color = (0.39, 0.43, 0.49) if idx == 0 else (0.09, 0.09, 0.11)
        size = 8.0 if idx == 0 else (9.8 if idx == 1 else 8.6)
        canvas.text(MARGIN_X + 12, cy, line_text, font='F2' if is_bold else 'F1', size=size, rgb=color)
        cy += 13.5

    my = card_top + 18.0
    canvas.text(right_x + 12, my, "ORDER & PAYMENT SUMMARY", font='F2', size=8.0, rgb=(0.39, 0.43, 0.49))
    my += 16.0
    for label, val in meta_rows:
        canvas.text(right_x + 12, my, label, font='F1', size=8.5, rgb=(0.39, 0.43, 0.49))
        canvas.text(right_x + right_w - 12, my, val, font='F2', size=8.5, rgb=(0.09, 0.09, 0.11), align='right')
        my += 14.5

    y = card_top + card_h + 22.0
    y = _draw_table_header(canvas, y)

    items = list(order.items.all())
    for idx, item in enumerate(items, start=1):
        name_lines = _wrap_lines(item.product_name, 38)
        variant_str = f"Size: {item.size} / {item.color}"
        row_h = max(24.0, len(name_lines) * 12.5 + 11.0)

        # Page break if approaching footer margin
        if y + row_h > PAGE_HEIGHT - 170:
            canvas.new_page()
            y = _draw_header(canvas, order)
            y = _draw_table_header(canvas, y)

        if idx % 2 == 0:
            canvas.fill_rect(MARGIN_X, y, CONTENT_WIDTH, row_h, (0.98, 0.985, 0.99))

        text_y = y + 15.0
        canvas.text(MARGIN_X + 10, text_y, str(idx), font='F1', size=8.8, rgb=(0.35, 0.38, 0.43))
        for n_i, n_line in enumerate(name_lines):
            canvas.text(MARGIN_X + 34, text_y + (n_i * 12.0), n_line, font='F2' if n_i == 0 else 'F1', size=9.0)

        canvas.text(MARGIN_X + 265, text_y, variant_str[:22], font='F1', size=8.4, rgb=(0.32, 0.36, 0.42))
        canvas.text(MARGIN_X + 365, text_y, str(item.quantity), font='F1', size=9.0, align='right')
        canvas.text(MARGIN_X + 435, text_y, _format_inr(item.unit_price), font='F1', size=8.8, align='right')
        canvas.text(CONTENT_RIGHT - 10, text_y, _format_inr(item.subtotal), font='F2', size=9.0, align='right')

        y += row_h
        canvas.line(MARGIN_X, y, CONTENT_RIGHT, y, (0.90, 0.91, 0.94), lw=0.5)

    # Ensure summary fits on current page
    if y + 145 > PAGE_HEIGHT - 60:
        canvas.new_page()
        y = _draw_header(canvas, order)

    y += 18.0
    box_w = 228.0
    box_x = CONTENT_RIGHT - box_w
    delivery_val = Decimal(str(order.delivery_charge or '0'))
    discount_val = Decimal(str(order.discount or '0'))

    summary_lines = [
        ("Subtotal", _format_inr(order.subtotal)),
        ("Delivery Charge", "FREE" if delivery_val == 0 else _format_inr(delivery_val)),
    ]
    if discount_val > 0:
        summary_lines.append(("Discount", f"- {_format_inr(discount_val)}"))

    box_h = len(summary_lines) * 16.0 + 44.0
    canvas.fill_rect(box_x, y, box_w, box_h, (0.975, 0.980, 0.988))
    canvas.stroke_rect(box_x, y, box_w, box_h, (0.86, 0.88, 0.92))

    sy = y + 18.0
    for s_label, s_val in summary_lines:
        canvas.text(box_x + 12, sy, s_label, font='F1', size=9.0, rgb=(0.35, 0.38, 0.43))
        canvas.text(box_x + box_w - 12, sy, s_val, font='F1', size=9.0, rgb=(0.09, 0.09, 0.11), align='right')
        sy += 16.0

    canvas.line(box_x + 10, sy - 4, box_x + box_w - 10, sy - 4, (0.78, 0.80, 0.85), lw=0.8)
    sy += 12.0
    canvas.text(box_x + 12, sy, "GRAND TOTAL", font='F2', size=10.5, rgb=(0.06, 0.07, 0.09))
    canvas.text(box_x + box_w - 12, sy, _format_inr(order.total_amount), font='F2', size=11.0, rgb=(0.06, 0.07, 0.09), align='right')

    # Footer declaration
    footer_y = PAGE_HEIGHT - 64.0
    canvas.line(MARGIN_X, footer_y - 12, CONTENT_RIGHT, footer_y - 12, (0.88, 0.90, 0.93), lw=0.6)
    canvas.text(
        MARGIN_X,
        footer_y + 4,
        "Thank you for shopping with MEN'S CHOICE. This is a computer-generated invoice and does not require a physical signature.",
        font='F1',
        size=8.2,
        rgb=(0.42, 0.45, 0.50),
    )
    canvas.text(
        MARGIN_X,
        footer_y + 18,
        "Support: support@menschoice.in  |  https://menschoice.in",
        font='F1',
        size=8.0,
        rgb=(0.50, 0.54, 0.59),
    )

    return canvas.build()
