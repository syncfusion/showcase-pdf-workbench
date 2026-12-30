#!/usr/bin/env python3
"""Builds the sample documents used by the app.

sample.pdf      three pages
  Page 1  text, with a highlight and an underline annotation
  Page 2  floor plan to scale, with shape and measurement annotations
  Page 3  membership form with real, fillable form fields
sample-v2.pdf   a changed copy of sample.pdf, used by the Compare sample pair.
                Page 1 has one changed line, one removed line and one added line.
sample-pii.pdf  two pages for the Share-Safe (Sanitize) flow. Every name, number
                and address is made up (example.test addresses, 555-01xx phone
                numbers). It also carries file-level properties on purpose: an
                author, title, subject, keywords, creator, producer, dates, three
                custom properties, an XMP packet and one attached file, so the
                clean copy has something to remove.
  Page 1  account summary with contact details and a paragraph that repeats them
  Page 2  transactions and an internal note

The PDF is written by hand so the repository stays free of extra packages.
Run it with `python scripts/make-samples.py`; it rewrites public/sample*.pdf.
"""

import zlib
from pathlib import Path

PAGE_WIDTH = 595
PAGE_HEIGHT = 842

# Glyph widths of Helvetica (WinAnsi, codes 32-126) from the standard AFM, in
# 1/1000 em. Used to place the markup annotations exactly over their text.
HELVETICA_WIDTHS = [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
]


def text_width(text, size):
    return sum(HELVETICA_WIDTHS[ord(c) - 32] for c in text) * size / 1000.0


class Page:
    """Content stream operators plus the annotations and fields of one page."""

    def __init__(self):
        self.content = []
        # Each entry is a dict that build_pdf turns into an annotation object.
        self.annotations = []

    def text(self, x, y, size, text, font="F1"):
        escaped = text.replace("\\", r"\\").replace("(", r"\(").replace(")", r"\)")
        self.content.append(
            "BT /%s %d Tf 1 0 0 1 %d %d Tm (%s) Tj ET" % (font, size, x, y, escaped)
        )

    def line(self, x1, y1, x2, y2, width=1):
        self.content.append("%d w %d %d m %d %d l S" % (width, x1, y1, x2, y2))

    def rect(self, x, y, width, height, line_width=1):
        self.content.append("%d w %d %d %d %d re S" % (line_width, x, y, width, height))

    def fill_rect(self, x, y, width, height, gray=0.9):
        self.content.append("%.3f g %d %d %d %d re f 0 g" % (gray, x, y, width, height))

    def markup(self, subtype, x, y, size, text, color, contents):
        """A text markup annotation that covers `text` drawn at (x, y)."""
        width = text_width(text, size)
        bottom = y - size * 0.25
        top = y + size * 0.95
        self.annotations.append({
            "kind": "markup",
            "subtype": subtype,
            "rect": (x, bottom, x + width, top),
            "color": color,
            "contents": contents,
        })

    def stream(self):
        return "\n".join(self.content).encode("latin-1")


# ---------------------------------------------------------------- page 1

INTRO = [
    "The Syncfusion PDF Viewer is a lightweight and modular component",
    "for viewing and printing PDF files. It provides the best viewing",
    "experience with core interactions such as zooming, scrolling, text",
    "searching, text selection and text copying. The thumbnail, bookmark,",
    "hyperlink and table of contents support provides easy navigation",
    "within and outside the PDF files.",
]

ANNOTATIONS_TEXT = [
    "The highlight and the underline below were added to this file when it",
    "was generated, so they open with the document. Annotations add extra",
    "information to a point in a document. Select one in Annotate mode to",
    "change its colour, move it, add a comment or delete it.",
]


def build_page_text(revised=False):
    page = Page()
    page.text(60, 740, 28, "Syncfusion PDF Editor")
    page.line(60, 730, 535, 730, 2)

    intro = list(INTRO)
    if revised:
        # A changed line and a removed line, so the Compare sample shows both
        # the "removed" (red) and the "added" (green) colours.
        intro[0] = "The Syncfusion PDF Viewer is a fast and modular component"
        del intro[5]

    y = 690
    for line in intro:
        page.text(60, y, 12, line)
        y -= 18

    # The heading keeps the same position in both versions.
    y = 690 - 18 * len(INTRO)
    page.text(60, y - 20, 20, "Annotations")
    page.line(60, y - 30, 535, y - 30, 2)

    y -= 70
    for line in ANNOTATIONS_TEXT:
        page.text(60, y, 12, line)
        y -= 18

    page.text(60, y - 20, 16, "Text Markup Annotation", "F2")
    y -= 60
    page.text(60, y, 12, "Highlight Text", "F2")
    y -= 30
    highlighted = "This sentence has a yellow highlight annotation."
    page.text(60, y, 12, highlighted)
    page.markup("Highlight", 60, y, 12, highlighted, (1, 0.89, 0.2), "Sample highlight")
    y -= 30
    page.text(60, y, 12, "Underline Text", "F2")
    y -= 30
    underlined = "This sentence has a red underline annotation."
    page.text(60, y, 12, underlined)
    page.markup("Underline", 60, y, 12, underlined, (0.85, 0.1, 0.1), "Sample underline")

    if revised:
        page.text(
            60, 120, 12,
            "Revised: the first paragraph now says \"fast\", and its last line was removed."
        )

    return page


