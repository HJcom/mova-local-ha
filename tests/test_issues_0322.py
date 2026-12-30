"""One check per issue fixed in 0.3.22 that has no test file of its own."""
import asyncio
import dataclasses
import json
import logging

import pytest
from conftest import client_ssl, http_request, running
from test_gallery import Ctx as GalleryCtx
from test_gallery import obstacle
from test_l50 import cache
from test_main import run, wcfg
from test_mapedit import Env, edit_value, frame, saved_doc
from test_mapimg import make_frame, seg_inf_default
from test_station import configs, make
from test_ui_map import run_js

from mova_local import __main__ as entry
from mova_local import camera, frames, gallery, mapimg, rooms, web
from mova_local import entities as ent
from mova_local.config import ConfigError
from mova_local.guard import DEBUG, INTERNAL, Denied
from mova_local.robot import Robot
from mova_local.store import Store


@pytest.mark.parametrize("model", ["mova.vacuum.r9504a", "mova.vacuum.r2427a", "dreame.vacuum.r2473"])
def test_29_52_intensive_and_deep_while_mopping_only(model):
    modes = {ent.mode(cache(m)): m for m in range(4)}
    assert ent.select_options("cleaning_route", model) == ent.FOUR_ROUTES
    for name, m in modes.items():
        mops = name in ("mopping", "mopping_after_sweeping")
        for option in ("intensive", "deep"):
            assert (ent.select_write(cache(m), "cleaning_route", option, model) is not None) is mops, (name, option)
        assert ent.select(cache(m, CleanRoute=3), "cleaning_route", model)[0] == ("deep" if mops else "standard")
        assert ent.select_write(cache(m), "cleaning_route", "quick", model) is not None


def test_69_only_hidden_rooms_are_marked():
    tail = {"seg_inf": seg_inf_default()}
    ids = [int(k) for k in mapimg.build(make_frame(tail=tail), "A").rooms]
    built = mapimg.build(make_frame(tail={**tail, "delsr": [ids[0]]}), "A").rooms
    assert built[str(ids[0])]["hidden"] is True
    assert len(ids) > 1 and all("hidden" not in built[str(i)] for i in ids[1:])


def test_21_obstacles_are_a_sensor(tmp_path):
    g = gallery.Gallery(Store(tmp_path), lambda: None)
    ctx = GalleryCtx(None, tail={"ai_obstacle": [obstacle()]})
    assert [(c, s) for c, s, _ in g.configs(ctx)] == [("sensor", "obstacles")]
    state, attributes, available = g.states(ctx)["obstacles"]
    assert state == "1" and available and attributes["obstacles"][0]["x"] == 120.5
    assert "42.jpg" not in json.dumps(attributes)  # no file name leaves the add-on
    empty = GalleryCtx(None)  # after a restart, docked: no live map yet
    again = gallery.Gallery(Store(tmp_path), lambda: None)
    assert list(again.configs(empty)) and again.states(empty) == g.states(ctx)
    never = gallery.Gallery(Store(tmp_path / "other"), lambda: None)
    assert not list(never.configs(empty)) and never.states(empty) == {}


def test_55_rooms_say_which_robot():
    ctx = type("C", (), {"map": None, "value": lambda self, *a: None})()
    status, body, _ = asyncio.run(rooms.Rooms(None, robot="MOVA E40 Ultra").on_get(ctx, None, None))
    assert status == 200 and body["robot"] == "MOVA E40 Ultra"


def test_55_state_says_which_robot(tls_files, tmp_path):
    async def go():
        app = await entry.start(wcfg(tls_files, device_name="Robot A"), tmp_path, "127.0.0.1")
        try:
            port = app.web.sockets[0].getsockname()[1]
            assert json.loads((await http_request(port, "GET", "/api/state", tls=False))[2])["robot"] == "Robot A"
        finally:
            await entry.stop(app)
    run(go())


def test_81_antiscalant_hours():
    _, provider, ctx = make({(31, 1): 120, (31, 2): 50})
    assert configs(provider, ctx)["scale_inhibitor_time_left"][1]["unit_of_measurement"] == "h"
    assert provider.states(ctx)["scale_inhibitor_time_left"] == ("120", None, True)
    _, provider, ctx = make({(31, 1): 0, (31, 2): 0})
    assert "scale_inhibitor_time_left" not in configs(provider, ctx)  # a counter the robot does not keep


