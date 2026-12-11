FROM python:3.12-slim-bookworm AS build
RUN apt-get update && apt-get install -y --no-install-recommends build-essential pkg-config default-libmysqlclient-dev \
    && rm -rf /var/lib/apt/lists/*
COPY backend/requirements.txt /requirements.txt
RUN pip wheel --no-cache-dir --wheel-dir /wheels -r /requirements.txt

FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends libmariadb3 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --user-group --uid 10001 recipe
COPY --from=build /wheels /wheels
COPY backend/requirements.txt /requirements.txt
RUN pip install --no-cache-dir --no-index --find-links=/wheels -r /requirements.txt && rm -rf /wheels
WORKDIR /app
COPY backend /app
COPY miniprogram/assets /app/assets
COPY data/catalog/assets /app/assets
COPY data/app-media/assets /app/assets
ENV YK_ASSET_ROOT=/app/assets
RUN mkdir -p /app/uploads /app/static-built && chown -R recipe:recipe /app/uploads /app/static-built
USER recipe
RUN python manage.py collectstatic --noinput
EXPOSE 8000
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "2", "--threads", "2", "--access-logfile", "-"]
