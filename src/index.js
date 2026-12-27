
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/download-count") {
      if (request.method !== "GET") {
        return new Response("Method not allowed", {
          status: 405
        });
      }

      const cache = caches.default;
      const cacheKey = new Request(
        new URL("/api/download-count", url.origin)
      );

      const cached = await cache.match(cacheKey);

      if (cached) {
        return cached;
      }

      try {
        const response = await fetch(
          "https://api.github.com/repos/Chipssster/SmartBallsAndroid/releases?per_page=100",
          {
            headers: {
              Authorization: `Bearer ${env.GITHUB_TOKEN}`,
              Accept: "application/vnd.github+json",
              "X-GitHub-Api-Version": "2022-11-28"
            }
          }
        );

        if (!response.ok) {
          return Response.json(
            { error: "GitHub API error" },
            { status: 502 }
          );
        }

        const releases = await response.json();

        const total = releases
          .filter(release => !release.draft)
          .reduce((sum, release) => {
            const downloads = release.assets
              .filter(asset =>
                asset.name.toLowerCase().endsWith(".apk")
              )
              .reduce(
                (assetSum, asset) =>
                  assetSum + asset.download_count,
                0
              );

            return sum + downloads;
          }, 0);

        const result = Response.json(
          { total },
          {
            headers: {
              "Cache-Control": "public, max-age=900"
            }
          }
        );

        await cache.put(cacheKey, result.clone());

        return result;

      } catch (error) {
        return Response.json(
          { error: "Counter temporarily unavailable" },
          { status: 500 }
        );
      }
    }

    return env.ASSETS.fetch(request);
  }
};
