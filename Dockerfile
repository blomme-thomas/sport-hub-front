FROM node:26-bookworm-slim AS build
ARG APP_BASE_PATH=/
WORKDIR /app
COPY . .
RUN npm ci --ignore-scripts && npm run build -- --base-href "$APP_BASE_PATH"

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/sport-hub-front/browser /usr/share/nginx/html
EXPOSE 80