# ---------------------------------------------------------------- page 2
#
# The plan is drawn to scale, 1 in = 10 ft (7.2 pt = 1 ft), on a 5 ft grid:
# the building is 60 ft wide (x 81-513) and 70 ft deep (y 150-654).
#
#   y 438-654  Office (25 ft)        | Meeting room (35 ft)
#   y 294-438  Reception (25 ft)     | Lobby (35 ft), main entrance on the right
#   y 150-294  Studio (40 ft)                 | Storage (20 ft)

PT_PER_FT = 7.2
LEFT, RIGHT, BOTTOM, TOP = 81, 513, 150, 654
ROW_TOP, ROW_MID = 438, 294   # walls between the three rows
COL_UPPER, COL_LOWER = 261, 369  # Office/Meeting and Reception/Lobby; Studio/Storage

SCALE = "1 in = 10 ft"
MEASURE = (
    "/Measure << /Type /Measure /R (%s) "
    # The PDF Viewer multiplies the X factor (points to inches) by the ratio
    # (1 in = 10 ft), and labels the result with the X unit, so X says "ft".
    "/X [<< /Type /NumberFormat /U (ft) /C %.8f /D 100 /F /D /FD false >>] "
    "/D [<< /Type /NumberFormat /U (ft) /C 1 /D 100 /F /D /FD false >>] "
    "/A [<< /Type /NumberFormat /U (sq ft) /C 1 /D 100 /F /D /FD false >>] /T [] /V [] >>"
    % (SCALE, 1 / 72)
)


def feet(points):
    return points / PT_PER_FT


def fmt(value):
    return ("%.2f" % value).rstrip("0").rstrip(".")


def wall(page, segments, width):
    """Wall segments; the gaps between them are the doorways."""
    page.content.append("%g w" % width)
    for (x1, y1), (x2, y2) in segments:
        page.content.append("%g %g m %g %g l S" % (x1, y1, x2, y2))


def door(page, hinge, along, swing, width=25):
    """A door leaf and its swing arc. `along` points across the doorway,
    `swing` into the room the door opens into."""
    hx, hy = hinge
    ax, ay = along
    sx, sy = swing
    k = 0.5523 * width
    closed = (hx + ax * width, hy + ay * width)
    opened = (hx + sx * width, hy + sy * width)
    page.content.append("0.75 w %g %g m %g %g l S" % (hx, hy, opened[0], opened[1]))
    page.content.append(
        "[2 2] 0 d %g %g m %g %g %g %g %g %g c S [] 0 d"
        % (closed[0], closed[1],
           closed[0] + sx * k, closed[1] + sy * k,
           opened[0] + ax * k, opened[1] + ay * k,
           opened[0], opened[1])
    )


def window(page, start, end):
    """A window in an outer wall: the wall is opened and drawn as two thin lines."""
    (x1, y1), (x2, y2) = start, end
    horizontal = y1 == y2
    if horizontal:
        page.content.append("1 g %g %g %g %g re f 0 g" % (x1, y1 - 3, x2 - x1, 6))
        page.content.append("0.75 w %g %g m %g %g l S %g %g m %g %g l S" % (x1, y1 + 2, x2, y2 + 2, x1, y1 - 2, x2, y2 - 2))
        page.content.append("0.75 w %g %g m %g %g l S %g %g m %g %g l S" % (x1, y1 - 3, x1, y1 + 3, x2, y2 - 3, x2, y2 + 3))
    else:
        page.content.append("1 g %g %g %g %g re f 0 g" % (x1 - 3, y1, 6, y2 - y1))
        page.content.append("0.75 w %g %g m %g %g l S %g %g m %g %g l S" % (x1 + 2, y1, x2 + 2, y2, x1 - 2, y1, x2 - 2, y2))
        page.content.append("0.75 w %g %g m %g %g l S %g %g m %g %g l S" % (x1 - 3, y1, x1 + 3, y1, x2 - 3, y2, x2 + 3, y2))


