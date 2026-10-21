import axios from "axios";

const API_URL =
  "https://raw.githubusercontent.com/bdrakib6t9/HOON/main/apiUrl.json";

export default async function handler(req, res) {
  try {
    // 🌐 GitHub Raw থেকে API URLs নেওয়া
    const { data: urlsData } = await axios.get(API_URL, {
      timeout: 15000
    });

    if (!urlsData || typeof urlsData !== "object") {
      throw new Error("Invalid apiUrl.json");
    }

    // Object-এর সব URL নেওয়া
    const urls = Object.values(urlsData).filter(
      (url) =>
        typeof url === "string" &&
        /^https?:\/\//i.test(url)
    );

    if (!urls.length) {
      throw new Error("No valid URLs found in apiUrl.json");
    }

    const results = await Promise.allSettled(
      urls.map(async (url) => {
        try {
          const start = Date.now();

          const response = await axios.get(url, {
            timeout: 10000,
            validateStatus: () => true
          });

          return {
            url,
            status: "success",
            httpStatus: response.status,
            time: Date.now() - start
          };
        } catch (err) {
          return {
            url,
            status: "failed",
            error: err.message
          };
        }
      })
    );

    res.status(200).json({
      success: true,
      source: API_URL,
      total: urls.length,
      results: results.map((item) => item.value ?? item.reason)
    });

  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message
    });
  }
}