def test_81_selected_map(tmp_path, monkeypatch):
    env = Env(tmp_path)
    one = json.loads(saved_doc())

    def write(*names):
        env.file.write_text(json.dumps({"curr_id": 7, "mapstr": [
            {"map": frames.encode(frame(7 + i, {"seg_inf": {}})), "name": n} for i, n in enumerate(names)]}))
    write("Ground")
    assert not list(env.p.configs(env.ctx))  # one map: nothing to choose
    env.file.write_text(json.dumps(one))
    ((component, suffix, cfg),) = env.p.configs(env.ctx)
    assert (component, suffix, cfg["options"]) == ("select", "selected_map", ["Ground", "Upstairs"])
    write("A", "A", "A (7)")  # ids 7, 8, 9: every map keeps an option of its own
    assert sorted(env.p._map_options()[0].values()) == [7, 8, 9]
    write("Ground", "Ground", None)
    ((_, _, cfg),) = env.p.configs(env.ctx)
    assert cfg["options"] == ["Ground (7)", "Ground (8)", "Map 9"]
    assert env.p.states(env.ctx)["selected_map"] == ("Ground (7)", {"map_id": 7}, False)
    send = env.p.commands["select/selected_map"]
    run(send(env.ctx, b"Map 9"))  # just after a start: the robot's status is not known yet
    assert not env.ctx.robot_calls()
    env.ctx.cache.update(cache(2))
    env.ctx.cache[(4, 1)] = (0, 0.0)
    assert env.p.states(env.ctx)["selected_map"][2] is True
    for payload in (b"Ground (7)", b"Attic", b"\xff"):  # already selected, unknown, not text
        run(send(env.ctx, payload))
    monkeypatch.setattr(ent, "task_open", lambda c: True)
    run(send(env.ctx, b"Map 9"))
    assert not env.ctx.robot_calls() and env.p.states(env.ctx)["selected_map"][2] is False
    monkeypatch.setattr(ent, "task_open", lambda c: False)
    run(send(env.ctx, b"Map 9"))
    assert edit_value(env.ctx.robot_calls()[-1]) == {"sm": {}, "mapid": 9}
    env.file.write_text("{")  # a half-written upload: no entity change, no exception
    list(env.p.configs(env.ctx)), env.p.states(env.ctx)


def test_81_furniture_size_in_node(tmp_path):
    out = run_js(tmp_path, """(() => {
      const sofa = {id: 3, type: 4, x: 0, y: 0, w: 1400, h: 600, angle: 0, op: null};
      const big = furnResize(sofa, 1600, 700), turned = furnRotate(big);
      return [furnitureBody(3, [big], []), furnitureBody(3, [turned], []), furnResize(sofa, 699, 600),
              furnResize(sofa, 2801, 600), furnResize(sofa, 700.5, 600), furnResize(sofa, null, 600),
              furnResize(furnRotate(sofa), 700, 1600) !== null, big.box,
              furnitureBody(3, [furnResize({id: null, type: 4, x: 1, y: 2, w: 1400, h: 600, angle: 0, op: "add"},
                                           1500, 600)], [])];
    })()""")
    assert out[0]["move"] == [{"id": 3, "x": 0, "y": 0, "angle": 0, "w": 1600, "h": 700}]
    assert out[1]["move"] == [{"id": 3, "x": 0, "y": 0, "angle": 270, "w": 700, "h": 1600}]  # at the new angle
    assert out[2:6] == [None] * 4 and out[6] is True and out[7] == [-800, -350, 800, 350]
    assert out[8]["add"] == [{"type": 4, "x": 1, "y": 2, "w": 1500, "h": 600}]


def test_68_a_client_that_leaves_after_tls_is_logged(tls_files, caplog):
    async def go():
        async with running(tls_files) as (_, port):
            _, w = await asyncio.open_connection("127.0.0.1", port, ssl=client_ssl())
            w.close()
            for _ in range(100):
                if "without a CONNECT" in caplog.text:
                    break
                await asyncio.sleep(0.02)
    with caplog.at_level(logging.INFO, logger="mova_local"):
        run(go())
    assert "client closed after TLS without a CONNECT" in caplog.text


