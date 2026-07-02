# Multi-stage build for the order-service Spring Boot application
# Builder: Maven + JDK 21 | Runtime: UBI9 + JRE 21
FROM maven:3.9.6-eclipse-temurin-21 AS builder
ARG GIT_COMMIT=unknown
WORKDIR /app

# Copy pom and source
COPY pom.xml .
COPY src ./src

# Package the application
RUN mvn clean package -DskipTests -q

# ── Runtime ──
FROM registry.access.redhat.com/ubi9/openjdk-21-runtime:latest
ARG GIT_COMMIT=unknown
LABEL commit="$GIT_COMMIT"
WORKDIR /app

COPY --from=builder /app/target/order-service-*.jar app.jar

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=5 \
  CMD curl -f http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["java", "-jar", "app.jar"]
