# MOVA Local without Home Assistant's Supervisor: plain Docker, HA Container or HA Core (docs/DOCKER.md).
# The Home Assistant add-on is built from addon/Dockerfile instead.
# python:3.13-alpine, pinned; update the digest on purpose
FROM python:3.13-alpine@sha256:758d04216452bb905dc25d2c34792b88c111eb4306b754a4cabb655293fca8a5

# Stdlib only, no pip. ffmpeg remuxes camera clips; openssl decrypts the robot's album (album_export).
# The hub's TLS-PSK broker needs PSK support in Python's ssl module; the build fails here otherwise.
RUN apk add --no-cache ffmpeg openssl \
 && python3 -c 'import ssl, sys; assert sys.version_info >= (3, 13), sys.version; assert hasattr(ssl.SSLContext, "set_psk_server_callback"), "no TLS-PSK"'

WORKDIR /app
COPY mova_local/ /app/mova_local/
# The base image ships no bytecode and the container can't write any: without this, every video pull (a new Python
# process) compiles all its imports first, 2.5 s on a slow NAS.
RUN python3 -c 'import mova_local.__main__, mova_local.hub.xnet.__main__'
# MOVA_LOCAL_STANDALONE: without the Supervisor, loopback may use the setup page, and only with a loopback Host
# (docs/DOCKER.md). Never set SUPERVISOR_TOKEN: it turns the Supervisor's 172.30.32.x trust back on.
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 MOVA_LOCAL_STANDALONE=1

# /data: options.json (written by you) and the add-on's state.
VOLUME ["/data"]
CMD ["python3", "-m", "mova_local", "/data/options.json", "/data"]
