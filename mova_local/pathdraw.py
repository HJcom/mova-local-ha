"""Fork: the robot's cleaning path (the `tr` text of its live frames) drawn over a map picture.

Format, checked against a real 3-hour run laid over its saved map: commands `M x,y` (start a new line at an
absolute point), lowercase `l x,y` (a line to an absolute point) and uppercase `L dx,dy` (a line by an offset from
the last point), all in robot millimetres. The picture is mapimg's own indexed PNG (filter 0), so it is read and
written here without an imaging library.
"""
import re
import struct
import zlib

_TOKEN = re.compile(r"([MLml])\s*(-?\d+)\s*,\s*(-?\d+)")
PATH_COLOUR = (230, 40, 40)
MAX_POINTS = 60000
JUMP_MM = 1500  # a segment longer than this that crosses a wall or the outside is a transit gap, not a path


def parse(text):
    """Lines of the path as lists of (x, y) millimetre points."""
    lines, cur, x, y = [], None, 0, 0
    for n, m in enumerate(_TOKEN.finditer(text or "")):
        if n >= MAX_POINTS:
            break
        c, a, b = m.group(1), int(m.group(2)), int(m.group(3))
        if c == "M":
            x, y, cur = a, b, [(a, b)]
            lines.append(cur)
            continue
        x, y = (a, b) if c == "l" else (x + a, y + b)
        if cur is None:
            cur = []
            lines.append(cur)
        cur.append((x, y))
    return [ln for ln in lines if len(ln) > 1]


def _chunks(png):
    pos = 8
    while pos + 8 <= len(png):
        size, kind = struct.unpack(">I4s", png[pos:pos + 8])
        yield kind, png[pos + 8:pos + 8 + size]
        pos += 12 + size


def _chunk(kind, body):
    return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body) & 0xFFFFFFFF)


def _gap(base, width, h, x0, y0, x1, y1, grid, scale):
    """True for a long straight jump between two points that crosses wall or outside pixels: the robot reports
    few points while it travels between rooms, and drawing them as a line cuts across the walls. A real lane
    keeps the robot's body (about 170 mm) away from a wall, so one wall cell anywhere but at the very ends
    (map rounding) is enough, even a single 50 mm cell."""
    n = max(abs(x1 - x0), abs(y1 - y0))
    if n * grid / scale <= JUMP_MM:
        return False
    end = max(1, round(200 * scale / grid))  # pixels at each end that are not judged
    for i in range(end, n - end + 1):
        x, y = x0 + (x1 - x0) * i // n, y0 + (y1 - y0) * i // n
        if not (0 <= x < width and 0 <= y < h) or base[y][x] < 2:
            return True
    return False


def overlay(png, lines, left, top, grid, height, scale, colour=PATH_COLOUR):
    """`png` (mapimg.png output) with `lines` drawn over it; the input again if it is not that kind of PNG."""
    ch = dict(_chunks(png))
    try:
        width, h, depth, ctype, _, _, interlace = struct.unpack(">IIBBBBB", ch[b"IHDR"])
        palette = ch[b"PLTE"]
        raw = zlib.decompress(ch[b"IDAT"])
    except (KeyError, struct.error, zlib.error):
        return png
    if depth != 8 or ctype != 3 or interlace or len(palette) // 3 >= 255 or len(raw) != h * (width + 1):
        return png
    idx = len(palette) // 3
    rows = [bytearray(raw[y * (width + 1) + 1:(y + 1) * (width + 1)]) for y in range(h)]
    base = [bytes(r) for r in rows]  # the map as it was, so a drawn dot never hides a wall from the jump check
    if any(raw[y * (width + 1)] for y in range(h)):  # a filtered row: not ours
        return png

    def px(p):
        return round((p[0] - left) / grid * scale), round((top + height * grid - p[1]) / grid * scale)

    def dot(x, y):
        for dy in (0, 1):
            for dx in (0, 1):
                if 0 <= x + dx < width and 0 <= y + dy < h:
                    rows[y + dy][x + dx] = idx

    for ln in lines:
        a = px(ln[0])
        for p in ln[1:]:
            b = px(p)
            x0, y0, x1, y1 = a[0], a[1], b[0], b[1]
            if max(abs(x1 - x0), abs(y1 - y0)) <= 4 * width and not _gap(base, width, h, x0, y0, x1, y1, grid, scale):  # a stray far point or a jump through walls is skipped, not drawn across
                dx, dy, sx, sy = abs(x1 - x0), -abs(y1 - y0), 1 if x0 < x1 else -1, 1 if y0 < y1 else -1
                err = dx + dy
                while True:
                    dot(x0, y0)
                    if x0 == x1 and y0 == y1:
                        break
                    e2 = 2 * err
                    if e2 >= dy:
                        err, x0 = err + dy, x0 + sx
                    if e2 <= dx:
                        err, y0 = err + dx, y0 + sy
            a = b
    out = b"\x89PNG\r\n\x1a\n"
    for kind, body in _chunks(png):
        if kind == b"PLTE":
            body += bytes(colour)
        elif kind == b"IDAT":
            body = zlib.compress(b"".join(b"\x00" + bytes(r) for r in rows), 6)
        out += _chunk(kind, body)
    return out
