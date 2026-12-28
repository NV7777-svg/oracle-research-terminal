FROM python:3.12-slim
WORKDIR /app
COPY requirements.lock.txt .
RUN pip install --no-cache-dir -r requirements.lock.txt
COPY oracle oracle
COPY web web
COPY data/facts.sqlite data/facts.sqlite
RUN useradd --create-home oracle
USER oracle
EXPOSE 8000
CMD ["uvicorn","oracle.app:app","--host","0.0.0.0","--port","8000"]
