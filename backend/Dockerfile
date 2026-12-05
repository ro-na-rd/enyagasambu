FROM node:24-alpine
RUN apk add --no-cache wget

RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN chmod +x /app/start-production.sh

USER appuser

EXPOSE 5000
CMD ["./start-production.sh"]