def furniture(page, x, y, width, height, gray=0.92):
    page.content.append("%.3f g 0.75 w %g %g %g %g re B 0 g" % (gray, x, y, width, height))


def round_table(page, cx, cy, r, gray=0.92):
    k = 0.5523 * r
    page.content.append(
        "%.3f g 0.75 w %g %g m "
        "%g %g %g %g %g %g c %g %g %g %g %g %g c "
        "%g %g %g %g %g %g c %g %g %g %g %g %g c B 0 g"
        % (gray, cx + r, cy,
           cx + r, cy + k, cx + k, cy + r, cx, cy + r,
           cx - k, cy + r, cx - r, cy + k, cx - r, cy,
           cx - r, cy - k, cx - k, cy - r, cx, cy - r,
           cx + k, cy - r, cx + r, cy - k, cx + r, cy)
    )


def shape(page, subtype, subject, rect, color, contents, extra=""):
    page.annotations.append({
        "kind": "shape", "subtype": subtype, "subject": subject, "rect": rect,
        "color": color, "contents": contents, "extra": extra,
    })


def build_page_floor_plan():
    page = Page()
    page.text(60, 740, 22, "Floor plan")
    page.line(60, 730, 535, 730, 2)
    page.content.append("2 J")  # square line ends, so wall corners close

    # Outer walls, with the main entrance in the Lobby's right wall.
    wall(page, [
        ((LEFT, BOTTOM), (RIGHT, BOTTOM)),
        ((RIGHT, BOTTOM), (RIGHT, 340)),
        ((RIGHT, 380), (RIGHT, TOP)),
        ((RIGHT, TOP), (LEFT, TOP)),
        ((LEFT, TOP), (LEFT, BOTTOM)),
    ], 4)

    # Interior walls. Each gap is a doorway.
    wall(page, [
        # Office and Meeting room above, Reception and Lobby below
        ((LEFT, ROW_TOP), (150, ROW_TOP)), ((175, ROW_TOP), (360, ROW_TOP)), ((385, ROW_TOP), (RIGHT, ROW_TOP)),
        # Reception and Lobby above, Studio and Storage below
        ((LEFT, ROW_MID), (300, ROW_MID)), ((325, ROW_MID), (430, ROW_MID)), ((455, ROW_MID), (RIGHT, ROW_MID)),
        # Office | Meeting room, and Reception | Lobby
        ((COL_UPPER, TOP), (COL_UPPER, ROW_TOP)),
        ((COL_UPPER, ROW_TOP), (COL_UPPER, 375)), ((COL_UPPER, 350), (COL_UPPER, ROW_MID)),
        # Studio | Storage
        ((COL_LOWER, ROW_MID), (COL_LOWER, BOTTOM)),
    ], 2.5)

    # Doors: Office, Meeting room, Studio and Storage open off the Lobby or
    # Reception; the main entrance is a double door.
    door(page, (150, ROW_TOP), (1, 0), (0, 1))      # Reception -> Office
    door(page, (385, ROW_TOP), (-1, 0), (0, 1))     # Lobby -> Meeting room
    door(page, (COL_UPPER, 375), (0, -1), (1, 0))   # Reception <-> Lobby
    door(page, (300, ROW_MID), (1, 0), (0, -1))     # Lobby -> Studio
    door(page, (455, ROW_MID), (-1, 0), (0, -1))    # Lobby -> Storage
    door(page, (RIGHT, 340), (0, 1), (-1, 0), 20)   # main entrance, lower leaf
    door(page, (RIGHT, 380), (0, -1), (-1, 0), 20)  # main entrance, upper leaf

    # Windows in the outer walls.
    window(page, (120, TOP), (200, TOP))
    window(page, (300, TOP), (360, TOP))
    window(page, (420, TOP), (480, TOP))
    window(page, (LEFT, 330), (LEFT, 400))
    window(page, (LEFT, 190), (LEFT, 250))

    # Room names, each in a free corner of its room.
    page.text(95, 625, 14, "Office")
    page.text(275, 625, 14, "Meeting room")
    page.text(95, 410, 14, "Reception")
    page.text(275, 410, 14, "Lobby")
    page.text(95, 265, 14, "Studio")
    page.text(383, 265, 14, "Storage")

    # Furniture, clear of the labels, doors and walls.
    furniture(page, 175, 540, 70, 35)        # Office desk
    furniture(page, 330, 510, 120, 70)       # Meeting table
    furniture(page, 150, 312, 90, 26)        # Reception counter
    furniture(page, 395, 395, 90, 26)        # Lobby sofa
    round_table(page, 430, 340, 18)          # Lobby round table, 5 ft across
    furniture(page, 105, 172, 120, 45, 0.85) # Studio work bench
    furniture(page, 478, 160, 28, 95)        # Storage shelves along the wall
    furniture(page, 383, 160, 75, 20)        # Storage shelves along the back

    page.text(60, 118, 10, "Scale: 1 in = 10 ft. The building is 60 ft wide and 70 ft deep.")
    page.text(60, 102, 10, "The coloured shapes and the red measurements are annotations. Select one in Annotate")
    page.text(60, 88, 10, "mode to move, resize or delete it, or draw your own with the shape and measure tools.")

    # Shape annotations.
    shape(page, "Square", "Rectangle", (322, 502, 458, 588), (0.0, 0.35, 0.9),
          "Meeting table, booked for the design review")
    shape(page, "Circle", "Circle", (187, 358, 223, 394), (0.1, 0.6, 0.3),
          "5 ft wheelchair turning circle")
    booth = [250, 172, 345, 172, 345, 250, 297, 262, 250, 250, 250, 172]
    shape(page, "Polygon", "Polygon", (249, 171, 346, 263), (0.95, 0.5, 0.1),
          "Planned recording booth",
          "/Vertices [%s]" % " ".join("%g" % v for v in booth))
    shape(page, "Line", "Arrow", (518, 352, 576, 368), (0.55, 0.2, 0.8),
          "Main entrance",
          "/L [572 360 522 360] /LE [/None /ClosedArrow] /IT /LineArrow")

    # Measurement annotations, in feet at the plan's scale.
    red = (0.85, 0.1, 0.1)
    shape(page, "Line", "Distance calculation", (LEFT - 4, 672, RIGHT + 4, 690), red,
          "%s ft" % fmt(feet(RIGHT - LEFT)),
          "/L [%g 680 %g 680] /LE [/ClosedArrow /ClosedArrow] /IT /LineDimension "
          "/LL 0 /LLE 0 /LLO 0 /Cap true /CP /Top %s" % (LEFT, RIGHT, MEASURE))
    shape(page, "Line", "Distance calculation", (50, BOTTOM - 4, 66, TOP + 4), red,
          "%s ft" % fmt(feet(TOP - BOTTOM)),
          "/L [58 %g 58 %g] /LE [/ClosedArrow /ClosedArrow] /IT /LineDimension "
          "/LL 0 /LLE 0 /LLO 0 /Cap true /CP /Top %s" % (BOTTOM, TOP, MEASURE))
    # Area of the Meeting room, measured inside its walls.
    x1, y1, x2, y2 = COL_UPPER + 6, ROW_TOP + 6, RIGHT - 6, TOP - 6
    area = feet(x2 - x1) * feet(y2 - y1)
    shape(page, "Polygon", "Area calculation", (x1 - 1, y1 - 1, x2 + 1, y2 + 1), red,
          "%s sq ft" % fmt(area),
          "/Vertices [%g %g %g %g %g %g %g %g %g %g] /IT /PolygonDimension %s"
          % (x1, y1, x2, y1, x2, y2, x1, y2, x1, y1, MEASURE))
    # Radius of the Lobby's round table.
    shape(page, "Circle", "Radius calculation", (412, 322, 448, 358), red,
          "%s ft" % fmt(feet(18)),
          "/IT /PolygonRadius %s" % MEASURE)

    return page


