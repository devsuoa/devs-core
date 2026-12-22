# Base images are pinned by digest, so a changed or hijacked tag can't slip into a deploy. The tag is
# kept for reading; the digest wins. To update: look up the tag's new digest (docker buildx imagetools
# inspect <tag>) and replace both here, which also brings in that image's security fixes.

# Build: compile and package the API. Tests run in CI, where Docker-in-Docker is available.
FROM maven:3.10.2-eclipse-temurin-27@sha256:f290c21ed5f807f94c4d9cb4bfd7d73fa2be3b3905ee508130352935eea0e23f AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src src
RUN mvn -B -q -DskipTests package && cp target/devs-api-*.jar /api.jar

# Run: JRE only, as an unprivileged user with nothing writable except the local storage folder.
FROM eclipse-temurin:25-jre-noble@sha256:e1f573688f5faf6da5726c0edc3a52bfd8b160f512532ba3aa5a37a79d5c9ffb
RUN useradd --system --uid 10001 --no-create-home api \
 && mkdir -p /app /data/storage \
 && chown api /data/storage
COPY --from=build /api.jar /app/api.jar
USER 10001
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "/app/api.jar"]
