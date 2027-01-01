# The web app for the home lab. Build from the top folder: docker build -f deploy/web/Dockerfile .
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /source
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.ts tailwind.config.ts tsconfig*.json ./
COPY public public
COPY src src
RUN npm run build

FROM nginx/nginx-unprivileged:1.30.9-alpine@sha256:b9d79d7aac95e04034fa9db151ec63d82bf3f9dd5fdeca24407901e1e9ff8509
COPY deploy/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/web/security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build /source/dist /usr/share/nginx/html