# ---------------------------------------------------------------- page 3

def build_page_form():
    page = Page()
    page.text(60, 740, 22, "Membership form")
    page.line(60, 730, 535, 730, 2)
    page.text(60, 700, 11, "Fill in the fields and sign the form in Fill & Sign mode.")

    text_fields = [
        ("Full name", "full_name", 650),
        ("Email address", "email", 605),
        ("Phone number", "phone", 560),
    ]
    for label, name, y in text_fields:
        page.text(60, y, 12, label)
        page.annotations.append({
            "kind": "text", "name": name, "tooltip": label,
            "rect": (200, y - 7, 520, y + 17),
        })

    page.text(60, 515, 12, "Membership plan")
    page.annotations.append({
        "kind": "choice", "name": "plan", "tooltip": "Membership plan",
        "rect": (200, 508, 520, 532),
        "options": ["Basic", "Standard", "Premium"],
    })

    page.text(60, 460, 12, "Signature")
    page.annotations.append({
        "kind": "signature", "name": "signature", "tooltip": "Signature",
        "rect": (200, 425, 520, 485),
    })
    page.text(200, 410, 9, "Click the box to draw, type or upload a signature.")

    page.text(60, 370, 12, "Comments")
    page.annotations.append({
        "kind": "text", "name": "comments", "tooltip": "Comments", "multiline": True,
        "rect": (200, 320, 520, 380),
    })

    page.text(60, 280, 12, "Preferred contact method")
    page.annotations.append({
        "kind": "radio", "name": "contact", "tooltip": "Preferred contact method",
        "options": [("Email", (200, 275, 216, 291)), ("Phone", (300, 275, 316, 291))],
    })
    page.text(224, 279, 12, "Email")
    page.text(324, 279, 12, "Phone")

    page.annotations.append({
        "kind": "checkbox", "name": "agree", "tooltip": "I agree to the membership terms",
        "rect": (200, 235, 216, 251),
    })
    page.text(224, 239, 12, "I agree to the membership terms")

    return page


