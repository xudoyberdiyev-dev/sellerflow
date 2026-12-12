# --- 1. Superadmin UI ---
FROM node:22-alpine@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498 AS ui
WORKDIR /ui
COPY admin-ui/package.json admin-ui/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY admin-ui/ ./
RUN npm run build

# --- 2. Backend ---
FROM maven:3.9-eclipse-temurin-21@sha256:99e61abcff91a9b1333463bd8451fb18495d6eba9250ac66a338b518f8278320 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
COPY --from=ui /ui/dist ./src/main/resources/static/admin
# Testlar CI'da ishga tushiriladi (.github/workflows/ci.yml); image yig'ishda o'tkazib yuboriladi
RUN mvn -q -B -DskipTests package

# --- 3. Run ---
FROM eclipse-temurin:21-jre@sha256:29a28010cbba870b62ada5c495c258393aef8476c9ba886059de4901024bbd6b
WORKDIR /app
RUN useradd --system --uid 10001 sellerflow
COPY --from=build /app/target/sellerflow-*.jar /app/app.jar
USER sellerflow
EXPOSE 8080
# N-7: OOM bo'lsa JVM chiqadi (Docker restart: unless-stopped qayta ishga tushiradi); heap 65% — non-heap uchun joy
ENV JAVA_OPTS="-XX:MaxRAMPercentage=65 -XX:+ExitOnOutOfMemoryError -Duser.timezone=UTC"
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
