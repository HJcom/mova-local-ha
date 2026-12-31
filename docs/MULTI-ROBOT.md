# Several robots on one add-on

Every robot of a region dials the same cloud host name and port (for example `20000.mt.us.iot.mova-tech.com:19974`, PROTOCOL §1). A local DNS override can answer that name with one address only, so two add-ons cannot each take one robot. Instead, one add-on takes every robot: the MQTT listener keeps one slot per robot and tells them apart by DID, and by address while a robot's DID is still to be learned.

## Setting it up

1. Set `device_ip` for the first robot (pin it in your router's DHCP first). The add-on refuses `extra_robots` without it.
2. Add the other robots to `extra_robots` as a JSON list:

   ```json
   [{"device_name": "MOVA V50 Ultra up", "device_ip": "192.168.1.51", "device_model": "mova.vacuum.r2582c"}]
   ```

   Keys: `device_name` and `device_ip` (required), `device_model` (default: the first robot's), `device_id`, `device_uid`, `mac`. Every robot needs its own `device_name`, since the entity ids come from it, and its own `device_ip`.
3. Point each robot at the add-on the same way as the first (DNS override, internet block). The certificate chain is shared.
4. Restart the add-on. Each extra robot's entities appear under its own name.

## What each extra robot gets

- Its own Home Assistant device and entities (vacuum, maps, rooms, schedules, consumables, photos).
- The map page: pick the robot at the top. The routes behind it (`/api/map`, `/api/mapedit`, `/api/mapvault`, `/api/rooms`, `/api/shortcuts`, `/api/cruise`, `/api/schedules`, `/api/settings`, `/api/gallery` and `/api/extras/schedule*`) take `?robot=<device_name>`; without it they answer for the first robot. `GET /api/state` lists the names in `robots`. An unknown name, or another `/api/` route with an extra robot's name, answers 404 and does nothing.
- Its own data folder, `/data/robots/<device_name as in its entity ids>/`: DID, events, upload ledger, map vault. Renaming the robot starts a new folder.
- Photo export into `photo_export_dir/<device_name as in its entity ids>/` when `photo_export` is on.

## What stays with the first robot

The hub and real-time video (`hub`, `rt_url`, `camera_pin`), the album export, speech (Say and the assistant), the setup page and the debug endpoint, and the cloud API port (`integration_api`). The other options (`region`, MQTT, `discovery_set`, `obstacle_photos`, `map_destructive`, ports) apply to every robot.

## Behaviour

- With `extra_robots` empty the add-on runs exactly as before.
- A robot whose DID is configured for, or learned by, another slot is refused from any other address. A device client whose DID fits no slot is refused, as before.
- One robot going offline leaves the others online. The setup page's broker check passes once every robot is connected, and otherwise shows the counters of the ones still missing.
- The upload port answers each robot from its own data folder, chosen by the sender's address.
- Robots are told apart by their source address, so they must reach the add-on directly. Behind a port forward or NAT that rewrites the source address (see `bind_host`), every robot looks like the same host and only one works.
