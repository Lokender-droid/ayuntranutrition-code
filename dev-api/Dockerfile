FROM node:24-slim

WORKDIR /app

COPY *.mjs ./

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4100

EXPOSE 4100

CMD ["node", "server.mjs"]