# ---------------------------------------------------------------- Share-Safe sample
#
# All of this is invented. Addresses use the reserved example.test domain and
# phone numbers use the 555-01xx range that is set aside for fiction. The tax
# ID has the shape of a US one but starts with 000, which is never issued.
# The terms below are what the Sanitize flow is demonstrated with.

PII_TERMS = [
    "Jane Sample",
    "jane.sample@example.test",
    "+1 (555) 010-0142",
    "John Placeholder",
    "john.placeholder@example.test",
    "ACCT-0042-7781-3306",
    "000-12-3456",
    "Priya Example",
]

PII_DOCUMENT = {
    "title": "Account Review Summary (sample, fake data)",
    "author": "Priya Example (fake)",
    "subject": "Quarterly account review for Jane Sample",
    "keywords": "account review, internal, sample",
    "creator": "Example Finance Reporting 3.2",
    "producer": "Example PDF Engine 9.1",
    "language": "en-US",
    "created": ("20260304091500+00'00'", "2026-03-04T09:15:00+00:00"),
    "modified": ("20260305101000+00'00'", "2026-03-05T10:10:00+00:00"),
    "custom": [
        ("Department", "Finance (sample)"),
        ("CaseId", "CASE-2026-0042"),
        ("ReviewedBy", "Priya Example (fake)"),
    ],
    "attachment": (
        "internal-notes.txt",
        "Internal notes for the finance team (sample, fake data).\n"
        "Jane Sample asked for a callback on +1 (555) 010-0142.\n"
        "Do not share this file outside the team.\n",
    ),
}


def build_page_pii_summary():
    page = Page()
    page.text(60, 760, 24, "Account Review Summary", "F2")
    page.line(60, 748, 535, 748, 2)
    page.text(60, 728, 10, "SAMPLE DOCUMENT - every name, number and address in this file is made up.")

    page.text(60, 690, 14, "Customer details", "F2")
    rows = [
        ("Customer", "Jane Sample"),
        ("Email", "jane.sample@example.test"),
        ("Phone", "+1 (555) 010-0142"),
        ("Address", "12 Placeholder Lane, Exampleton, EX 00000"),
        ("Account number", "ACCT-0042-7781-3306"),
        ("Tax ID", "000-12-3456"),
        ("Date of birth", "01 Jan 1980"),
    ]
    y = 665
    for label, value in rows:
        page.text(60, y, 12, label + ":", "F2")
        page.text(190, y, 12, value)
        y -= 22

    y -= 18
    page.text(60, y, 14, "Summary", "F2")
    y -= 26
    summary = [
        "Jane Sample opened account ACCT-0042-7781-3306 in March 2024 and",
        "asked that statements are sent to jane.sample@example.test.",
        "A second contact, John Placeholder, can be reached at",
        "john.placeholder@example.test or on +1 (555) 010-0177.",
        "This review was prepared by Priya Example for the finance team.",
        "No action is needed on the account at this time.",
    ]
    for line in summary:
        page.text(60, y, 12, line)
        y -= 18

    page.text(60, 60, 9, "Account Review Summary - page 1 of 2")
    return page


