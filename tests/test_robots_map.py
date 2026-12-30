"""?robot= on the map page's routes (#55): each request reaches the robot it names, or none. Both robots hold map 7 with
other room names, so a mix-up cannot pass for a map mismatch."""
import asyncio
import json
import re
from pathlib import Path
from types import SimpleNamespace

import pytest
from conftest import http_request
from test_main import ingress_is_loopback, no_supervisor, wcfg  # noqa: F401  (fixtures)
from test_mapedit import Ctx, edit_value, frame, frames

from mova_local import __main__ as entry
from mova_local import web
from mova_local.discovery import Discovery

A, B, B_ID = "MOVA A", "MOVA B", "987654321"
UI = Path(web.__file__).parent / "ui"


def saved(name):
    tail = {"seg_inf": {"1": {"type": 1}, "2": {"type": 2}}}
    return json.dumps({"curr_id": 7, "mapstr": [{"map": frames.encode(frame(7, tail)), "name": name}]})


@pytest.fixture
def two(tls_files, tmp_path, ingress_is_loopback):  # noqa: F811
    """run(test): start the add-on with robots A and B, whose calls are recorded by a stand-in each."""
    def start(test):
        async def go():
            extra = json.dumps([{"device_name": B, "device_ip": "192.0.2.52", "device_id": B_ID}])
            app = await entry.start(wcfg(tls_files, device_name=A, device_ip="192.0.2.51", extra_robots=extra),
                                    tmp_path, "127.0.0.1")
            try:
                b, port, raw = app.extra[0], app.web.sockets[0].getsockname()[1], {}
                for name, x in ((A, app), (B, b)):
                    file = x.forward.saved_map_file()
                    file.parent.mkdir(parents=True, exist_ok=True)
                    file.write_text(saved("Ground " + name))
                    x.fake = Ctx(x.guard, x.store, None)
                    x.ctx.call = x.fake.call
                    raw[name] = []

                    async def robot_call(method, params, *a, _log=raw[name], **kw):
                        _log.append((method, params))
                        return []
                    x.robot.call = robot_call

                async def hit(method, path, body=None):
                    status, _, data = await http_request(
                        port, method, path, b"" if body is None else json.dumps(body).encode(),
                        {"Content-Type": "application/json"}, tls=False)
                    return status, json.loads(data) if data[:1] in (b"{", b"[") else data
                await test(app, b, raw, hit)
            finally:
                await entry.stop(app)
        asyncio.run(go())
    return start


def test_state_lists_the_robots_and_a_read_answers_for_the_named_one(two):
    async def t(app, b, raw, hit):
        assert (await hit("GET", "/api/state"))[1]["robots"] == [A, B]
        for query, name in (("", A), ("?robot=MOVA%20A", A), ("?robot=MOVA+B", B)):
            status, m = await hit("GET", "/api/map" + query)
            assert (status, m["device_name"], m["name"]) == (200, name, "Ground " + name)
            assert (await hit("GET", "/api/rooms" + query))[1]["robot"] == name
    two(t)


def test_an_edit_reaches_only_the_named_robot(two):
    async def t(app, b, raw, hit):
        body = {"map_id": 7, "room": 2, "name": "Studio"}
        status, answer = await hit("POST", "/api/mapedit/room/rename?robot=MOVA%20B", body)
        assert status == 200, answer
        assert not app.fake.robot_calls() and not raw[A] and "nsr" in edit_value(b.fake.robot_calls()[-1])
        assert (await hit("GET", "/api/mapedit/edits"))[1]["edits"] == []  # the undo is in B's folder only
        assert len((await hit("GET", "/api/mapedit/edits?robot=MOVA%20B"))[1]["edits"]) == 1
        n = len(b.fake.robot_calls())
        assert (await hit("POST", "/api/mapedit/room/rename", body))[0] == 200
        assert len(b.fake.robot_calls()) == n and app.fake.robot_calls()
    two(t)


def test_schedule_writes_and_the_map_request_follow_the_name(two):
    async def t(app, b, raw, hit):
        await hit("POST", "/api/extras/schedule_enable?robot=MOVA%20B", {"id": 1, "enabled": True})
        assert raw[B] and not raw[A]
        await hit("POST", "/api/map/request?robot=MOVA%20B", {})
        assert b.fake.sent and not app.fake.sent
    two(t)


def test_a_name_that_fits_no_robot_or_path_reaches_nobody(two):
    async def t(app, b, raw, hit):
        body = {"map_id": 7, "room": 2, "name": "Studio"}
        for query, status in (("?robot=Nobody", 404), ("?robot=", 400), ("?robot=MOVA+A&robot=MOVA+B", 400)):
            assert (await hit("POST", "/api/mapedit/room/rename" + query, body))[0] == status
        for method, path in (("POST", "/api/command"), ("POST", "/api/say"), ("POST", "/api/extras/mop_again"),
                             ("GET", "/api/state"), ("GET", "/api/live/index.m3u8"), ("POST", "/api/setup/restart"),
                             ("GET", "/api/setup/status"), ("GET", "/debug/mapprobe")):
            status, answer = await hit(method, path + "?robot=MOVA%20B", {} if method == "POST" else None)
            assert (status, answer) == (404, {"ok": False, "error": "not available for this robot"}), path
        assert not (app.fake.sent or b.fake.sent or raw[A] or raw[B])
    two(t)


def test_schedule_sensor_names_its_robot():
    # the glass card sends it back as ?robot=, so its writes reach the robot whose list it shows
    d = SimpleNamespace(robot=SimpleNamespace(cache={}), cfg=SimpleNamespace(device_name=B))
    assert Discovery.sensors(d)["schedules"][1] == {"schedules": None, "robot": B}


def test_every_path_of_the_page_exists_for_an_extra_robot(two):
    paths = {"/" + p for p in re.findall(r'(?:get|post)\("(api/[a-z_/]+)"', (UI / "map.js").read_text())} - {"/api/state"}

    async def t(app, b, raw, hit):
        table = web._robot_tables({B: (b.ctx, b.extras)})[B][2]
        missing = {p for p in paths if p not in table and p[len(web.EXTRAS):] not in web.ROBOT_EXTRAS}
        assert len(paths) > 40 and not missing
    two(t)


def test_page_names_its_robot_in_every_request():
    js = (UI / "map.js").read_text()
    assert js.count("fetch(") == 1 and "return fetch(forRobot(path), init)" in js
    assert 'src = forRobot("api/' in js and 'src = "api' not in js
