# Engineering Cockpit 3 – Server mit Oberfläche (web/). Datenbank: PostgreSQL (siehe docker-compose.yml)
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    COCKPIT_HOST=0.0.0.0 \
    COCKPIT_PORT=8080 \
    COCKPIT_DATA_DIR=/daten

WORKDIR /app
COPY server/requirements.txt server/requirements.txt
RUN pip install --no-cache-dir -r server/requirements.txt

COPY server/ server/
COPY web/ web/
# Demo mit Beispieldaten unter /demo/ (gebaut von entwurf/build_pages.py)
COPY index.html app.js dc-runtime.js web/demo/

# ohne Root-Rechte laufen; server/ beschreibbar, weil config.py dort cockpit.ini anlegt
RUN useradd --system --uid 10001 cockpit \
 && mkdir -p /daten \
 && chown -R cockpit /daten /app/server
USER cockpit

EXPOSE 8080
VOLUME ["/daten"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8080/api/v1/status', timeout=4)"
CMD ["python", "server/main.py"]
