"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetricsService = void 0;
const path = __importStar(require("path"));
const fs = __importStar(require("fs"));
class MetricsService {
    static instance;
    metrics = new Map();
    agentPerformance = new Map();
    systemMetrics;
    metricsFile;
    constructor(context) {
        this.systemMetrics = {
            totalFilesScanned: 0,
            totalIssuesFound: 0,
            averageScanTime: 0,
            totalApiCalls: 0,
            apiSuccessRate: 100,
            cacheHitRate: 0,
            memoryUsage: 0,
            uptime: 0,
        };
        // Initialize metrics file path
        this.metricsFile = path.join(context.globalStorageUri.fsPath, 'metrics.json');
        // Ensure directory exists
        this.ensureMetricsDirectory();
        // Load existing metrics
        this.loadMetrics();
        // Start periodic metric collection
        this.startMetricCollection();
    }
    static getInstance(context) {
        if (!MetricsService.instance && context) {
            MetricsService.instance = new MetricsService(context);
        }
        return MetricsService.instance;
    }
    ensureMetricsDirectory() {
        const dir = path.dirname(this.metricsFile);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }
    loadMetrics() {
        try {
            if (fs.existsSync(this.metricsFile)) {
                const data = JSON.parse(fs.readFileSync(this.metricsFile, 'utf8'));
                if (data.metrics) {
                    this.metrics = new Map(Object.entries(data.metrics));
                }
                if (data.agentPerformance) {
                    this.agentPerformance = new Map(Object.entries(data.agentPerformance));
                }
                if (data.systemMetrics) {
                    this.systemMetrics = { ...this.systemMetrics, ...data.systemMetrics };
                }
            }
        }
        catch (error) {
            console.warn('Failed to load metrics:', error);
        }
    }
    saveMetrics() {
        try {
            const data = {
                metrics: Object.fromEntries(this.metrics),
                agentPerformance: Object.fromEntries(this.agentPerformance),
                systemMetrics: this.systemMetrics,
                timestamp: Date.now(),
            };
            fs.writeFileSync(this.metricsFile, JSON.stringify(data, null, 2));
        }
        catch (error) {
            console.warn('Failed to save metrics:', error);
        }
    }
    startMetricCollection() {
        // Update uptime every minute
        setInterval(() => {
            this.updateSystemMetrics();
        }, 60000);
    }
    updateSystemMetrics() {
        // Update memory usage
        const memoryUsage = process.memoryUsage();
        this.systemMetrics.memoryUsage = Math.round(memoryUsage.heapUsed / 1024 / 1024); // MB
        // Update uptime
        this.systemMetrics.uptime = process.uptime();
    }
    // Public API methods
    recordAgentPerformance(agent, timeSpent, issuesFound, success = true) {
        // Record metric
        this.recordMetric(agent, 'performance', timeSpent, {
            issuesFound,
            success,
        });
        // Update agent performance stats
        const existing = this.agentPerformance.get(agent) || {
            agent,
            totalRuns: 0,
            totalTimeSpent: 0,
            averageTimePerRun: 0,
            totalIssuesFound: 0,
            lastRunTimestamp: 0,
            successRate: 100,
            errors: 0,
        };
        existing.totalRuns++;
        existing.totalTimeSpent += timeSpent;
        existing.totalIssuesFound += issuesFound;
        existing.lastRunTimestamp = Date.now();
        if (!success) {
            existing.errors++;
        }
        existing.successRate = ((existing.totalRuns - existing.errors) / existing.totalRuns) * 100;
        existing.averageTimePerRun = existing.totalTimeSpent / existing.totalRuns;
        this.agentPerformance.set(agent, existing);
        // Update system metrics
        this.systemMetrics.totalFilesScanned++;
        this.systemMetrics.totalIssuesFound += issuesFound;
        // Recalculate average scan time
        const totalTime = this.agentPerformance.get('total')?.totalTimeSpent || 0;
        const totalScans = this.agentPerformance.get('total')?.totalRuns || 1;
        this.systemMetrics.averageScanTime = totalTime / totalScans;
        // Save metrics
        this.saveMetrics();
    }
    recordApiCall(agent, duration, success, tokenCount, error) {
        this.recordMetric(agent, 'api_call', duration, {
            success,
            tokenCount,
            error,
        });
        // Update system metrics
        this.systemMetrics.totalApiCalls++;
        if (!success) {
            // Update failure rate
            const failures = this.getMetricCount('api_call_failure') || 0;
            this.recordMetric('system', 'api_call_failure', 1);
            this.systemMetrics.apiSuccessRate =
                ((this.systemMetrics.totalApiCalls - failures - 1) / this.systemMetrics.totalApiCalls) *
                    100;
        }
    }
    recordCacheHit(agent, hit) {
        this.recordMetric(agent, 'cache', hit ? 1 : 0);
        // Update cache hit rate
        const hits = this.getMetricCount('cache_hit') || 0;
        const misses = this.getMetricCount('cache_miss') || 0;
        if (hit) {
            this.recordMetric('system', 'cache_hit', 1);
        }
        else {
            this.recordMetric('system', 'cache_miss', 1);
        }
        const total = hits + misses + 1;
        this.systemMetrics.cacheHitRate = ((hits + (hit ? 1 : 0)) / total) * 100;
    }
    recordMetric(agent, type, value, metadata) {
        const key = `${agent}:${type}`;
        const record = {
            timestamp: Date.now(),
            agent,
            type,
            value,
            metadata,
        };
        if (!this.metrics.has(key)) {
            this.metrics.set(key, []);
        }
        const records = this.metrics.get(key);
        records.push(record);
        // Keep only last 1000 records per metric
        if (records.length > 1000) {
            records.shift();
        }
        // Also update global agent performance
        if (type === 'performance') {
            const existing = this.agentPerformance.get('total') || {
                agent: 'total',
                totalRuns: 0,
                totalTimeSpent: 0,
                averageTimePerRun: 0,
                totalIssuesFound: 0,
                lastRunTimestamp: 0,
                successRate: 100,
                errors: 0,
            };
            existing.totalRuns++;
            existing.totalTimeSpent += value;
            existing.lastRunTimestamp = Date.now();
            existing.averageTimePerRun = existing.totalTimeSpent / existing.totalRuns;
            this.agentPerformance.set('total', existing);
        }
    }
    getAgentPerformance(agent) {
        return this.agentPerformance.get(agent);
    }
    getAllAgentPerformance() {
        return Array.from(this.agentPerformance.values());
    }
    getSystemMetrics() {
        this.updateSystemMetrics();
        return { ...this.systemMetrics };
    }
    getMetrics(agent, type, startTime, endTime) {
        let filtered = [];
        if (agent && type) {
            const key = `${agent}:${type}`;
            filtered = this.metrics.get(key) || [];
        }
        else if (agent) {
            // Get all metrics for this agent
            for (const [key, records] of this.metrics.entries()) {
                if (key.startsWith(`${agent}:`)) {
                    filtered.push(...records);
                }
            }
        }
        else if (type) {
            // Get all metrics of this type
            for (const [key, records] of this.metrics.entries()) {
                if (key.endsWith(`:${type}`)) {
                    filtered.push(...records);
                }
            }
        }
        else {
            // Get all metrics
            for (const records of this.metrics.values()) {
                filtered.push(...records);
            }
        }
        // Apply time filters
        if (startTime) {
            filtered = filtered.filter(record => record.timestamp >= startTime);
        }
        if (endTime) {
            filtered = filtered.filter(record => record.timestamp <= endTime);
        }
        return filtered.sort((a, b) => b.timestamp - a.timestamp);
    }
    getMetricCount(type, agent) {
        const metrics = this.getMetrics(agent, type);
        return metrics.reduce((sum, metric) => sum + metric.value, 0);
    }
    getMetricAverage(type, agent) {
        const metrics = this.getMetrics(agent, type);
        if (metrics.length === 0)
            return 0;
        const sum = metrics.reduce((total, metric) => total + metric.value, 0);
        return sum / metrics.length;
    }
    getPerformanceReport() {
        const report = {
            timestamp: Date.now(),
            system: this.getSystemMetrics(),
            agents: this.getAllAgentPerformance(),
            summary: {
                totalAgents: this.agentPerformance.size - 1, // Exclude 'total'
                mostActiveAgent: this.getMostActiveAgent(),
                slowestAgent: this.getSlowestAgent(),
                mostEffectiveAgent: this.getMostEffectiveAgent(),
                overallHealthScore: this.calculateHealthScore(),
            },
            recommendations: this.generateRecommendations(),
        };
        return report;
    }
    getMostActiveAgent() {
        let maxRuns = 0;
        let mostActive = 'none';
        for (const [agent, metrics] of this.agentPerformance.entries()) {
            if (agent !== 'total' && metrics.totalRuns > maxRuns) {
                maxRuns = metrics.totalRuns;
                mostActive = agent;
            }
        }
        return mostActive;
    }
    getSlowestAgent() {
        let maxTime = 0;
        let slowest = 'none';
        for (const [agent, metrics] of this.agentPerformance.entries()) {
            if (agent !== 'total' && metrics.averageTimePerRun > maxTime) {
                maxTime = metrics.averageTimePerRun;
                slowest = agent;
            }
        }
        return slowest;
    }
    getMostEffectiveAgent() {
        let maxIssuesPerRun = 0;
        let mostEffective = 'none';
        for (const [agent, metrics] of this.agentPerformance.entries()) {
            if (agent !== 'total' && metrics.totalRuns > 0) {
                const issuesPerRun = metrics.totalIssuesFound / metrics.totalRuns;
                if (issuesPerRun > maxIssuesPerRun) {
                    maxIssuesPerRun = issuesPerRun;
                    mostEffective = agent;
                }
            }
        }
        return mostEffective;
    }
    calculateHealthScore() {
        const weights = {
            apiSuccessRate: 0.3,
            cacheHitRate: 0.2,
            averageScanTime: 0.2,
            agentSuccessRate: 0.3,
        };
        let score = 0;
        // API success rate component (0-100 scaled to 0-30)
        score += (this.systemMetrics.apiSuccessRate / 100) * weights.apiSuccessRate * 100;
        // Cache hit rate component (0-100 scaled to 0-20)
        score += (this.systemMetrics.cacheHitRate / 100) * weights.cacheHitRate * 100;
        // Average scan time component (faster is better)
        // Assuming optimal scan time < 2 seconds
        const scanTimeScore = Math.max(0, 100 - this.systemMetrics.averageScanTime * 10);
        score += (scanTimeScore / 100) * weights.averageScanTime * 100;
        // Agent success rate component
        let totalSuccessRate = 0;
        let agentCount = 0;
        for (const [agent, metrics] of this.agentPerformance.entries()) {
            if (agent !== 'total') {
                totalSuccessRate += metrics.successRate;
                agentCount++;
            }
        }
        const avgSuccessRate = agentCount > 0 ? totalSuccessRate / agentCount : 100;
        score += (avgSuccessRate / 100) * weights.agentSuccessRate * 100;
        return Math.min(100, Math.round(score));
    }
    generateRecommendations() {
        const recommendations = [];
        const system = this.systemMetrics;
        if (system.apiSuccessRate < 90) {
            recommendations.push('API success rate is low. Check API key configuration and network connectivity.');
        }
        if (system.cacheHitRate < 50) {
            recommendations.push('Cache hit rate is low. Consider increasing cache duration or size.');
        }
        if (system.averageScanTime > 5000) {
            recommendations.push('Average scan time is high. Consider optimizing agent algorithms or reducing file size limits.');
        }
        for (const [agent, metrics] of this.agentPerformance.entries()) {
            if (agent !== 'total' && metrics.successRate < 80) {
                recommendations.push(`Agent "${agent}" has low success rate (${metrics.successRate.toFixed(1)}%). Review configuration.`);
            }
        }
        return recommendations.slice(0, 5); // Return top 5 recommendations
    }
    clearMetrics() {
        this.metrics.clear();
        this.agentPerformance.clear();
        this.systemMetrics = {
            totalFilesScanned: 0,
            totalIssuesFound: 0,
            averageScanTime: 0,
            totalApiCalls: 0,
            apiSuccessRate: 100,
            cacheHitRate: 0,
            memoryUsage: 0,
            uptime: 0,
        };
        this.saveMetrics();
    }
    exportMetrics(format = 'json') {
        const report = this.getPerformanceReport();
        switch (format) {
            case 'json':
                return JSON.stringify(report, null, 2);
            case 'csv':
                return this.convertToCsv(report);
            case 'html':
                return this.convertToHtml(report);
            default:
                return JSON.stringify(report, null, 2);
        }
    }
    convertToCsv(report) {
        const rows = [];
        // Header
        rows.push('Metric,Value,Timestamp');
        // System metrics
        for (const [key, value] of Object.entries(report.system)) {
            rows.push(`system.${key},${value},${report.timestamp}`);
        }
        // Agent metrics
        for (const agent of report.agents) {
            for (const [key, value] of Object.entries(agent)) {
                if (key !== 'agent') {
                    rows.push(`agent.${agent.agent}.${key},${value},${report.timestamp}`);
                }
            }
        }
        return rows.join('\n');
    }
    convertToHtml(report) {
        return `
<!DOCTYPE html>
<html>
<head>
  <title>Gemini Code Reviewer Metrics Report</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; }
    .summary { background: #f5f5f5; padding: 20px; border-radius: 5px; margin-bottom: 30px; }
    .metric { margin: 10px 0; }
    .health-score { 
      font-size: 24px; 
      font-weight: bold; 
      color: ${report.summary.overallHealthScore > 80
            ? 'green'
            : report.summary.overallHealthScore > 60
                ? 'orange'
                : 'red'};
    }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th, td { padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
    th { background-color: #f2f2f2; }
  </style>
</head>
<body>
  <h1>Gemini Code Reviewer Metrics Report</h1>
  <p>Generated: ${new Date(report.timestamp).toLocaleString()}</p>
  
  <div class="summary">
    <h2>System Health Score: <span class="health-score">${report.summary.overallHealthScore}/100</span></h2>
    <p>Most Active Agent: ${report.summary.mostActiveAgent}</p>
    <p>Slowest Agent: ${report.summary.slowestAgent}</p>
    <p>Most Effective Agent: ${report.summary.mostEffectiveAgent}</p>
  </div>
  
  <h2>System Metrics</h2>
  <table>
    <tr><th>Metric</th><th>Value</th></tr>
    ${Object.entries(report.system)
            .map(([key, value]) => `
      <tr>
        <td>${key.replace(/([A-Z])/g, ' $1').trim()}</td>
        <td>${typeof value === 'number'
            ? key.includes('Rate') || key.includes('Score')
                ? `${Math.round(value)}%`
                : key.includes('Time')
                    ? `${(value / 1000).toFixed(2)}s`
                    : value
            : value}</td>
      </tr>
    `)
            .join('')}
  </table>
  
  <h2>Agent Performance</h2>
  <table>
    <tr>
      <th>Agent</th>
      <th>Total Runs</th>
      <th>Avg Time</th>
      <th>Issues Found</th>
      <th>Success Rate</th>
    </tr>
    ${report.agents
            .filter((a) => a.agent !== 'total')
            .map((agent) => `
      <tr>
        <td>${agent.agent}</td>
        <td>${agent.totalRuns}</td>
        <td>${(agent.averageTimePerRun / 1000).toFixed(2)}s</td>
        <td>${agent.totalIssuesFound}</td>
        <td>${agent.successRate.toFixed(1)}%</td>
      </tr>
    `)
            .join('')}
  </table>
  
  ${report.recommendations.length > 0
            ? `
    <h2>Recommendations</h2>
    <ul>
      ${report.recommendations.map((rec) => `<li>${rec}</li>`).join('')}
    </ul>
  `
            : ''}
</body>
</html>`;
    }
}
exports.MetricsService = MetricsService;
//# sourceMappingURL=MetricsService.js.map