# Imagem da aplicação web (Django + Daphne).
# Base enxuta com Python 3.12.
FROM python:3.12-slim

# Evita arquivos .pyc e deixa o log do Python sair na hora (sem buffer).
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Instala as dependências primeiro (aproveita o cache de camadas do Docker:
# só reinstala se o requirements.txt mudar).
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copia o restante do código.
COPY . .

# Porta do Daphne.
EXPOSE 8000

# Sobe o servidor ASGI (atende HTTP e WebSocket no mesmo processo).
# As migrações são aplicadas pelo comando do docker-compose antes deste.
CMD ["daphne", "-b", "0.0.0.0", "-p", "8000", "config.asgi:application"]
