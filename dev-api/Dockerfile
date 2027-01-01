FROM node:24-slim

WORKDIR /app

COPY dev-api/*.mjs ./
COPY wordpress/wp-content/plugins/ayuntra-commerce/seed ./seed

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4100

EXPOSE 4100

CMD ["node", "server.mjs"]