def build_page_pii_transactions():
    page = Page()
    page.text(60, 760, 24, "Transactions and notes", "F2")
    page.line(60, 748, 535, 748, 2)

    page.text(60, 710, 12, "Date", "F2")
    page.text(150, 710, 12, "Description", "F2")
    page.text(430, 710, 12, "Amount", "F2")
    page.line(60, 702, 535, 702, 1)
    transactions = [
        ("2026-01-12", "Deposit, ACCT-0042-7781-3306", "1,500.00"),
        ("2026-01-30", "Utilities, Example Power Co", "-86.40"),
        ("2026-02-14", "Refund to Jane Sample", "250.00"),
        ("2026-02-27", "Transfer to savings", "-400.00"),
        ("2026-03-02", "Dispute settlement", "1,250.00"),
    ]
    y = 682
    for date, description, amount in transactions:
        page.text(60, y, 12, date)
        page.text(150, y, 12, description)
        page.text(430, y, 12, amount)
        y -= 22

    y -= 24
    page.text(60, y, 14, "Internal note", "F2")
    y -= 26
    note = [
        "Internal only: the dispute raised by Jane Sample was settled for",
        "1,250.00. The customer's tax ID 000-12-3456 was checked by phone.",
        "Approved by Priya Example, Finance. Do not share outside the team.",
    ]
    for line in note:
        page.text(60, y, 12, line)
        y -= 18

    y -= 18
    page.text(60, y, 12, "Statements are produced on the first working day of each month.")
    page.text(60, 60, 9, "Account Review Summary - page 2 of 2")
    return page


# ---------------------------------------------------------------- writer

def pdf_string(text):
    return "(%s)" % text.replace("\\", r"\\").replace("(", r"\(").replace(")", r"\)")


def xml_escape(text):
    return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def build_xmp(document):
    """An XMP packet that repeats the title, author and producer, as real files do."""
    title = xml_escape(document["title"])
    author = xml_escape(document["author"])
    subject = xml_escape(document["subject"])
    packet = (
        '<?xpacket begin="﻿" id="W5M0MpCehiHzreSzNTczkc9d"?>\n'
        '<x:xmpmeta xmlns:x="adobe:ns:meta/">\n'
        '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">\n'
        '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" '
        'xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/">\n'
        '<dc:title><rdf:Alt><rdf:li xml:lang="x-default">%s</rdf:li></rdf:Alt></dc:title>\n'
        '<dc:creator><rdf:Seq><rdf:li>%s</rdf:li></rdf:Seq></dc:creator>\n'
        '<dc:description><rdf:Alt><rdf:li xml:lang="x-default">%s</rdf:li></rdf:Alt></dc:description>\n'
        '<xmp:CreatorTool>%s</xmp:CreatorTool>\n'
        '<xmp:CreateDate>%s</xmp:CreateDate>\n'
        '<xmp:ModifyDate>%s</xmp:ModifyDate>\n'
        '<pdf:Producer>%s</pdf:Producer>\n'
        '</rdf:Description>\n</rdf:RDF>\n</x:xmpmeta>\n<?xpacket end="w"?>'
        % (title, author, subject, xml_escape(document["creator"]),
           document["created"][1], document["modified"][1], xml_escape(document["producer"]))
    )
    return packet.encode("utf-8")


