import axios from "axios";

const SOURCES = [
  "https://raw.githubusercontent.com/bdrakib123/HOON/main/apiUrl.json",
  "https://raw.githubusercontent.com/bdrakib123/api-urls-ping/main/data/urls.json"
];

const isHttpUrl = (value) =>
  typeof value === "string" && /^https?:\/\//i.test(value);

function collectUrls(value, urls = []) {
  if (typeof value === "string") {
    if (isHttpUrl(value)) urls.push(value);
    return urls;
  }

  if (Array.isArray(value)) {
    for (const item of value) collectUrls(item, urls);
    return urls;
  }

  if (value && typeof value === "object") {
    for (const item of Object.values(value)) {
      collectUrls(item, urls);
    }
  }

  return urls;
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed. Use GET."
    });
  }

  try {
    // Fetch both GitHub Raw JSON files independently.
    const sourceResults = await Promise.all(
      SOURCES.map(async (source) => {
        try {
          const response = await axios.get(source, {
            timeout: 4000,
            responseType: "json"
          });

          const urls = collectUrls(response.data);

          return {
            source,
            status: "success",
            total: urls.length,
            urls
          };
        } catch (error) {
          return {
            source,
            status: "failed",
            error: error.message,
            urls: []
          };
        }
      })
    );

    // Merge URLs from both sources and remove duplicates.
    const urls = [...new Set(sourceResults.flatMap((item) => item.urls))];

    if (!urls.length) {
      return res.status(502).json({
        success: false,
        message: "No URLs could be loaded from either source.",
        sources: sourceResults.map(({ urls: _urls, ...item }) => item),
        total: 0,
        results: []
      });
    }

    // Ping every unique URL concurrently.
    const results = await Promise.all(
      urls.map(async (url) => {
        const start = Date.now();

        try {
          const response = await axios.get(url, {
            timeout: 6000,
            validateStatus: () => true
          });

          return {
            url,
            status: "success",
            reachable: true,
            httpStatus: response.status,
            time: Date.now() - start
          };
        } catch (error) {
          return {
            url,
            status: "failed",
            reachable: false,
            error: error.message,
            time: Date.now() - start
          };
        }
      })
    );

    const successful = results.filter((item) => item.reachable).length;

    return res.status(200).json({
      success: true,
      sources: sourceResults.map(({ urls: _urls, ...item }) => item),
      total: results.length,
      successful,
      failed: results.length - successful,
      results
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
}
