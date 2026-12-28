
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // API: список релизов и счётчик скачиваний
    if (url.pathname === "/api/releases") {
      if (request.method !== "GET") {
        return Response.json(
          { error: "Method not allowed" },
          { status: 405, headers: { Allow: "GET" } }
        );
      }

      if (!env.GITHUB_TOKEN) {
        return Response.json(
          { error: "Release service is not configured" },
          { status: 503 }
        );
      }

      try {
        const response = await fetch(
          "https://api.github.com/repos/Chipssster/SmartBallsAndroid/releases?per_page=100",
          {
            headers: {
              Authorization: `Bearer ${env.GITHUB_TOKEN}`,
              Accept: "application/vnd.github+json",
              "X-GitHub-Api-Version": "2022-11-28",
              "User-Agent": "SmartBalls-Site"
            }
          }
        );

        if (!response.ok) {
          return Response.json(
            { error: "Could not load releases" },
            { status: 502 }
          );
        }

        const githubReleases = await response.json();

        const releases = githubReleases
          .filter(release => !release.draft && !release.prerelease)
          .map(release => ({
            tagName: release.tag_name,
            name: release.name || release.tag_name,
            publishedAt: release.published_at,
            htmlUrl: release.html_url,
            body: release.body || "",
            assets: (release.assets || [])
              .filter(asset => asset.name.toLowerCase().endsWith(".apk"))
              .map(asset => ({
                name: asset.name,
                downloadUrl: asset.browser_download_url,
                downloadCount: asset.download_count || 0
              }))
          }))
          .filter(release => release.assets.length > 0)
          .sort(
            (a, b) =>
              new Date(b.publishedAt) - new Date(a.publishedAt)
          );

        const totalDownloads = releases.reduce(
          (total, release) =>
            total +
            release.assets.reduce(
              (sum, asset) => sum + asset.downloadCount,
              0
            ),
          0
        );

        return Response.json(
          { totalDownloads, releases },
          {
            headers: {
              "Cache-Control": "public, max-age=300",
              "X-Content-Type-Options": "nosniff"
            }
          }
        );
      } catch {
        return Response.json(
          { error: "Release service temporarily unavailable" },
          { status: 502 }
        );
      }
    }

    // Все остальные запросы обслуживаются обычными файлами сайта
    return env.ASSETS.fetch(request);
  }
};