def build_pdf(pages, document=None):
    objects = []

    def add_object(body):
        objects.append(body if isinstance(body, bytes) else body.encode("latin-1"))
        return len(objects)

    def add_stream(dictionary, data):
        return add_object(
            ("<< %s /Length %d >>\nstream\n" % (dictionary, len(data))).encode("latin-1")
            + data
            + b"\nendstream"
        )

    catalog_id = add_object(b"")  # placeholders, filled below
    pages_id = add_object(b"")
    font_regular = add_object(
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
    )
    font_bold = add_object(
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
    )
    font_zapf = add_object("<< /Type /Font /Subtype /Type1 /BaseFont /ZapfDingbats >>")

    def appearance(width, height, ops):
        return add_stream(
            "/Type /XObject /Subtype /Form /BBox [0 0 %g %g] "
            "/Resources << /Font << /ZaDb %d 0 R >> >>" % (width, height, font_zapf),
            ops.encode("latin-1"),
        )

    def box_appearances(width, height, on_state, glyph):
        """On and Off appearances for a check box or radio button."""
        border = "0.6 g 0.6 G 1 w 0.5 0.5 %g %g re S" % (width - 1, height - 1)
        mark = "0 g BT /ZaDb %g Tf %g %g Td (%s) Tj ET" % (
            height * 0.8, width * 0.18, height * 0.2, glyph
        )
        on = appearance(width, height, border + "\n" + mark)
        off = appearance(width, height, border)
        return "/AP << /N << /%s %d 0 R /Off %d 0 R >> >>" % (on_state, on, off)

    widget_common = "/Type /Annot /Subtype /Widget /F 4 /MK << /BC [0.6 0.6 0.6] /BG [1 1 1] >> /BS << /W 1 /S /S >>"

    page_ids = []
    field_ids = []
    # Object numbers are reserved before the page, because annotations point
    # back to it with /P.
    for page in pages:
        content_data = zlib.compress(page.stream())
        content_id = add_stream("/Filter /FlateDecode", content_data)
        page_id = add_object(b"")
        annot_ids = []

        for spec in page.annotations:
            rect = "[%g %g %g %g]" % spec.get("rect", (0, 0, 0, 0))
            kind = spec["kind"]

            if kind == "markup":
                x1, y1, x2, y2 = spec["rect"]
                annot_ids.append(add_object(
                    "<< /Type /Annot /Subtype /%s /Rect %s /P %d 0 R /F 4 "
                    "/C [%g %g %g] /CA 1 /T (Sample) /Contents %s /NM (%s-%d) "
                    "/QuadPoints [%g %g %g %g %g %g %g %g] >>"
                    % (spec["subtype"], rect, page_id, *spec["color"],
                       pdf_string(spec["contents"]), spec["subtype"].lower(), page_id,
                       x1, y2, x2, y2, x1, y1, x2, y1)
                ))
            elif kind == "shape":
                annot_ids.append(add_object(
                    "<< /Type /Annot /Subtype /%s /Rect %s /P %d 0 R /F 4 /C [%g %g %g] "
                    "/CA 1 /T (Sample) /Subj %s /Contents %s /NM (%s-%d-%d) "
                    "/BS << /Type /Border /W 1.5 /S /S >> %s >>"
                    % (spec["subtype"], rect, page_id, *spec["color"],
                       pdf_string(spec["subject"]), pdf_string(spec["contents"]),
                       spec["subtype"].lower(), page_id, len(annot_ids), spec["extra"])
                ))
            elif kind == "text":
                flags = 4096 if spec.get("multiline") else 0
                field_id = add_object(
                    "<< %s /FT /Tx /T (%s) /TU %s /Rect %s /P %d 0 R /Ff %d "
                    "/DA (/Helv 11 Tf 0 g) /V () >>"
                    % (widget_common, spec["name"], pdf_string(spec["tooltip"]),
                       rect, page_id, flags)
                )
                annot_ids.append(field_id)
                field_ids.append(field_id)
            elif kind == "choice":
                options = " ".join(pdf_string(o) for o in spec["options"])
                field_id = add_object(
                    "<< %s /FT /Ch /T (%s) /TU %s /Rect %s /P %d 0 R /Ff 131072 "
                    "/Opt [%s] /DA (/Helv 11 Tf 0 g) >>"
                    % (widget_common, spec["name"], pdf_string(spec["tooltip"]),
                       rect, page_id, options)
                )
                annot_ids.append(field_id)
                field_ids.append(field_id)
            elif kind == "signature":
                field_id = add_object(
                    "<< %s /FT /Sig /T (%s) /TU %s /Rect %s /P %d 0 R >>"
                    % (widget_common, spec["name"], pdf_string(spec["tooltip"]),
                       rect, page_id)
                )
                annot_ids.append(field_id)
                field_ids.append(field_id)
            elif kind == "checkbox":
                x1, y1, x2, y2 = spec["rect"]
                aps = box_appearances(x2 - x1, y2 - y1, "Yes", "4")
                field_id = add_object(
                    "<< %s /FT /Btn /T (%s) /TU %s /Rect %s /P %d 0 R /V /Off /AS /Off "
                    "/DA (/ZaDb 0 Tf 0 g) %s >>"
                    % (widget_common, spec["name"], pdf_string(spec["tooltip"]),
                       rect, page_id, aps)
                )
                annot_ids.append(field_id)
                field_ids.append(field_id)
            elif kind == "radio":
                parent_id = add_object(b"")
                kid_ids = []
                for state, box in spec["options"]:
                    x1, y1, x2, y2 = box
                    aps = box_appearances(x2 - x1, y2 - y1, state, "l")
                    kid_id = add_object(
                        "<< %s /Parent %d 0 R /Rect [%g %g %g %g] /P %d 0 R /AS /Off "
                        "/DA (/ZaDb 0 Tf 0 g) %s >>"
                        % (widget_common, parent_id, x1, y1, x2, y2, page_id, aps)
                    )
                    kid_ids.append(kid_id)
                    annot_ids.append(kid_id)
                objects[parent_id - 1] = (
                    "<< /FT /Btn /Ff 49152 /T (%s) /TU %s /V /Off /Kids [%s] >>"
                    % (spec["name"], pdf_string(spec["tooltip"]),
                       " ".join("%d 0 R" % k for k in kid_ids))
                ).encode("latin-1")
                field_ids.append(parent_id)

        annots = " /Annots [%s]" % " ".join("%d 0 R" % a for a in annot_ids) if annot_ids else ""
        objects[page_id - 1] = (
            "<< /Type /Page /Parent %d 0 R /MediaBox [0 0 %d %d] "
            "/Resources << /Font << /F1 %d 0 R /F2 %d 0 R >> >> "
            "/Contents %d 0 R%s >>"
            % (pages_id, PAGE_WIDTH, PAGE_HEIGHT, font_regular, font_bold, content_id, annots)
        ).encode("latin-1")
        page_ids.append(page_id)

    acroform = ""
    if field_ids:
        acroform = (
            " /AcroForm << /Fields [%s] /NeedAppearances true /DA (/Helv 0 Tf 0 g) "
            "/DR << /Font << /Helv %d 0 R /ZaDb %d 0 R >> >> >>"
            % (" ".join("%d 0 R" % f for f in field_ids), font_regular, font_zapf)
        )

    catalog_extra = ""
    info_id = None
    if document:
        # File-level properties: the Info dictionary, an XMP packet, an
        # attached file and the language. Real files carry these without the
        # author thinking about them.
        info_entries = [
            "/Title %s" % pdf_string(document["title"]),
            "/Author %s" % pdf_string(document["author"]),
            "/Subject %s" % pdf_string(document["subject"]),
            "/Keywords %s" % pdf_string(document["keywords"]),
            "/Creator %s" % pdf_string(document["creator"]),
            "/Producer %s" % pdf_string(document["producer"]),
            "/CreationDate (D:%s)" % document["created"][0],
            "/ModDate (D:%s)" % document["modified"][0],
        ]
        for key, value in document["custom"]:
            info_entries.append("/%s %s" % (key, pdf_string(value)))
        info_id = add_object("<< %s >>" % " ".join(info_entries))

        xmp = build_xmp(document)
        xmp_id = add_stream("/Type /Metadata /Subtype /XML", xmp)

        attachment_name, attachment_text = document["attachment"]
        attachment_data = attachment_text.encode("latin-1")
        embedded_id = add_stream(
            "/Type /EmbeddedFile /Subtype /text#2Fplain /Params << /Size %d >>"
            % len(attachment_data),
            attachment_data,
        )
        filespec_id = add_object(
            "<< /Type /Filespec /F %s /UF %s /Desc (Notes for the finance team) "
            "/EF << /F %d 0 R /UF %d 0 R >> >>"
            % (pdf_string(attachment_name), pdf_string(attachment_name), embedded_id, embedded_id)
        )
        catalog_extra = (
            " /Lang %s /Metadata %d 0 R /Names << /EmbeddedFiles << /Names [%s %d 0 R] >> >>"
            % (pdf_string(document["language"]), xmp_id, pdf_string(attachment_name), filespec_id)
        )

    objects[catalog_id - 1] = (
        "<< /Type /Catalog /Pages %d 0 R%s%s >>" % (pages_id, acroform, catalog_extra)
    ).encode("latin-1")
    objects[pages_id - 1] = (
        "<< /Type /Pages /Count %d /Kids [%s] >>"
        % (len(page_ids), " ".join("%d 0 R" % pid for pid in page_ids))
    ).encode("latin-1")

    out = bytearray(b"%PDF-1.7\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for index, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += ("%d 0 obj\n" % index).encode("latin-1")
        out += body
        out += b"\nendobj\n"

    xref_offset = len(out)
    out += ("xref\n0 %d\n" % (len(objects) + 1)).encode("latin-1")
    out += b"0000000000 65535 f \n"
    for offset in offsets[1:]:
        out += ("%010d 00000 n \n" % offset).encode("latin-1")
    info_ref = " /Info %d 0 R" % info_id if info_id else ""
    out += (
        "trailer\n<< /Size %d /Root %d 0 R%s >>\nstartxref\n%d\n%%%%EOF\n"
        % (len(objects) + 1, catalog_id, info_ref, xref_offset)
    ).encode("latin-1")

    return bytes(out)


def main():
    root = Path(__file__).resolve().parent.parent / "public"

    sample = build_pdf([build_page_text(), build_page_floor_plan(), build_page_form()])
    (root / "sample.pdf").write_bytes(sample)

    changed = build_pdf(
        [build_page_text(revised=True), build_page_floor_plan(), build_page_form()]
    )
    (root / "sample-v2.pdf").write_bytes(changed)

    pii = build_pdf(
        [build_page_pii_summary(), build_page_pii_transactions()], PII_DOCUMENT
    )
    (root / "sample-pii.pdf").write_bytes(pii)

    print("sample.pdf", len(sample), "bytes")
    print("sample-v2.pdf", len(changed), "bytes")
    print("sample-pii.pdf", len(pii), "bytes")


if __name__ == "__main__":
    main()
