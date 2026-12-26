import zlib

from mova_local import mapimg, pathdraw


def test_parse_reads_absolute_and_relative_commands():
    assert pathdraw.parse("l10,10L5,5M1,1L2,2l9,9") == [[(10, 10), (15, 15)], [(1, 1), (3, 3), (9, 9)]]
    assert pathdraw.parse("") == [] and pathdraw.parse(None) == [] and pathdraw.parse("M1,1") == []


def test_overlay_draws_a_line_in_a_new_palette_entry_and_keeps_the_rest():
    rows = [bytearray([2] * 40) for _ in range(40)]
    png = mapimg.png(rows, 40, mapimg.PALETTE)
    out = pathdraw.overlay(png, pathdraw.parse("M0,0l1950,1950"), 0, 0, 50, 40, 1)
    kinds = dict(pathdraw._chunks(out))
    raw = zlib.decompress(kinds[b"IDAT"])
    idx = len(mapimg.PALETTE)
    assert len(kinds[b"PLTE"]) == 3 * (len(mapimg.PALETTE) + 1)
    assert raw.count(bytes([idx])) >= 39 and raw.count(bytes([2])) > 1000
    assert pathdraw.overlay(b"not a png", [[(0, 0), (1, 1)]], 0, 0, 50, 40, 1) == b"not a png"


def test_live_path_map_falls_back_to_the_capped_path_when_there_is_no_run_file(tmp_path):
    import asyncio
    import types
    from mova_local import gallery
    (tmp_path / "map_path.txt").write_text("M0,0l1950,1950")
    g = gallery.Gallery(types.SimpleNamespace(root=tmp_path), lambda: None)
    frame = types.SimpleNamespace()
    rows = [bytearray([2] * 40) for _ in range(40)]
    png = mapimg.png(rows, 40, mapimg.PALETTE)
    saved = types.SimpleNamespace(png=png, left=0, top=0, grid=50, height=40, scale=1)
    g._saved = lambda: [{"frame": frame, "selected": True}]
    import unittest.mock as mock
    with mock.patch.object(gallery.mapimg, "build", return_value=saved):
        status, data, _ = asyncio.run(g._path_map(None, types.SimpleNamespace(query=""), None))
    assert status == 200 and data != png


def test_path_lines_prefers_the_run_then_the_last_archive_then_the_tail(tmp_path):
    import asyncio
    import types
    from mova_local import gallery
    g = gallery.Gallery(types.SimpleNamespace(root=tmp_path), lambda: None)
    req = types.SimpleNamespace(query="")

    def get():
        return asyncio.run(g._path_lines(None, req, None))[1]
    assert get()["src"] == "none" and get()["lines"] == []
    (tmp_path / "map_path.txt").write_text("M0,0l10,10")
    assert get()["src"] == "tail" and get()["lines"] == [[0, 0, 10, 10]]
    (tmp_path / "paths").mkdir()
    (tmp_path / "paths" / "1700000000.txt").write_text("M1,1l5,5")
    (tmp_path / "paths" / "1700000500.txt").write_text("M2,2l6,6")
    assert get()["src"] == "last" and get()["lines"] == [[2, 2, 6, 6]]
    (tmp_path / "run_path.txt").write_text("M3,3l7,7")
    assert get()["src"] == "run" and get()["lines"] == [[3, 3, 7, 7]]
    (tmp_path / "run_path.txt").write_text("M0,0" + "".join(f"l{i},{i}" for i in range(1, 20001)))
    d = get()
    assert d["points"] == 20001 and len(d["lines"][0]) // 2 <= 6002 and d["lines"][0][-2:] == [20000, 20000]


def test_a_long_jump_across_walls_is_not_drawn_but_a_long_lane_inside_a_room_is():
    rows = [bytearray([2] * 80) for _ in range(40)]
    for r in rows:
        r[38:42] = bytes([1, 1, 1, 1])  # a wall down the middle
    png = mapimg.png(rows, 80, mapimg.PALETTE)
    idx = len(mapimg.PALETTE)

    def painted(text):
        out = pathdraw.overlay(png, pathdraw.parse(text), 0, 0, 100, 40, 1)
        return zlib.decompress(dict(pathdraw._chunks(out))[b"IDAT"]).count(bytes([idx]))

    assert painted("M500,500l7000,2500") == 0  # from one room to the other through the wall
    assert painted("M500,500l3500,500") > 30  # a 3 m lane inside one room is kept


def test_a_jump_through_a_wall_one_cell_thick_is_not_drawn():
    rows = [bytearray([2] * 160) for _ in range(80)]
    for r in rows:
        r[80] = 1  # a wall one cell (50 mm) thick
    png = mapimg.png(rows, 160, mapimg.PALETTE)
    idx = len(mapimg.PALETTE)

    def painted(text):
        out = pathdraw.overlay(png, pathdraw.parse(text), 0, 0, 50, 80, 1)
        return zlib.decompress(dict(pathdraw._chunks(out))[b"IDAT"]).count(bytes([idx]))

    assert painted("M1000,1000l6000,2500") == 0
    assert painted("M1000,1000l3000,1000") > 30


def test_live_path_map_shows_the_last_archived_run_not_the_capped_tail(tmp_path):
    import asyncio
    import types
    import unittest.mock as mock
    from mova_local import gallery
    (tmp_path / "paths").mkdir()
    (tmp_path / "map_path.txt").write_text("M0,0l1950,0M0,50l1950,50M0,100l1950,100")  # several runs piled up
    (tmp_path / "paths" / "1000.txt").write_text("M0,0l500,500")
    (tmp_path / "paths" / "2000.txt").write_text("M0,0l1950,1950")  # the last finished run
    g = gallery.Gallery(types.SimpleNamespace(root=tmp_path), lambda: None)
    rows = [bytearray([2] * 40) for _ in range(40)]
    png = mapimg.png(rows, 40, mapimg.PALETTE)
    saved = types.SimpleNamespace(png=png, left=0, top=0, grid=50, height=40, scale=1)
    g._saved = lambda: [{"frame": types.SimpleNamespace(), "selected": True}]
    seen = []
    real = gallery.pathdraw.overlay

    def spy(p, lines, *a):
        seen.append(lines)
        return real(p, lines, *a)

    with mock.patch.object(gallery.mapimg, "build", return_value=saved), mock.patch.object(gallery.pathdraw, "overlay", spy):
        asyncio.run(g._path_map(None, types.SimpleNamespace(query=""), None))
    assert seen[0] == [[(0, 0), (1950, 1950)]]
