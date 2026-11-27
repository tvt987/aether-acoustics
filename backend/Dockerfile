# Stage 1: Restore, build, and publish .NET 10 Acoustic DSP API
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Directory.Build.props Aether.sln ./
COPY src/Aether.Domain/Aether.Domain.csproj src/Aether.Domain/
COPY src/Aether.Api/Aether.Api.csproj src/Aether.Api/
COPY tests/Aether.Api.Tests/Aether.Api.Tests.csproj tests/Aether.Api.Tests/

RUN dotnet restore Aether.sln

COPY src ./src
RUN dotnet publish src/Aether.Api/Aether.Api.csproj -c Release -o /app/publish --no-restore

# Stage 2: Minimal non-root ASP.NET Core 10 runtime
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080
ENV ASPNETCORE_ENVIRONMENT=Production

COPY --from=build /app/publish ./

USER $APP_UID
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8080/health || exit 1

ENTRYPOINT ["dotnet", "Aether.Api.dll"]
