import UsageLog from "../models/UsageLog.js";

export async function getUsageSummary(req, res, next) {
  try {
    const userId = req.headers["x-user-id"] || req.query.userId || "anonymous";

    const [totals] = await UsageLog.aggregate([
      { $match: { userId } },
      {
        $group: {
          _id: null,
          totalRequests: { $sum: 1 },
          totalTokens: { $sum: "$totalTokens" },
          totalCostUsd: { $sum: "$estimatedCostUsd" },
          cacheHits: { $sum: { $cond: ["$cacheHit", 1, 0] } },
          avgLatencyMs: { $avg: "$latencyMs" },
        },
      },
    ]);

    const byProvider = await UsageLog.aggregate([
      { $match: { userId } },
      {
        $group: {
          _id: "$provider",
          requests: { $sum: 1 },
          tokens: { $sum: "$totalTokens" },
          costUsd: { $sum: "$estimatedCostUsd" },
        },
      },
      { $sort: { requests: -1 } },
    ]);

    const timeline = await UsageLog.aggregate([
      { $match: { userId } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          tokens: { $sum: "$totalTokens" },
          requests: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({
      totals: totals || { totalRequests: 0, totalTokens: 0, totalCostUsd: 0, cacheHits: 0, avgLatencyMs: 0 },
      byProvider,
      timeline,
    });
  } catch (err) {
    next(err);
  }
}

export async function getRecentLogs(req, res, next) {
  try {
    const userId = req.headers["x-user-id"] || req.query.userId || "anonymous";
    const logs = await UsageLog.find({ userId }).sort({ createdAt: -1 }).limit(50);
    res.json(logs);
  } catch (err) {
    next(err);
  }
}
