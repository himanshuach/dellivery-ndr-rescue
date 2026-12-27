FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node package.json *.js brands.json ./
COPY --chown=node:node public ./public
ENV HOST=0.0.0.0 PORT=3000 DB_PATH=/tmp/rescue.db
USER node
EXPOSE 3000
CMD ["node","server.js"]