def test_47_reply_shape_never_holds_a_value():
    shape = camera._shape({"code": -2, "out": [{"piid": 1, "value": json.dumps({"session": "s3cret", "result": 7})}]})
    assert "s3cret" not in shape and "result" in shape


def test_32_ingress_port_from_the_supervisor(monkeypatch):
    replies = [None, {"ingress_port": 0}, {"ingress_port": 62001}, {"ingress_port": 62002}]
    asked, served = [], []

    async def get(path):
        asked.append(path)
        return replies.pop(0)

    async def serve(hosts, port):
        served.append((hosts, port))
        if port == 62001:
            raise OSError("in use")
        return "server"
    monkeypatch.setattr(entry, "supervisor_get", get)
    monkeypatch.setattr(entry, "INGRESS_RETRY", 0)
    app = type("A", (), {"ingress": None})()
    run(entry.open_ingress(app, [web.SUPERVISOR_GATEWAY], 8099, serve))
    assert app.ingress == "server" and set(asked) == {"/addons/self/info"}
    assert served == [([web.SUPERVISOR_GATEWAY], 62001), ([web.SUPERVISOR_GATEWAY], 62002)]
    replies[:], app.ingress = [{"ingress_port": 8099}], None  # an older config.yaml: web_port answers already
    run(entry.open_ingress(app, [web.SUPERVISOR_GATEWAY], 8099, serve))
    assert app.ingress is None and len(served) == 2


@pytest.mark.parametrize("origin", [INTERNAL, DEBUG])
def test_75_stock_licence_mode_sends_no_licence_from_any_origin(origin):
    sent = []
    r = Robot.__new__(Robot)
    r.broker = type("B", (), {"did": "1000000001", "robot_reachable": lambda self, t: True,
                              "send_to_robot": lambda self, *a: sent.append(a)})()
    r.guard = type("G", (), {"check": lambda self, method, params, origin: params})()  # lets everything pass
    r._ids, r._mids = iter(range(9)), iter(range(9))
    r.cfg = type("C", (), {"hub_stock_licence": True})()
    with pytest.raises(Denied, match="hub_stock_licence is on"):
        r._send_ctrl("vendor_lic", {"vendor": "tx"}, origin)
    assert sent == []
    r.cfg.hub_stock_licence = False
    r._send_ctrl("vendor_lic", {"vendor": "tx"}, origin)
    assert len(sent) == 1


def test_80_a_wrong_api_pair_is_named(tls_files, api_tls_files, tmp_path):
    for key in (tls_files[1], str(tmp_path / "missing.key")):  # another certificate's key, then no file
        cfg = wcfg(tls_files, integration_api=True, api_tls_cert_file=api_tls_files[0], api_tls_key_file=key)
        with pytest.raises(ConfigError, match="api_tls_cert_file, api_tls_key_file: cannot be loaded"):
            run(entry.start(cfg, tmp_path, "127.0.0.1"))


def test_60_a_c_map_with_carpet_everywhere_stays_c():
    rows = [".....", ".AAA.", ".AaA.", ".AAA.", "....."]
    f = make_frame("C", rows=rows, width=5, height=5)
    carpeted = dataclasses.replace(f, pixels=bytes(p | 0x80 if p & 0x1F else p for p in f.pixels))
    assert mapimg.build(carpeted).layout == "C"


def test_60_an_event_with_a_bad_piid_does_not_break_the_history():
    good = {"piid": gallery.HISTORY_FILE, "value": "ab/cd"}
    out = gallery.history_list([{"t": 1, "arguments": [{"piid": [1], "value": 2}, good]}])
    assert out == [(1, "ab/cd", None, {gallery.HISTORY_FILE: "ab/cd"})]


def test_21_a_full_disk_does_not_stop_the_sensor(tmp_path, monkeypatch, caplog):
    store = Store(tmp_path)

    def full(name, data):
        raise OSError("disk full")
    monkeypatch.setattr(store, "write_atomic", full)
    g = gallery.Gallery(store, lambda: None)
    assert g.states(GalleryCtx(None, tail={"ai_obstacle": [obstacle()]}))["obstacles"][0] == "1"
    assert "obstacles not saved" in caplog.text
