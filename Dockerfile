FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Vazio = mesma origem: o front chama /api no próprio domínio (sem o fallback localhost:8000 do env.ts).
ARG VITE_API_URL=""
ARG VITE_MICROSOFT_TENANT_ID=""
ARG VITE_MICROSOFT_CLIENT_ID=""
ARG VITE_ALLOW_PASSWORD_LOGIN_FOR_ALL_ROLES=""
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
