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
exports.AgentManager = void 0;
// src/managers/AgentManager.ts
const vscode = __importStar(require("vscode"));
const EnhancedCodeQualityAgent_1 = require("../agents/EnhancedCodeQualityAgent");
const EnhancedDocumentationAgent_1 = require("../agents/EnhancedDocumentationAgent");
const EnhancedArchitectureAgent_1 = require("../agents/EnhancedArchitectureAgent");
const EnhancedSecurityAgent_1 = require("../agents/EnhancedSecurityAgent");
const EnhancedPerformanceAgent_1 = require("../agents/EnhancedPerformanceAgent");
const IntegrationAgent_1 = require("../agents/IntegrationAgent");
class PriorityCalculator {
    calculatePriorities(issues) {
        return issues
            .map(issue => {
            let priority = 50; // Default priority
            const typeWeights = {
                critical: 100,
                error: 75,
                warning: 50,
                suggestion: 25,
                info: 10,
            };
            priority = typeWeights[issue.type] || 50;
            // Adjust by confidence
            priority *= issue.confidence || 0.5;
            // Add tag-based adjustments
            if (issue.tags) {
                if (issue.tags.includes('security'))
                    priority *= 1.3;
                if (issue.tags.includes('performance-critical'))
                    priority *= 1.2;
                if (issue.tags.includes('data-loss'))
                    priority *= 1.5;
            }
            // Ensure priority is between 1-100
            priority = Math.max(1, Math.min(100, Math.round(priority)));
            return {
                ...issue,
                priority,
                priorityScore: priority,
            };
        })
            .sort((a, b) => b.priority - a.priority);
    }
}
class AgentManager {
    agents = new Map();
    enabledAgents = new Set();
    priorityCalculator;
    cache = new Map();
    context;
    config;
    constructor(context) {
        this.context = context;
        this.priorityCalculator = new PriorityCalculator();
        this.initializeAgents();
        this.loadConfiguration();
    }
    initializeAgents() {
        try {
            console.log('Initializing agents...');
            // Initialize all available agents
            const agents = [
                { key: 'quality', agent: new EnhancedCodeQualityAgent_1.EnhancedCodeQualityAgent() },
                { key: 'documentation', agent: new EnhancedDocumentationAgent_1.EnhancedDocumentationAgent() },
                { key: 'architecture', agent: new EnhancedArchitectureAgent_1.EnhancedArchitectureAgent() },
                { key: 'security', agent: new EnhancedSecurityAgent_1.EnhancedSecurityAgent(this.context) },
                { key: 'performance', agent: new EnhancedPerformanceAgent_1.EnhancedPerformanceAgent() },
                { key: 'integration', agent: new IntegrationAgent_1.IntegrationAgent() },
            ];
            for (const { key, agent } of agents) {
                try {
                    this.agents.set(key, agent);
                    console.log(`✓ Initialized agent: ${key} (${agent.getName()})`);
                }
                catch (error) {
                    console.warn(`✗ Failed to initialize agent ${key}:`, error);
                }
            }
            // Enable default agents
            const defaultAgents = ['quality', 'documentation', 'security'];
            this.enableAgents(defaultAgents);
            console.log(`Default agents enabled: ${defaultAgents.join(', ')}`);
        }
        catch (error) {
            console.error('Failed to initialize agents:', error);
            // Initialize at least the basic agents as fallback
            this.agents.set('quality', new EnhancedCodeQualityAgent_1.EnhancedCodeQualityAgent());
            this.agents.set('documentation', new EnhancedDocumentationAgent_1.EnhancedDocumentationAgent());
            this.enableAgents(['quality', 'documentation']);
        }
    }
    loadConfiguration() {
        try {
            const config = vscode.workspace.getConfiguration('geminiReviewer');
            this.config = {
                enabledAgents: config.get('enabledAgents', [
                    'quality',
                    'documentation',
                    'security',
                ]),
                useLocalAnalysis: config.get('useLocalAnalysis', true),
                cacheResults: config.get('cacheResults', true),
                cacheDuration: config.get('cacheDuration', 300), // 5 minutes
                concurrencyLimit: config.get('concurrencyLimit', 3),
                maxFileSize: config.get('maxFileSize', 1048576), // 1MB
                enableAI: config.get('enableAI', true),
                minConfidence: config.get('minConfidence', 0.3),
                maxIssuesPerFile: config.get('maxIssuesPerFile', 100),
            };
            console.log('Configuration loaded:', this.config);
            this.enableAgents(this.config.enabledAgents);
        }
        catch (error) {
            console.warn('Failed to load configuration, using defaults:', error);
            this.config = {
                enabledAgents: ['quality', 'documentation', 'security'],
                useLocalAnalysis: true,
                cacheResults: true,
                cacheDuration: 300,
                concurrencyLimit: 3,
                maxFileSize: 1048576,
                enableAI: true,
                minConfidence: 0.3,
                maxIssuesPerFile: 100,
            };
        }
    }
    enableAgents(agentKeys) {
        this.enabledAgents.clear();
        agentKeys.forEach(key => {
            if (this.agents.has(key)) {
                this.enabledAgents.add(key);
                console.log(`Enabled agent: ${key}`);
            }
            else {
                console.warn(`Agent "${key}" not found. Available agents: ${Array.from(this.agents.keys()).join(', ')}`);
            }
        });
    }
    disableAgent(agentKey) {
        this.enabledAgents.delete(agentKey);
        console.log(`Disabled agent: ${agentKey}`);
    }
    getEnabledAgents() {
        return Array.from(this.enabledAgents);
    }
    getAgentStatus() {
        const status = {};
        for (const [key, agent] of this.agents.entries()) {
            status[key] = {
                enabled: this.enabledAgents.has(key),
                capabilities: agent.getCapabilities?.() || [],
            };
        }
        return status;
    }
    async analyzeFile(filePath, content, context) {
        const startTime = Date.now();
        // Generate cache key with content hash for better cache accuracy
        const contentHash = this.hashString(content);
        const cacheKey = `analysis:${filePath}:${contentHash}:${Array.from(this.enabledAgents).sort().join(',')}`;
        // Check cache
        if (this.config.cacheResults) {
            const cached = this.cache.get(cacheKey);
            if (cached && Date.now() - cached.timestamp < this.config.cacheDuration * 1000) {
                console.log(`Using cached analysis for ${filePath}`);
                return cached.data;
            }
        }
        // Check file size
        if (content.length > this.config.maxFileSize) {
            console.warn(`File ${filePath} exceeds size limit (${content.length} > ${this.config.maxFileSize})`);
            return this.createSizeLimitError(filePath, content.length);
        }
        const results = {};
        const enabledAgentKeys = this.getEnabledAgents();
        if (enabledAgentKeys.length === 0) {
            console.warn('No agents enabled for analysis');
            return results;
        }
        console.log(`Analyzing ${filePath} (${content.length} chars) with agents: ${enabledAgentKeys.join(', ')}`);
        // Run agents with limited concurrency
        const concurrencyLimit = this.config.concurrencyLimit;
        const agentQueue = [...enabledAgentKeys];
        const runningPromises = [];
        while (agentQueue.length > 0 || runningPromises.length > 0) {
            // Start new agents while under concurrency limit
            while (agentQueue.length > 0 && runningPromises.length < concurrencyLimit) {
                const agentKey = agentQueue.shift();
                const agent = this.agents.get(agentKey);
                if (!agent) {
                    console.warn(`Agent ${agentKey} not found, skipping`);
                    continue;
                }
                const promise = this.runAgentAnalysis(agentKey, agent, filePath, content, context, results).finally(() => {
                    // Remove from running promises when done
                    const index = runningPromises.indexOf(promise);
                    if (index > -1) {
                        runningPromises.splice(index, 1);
                    }
                });
                runningPromises.push(promise);
            }
            // Wait for at least one agent to complete if we're at the concurrency limit
            if (runningPromises.length >= concurrencyLimit && runningPromises.length > 0) {
                await Promise.race(runningPromises);
            }
            // If no more agents to start and some are still running, wait for them
            if (agentQueue.length === 0 && runningPromises.length > 0) {
                await Promise.all(runningPromises);
            }
        }
        // Post-process all results
        this.postProcessResults(results, filePath);
        const totalTime = Date.now() - startTime;
        console.log(`Analysis completed in ${totalTime}ms for ${filePath}`);
        // Cache results
        if (this.config.cacheResults) {
            this.cache.set(cacheKey, {
                data: results,
                timestamp: Date.now(),
                filePath,
                contentHash,
            });
            // Clean up old cache entries
            this.cleanupCache();
        }
        return results;
    }
    async runAgentAnalysis(agentKey, agent, filePath, content, context, results) {
        try {
            console.log(`Running ${agentKey} agent...`);
            const agentStartTime = Date.now();
            // Prepare agent context
            const agentContext = {
                ...context,
                config: this.config,
                filePath,
                timestamp: Date.now(),
            };
            const result = (await agent.analyze(filePath, content, agentContext));
            // Apply priority scoring
            if (result.issues && Array.isArray(result.issues)) {
                result.issues = this.priorityCalculator.calculatePriorities(result.issues);
                // Filter by minimum confidence
                result.issues = result.issues.filter((issue) => (issue.confidence || 0) >= this.config.minConfidence);
                // Limit number of issues
                if (result.issues.length > this.config.maxIssuesPerFile) {
                    result.issues = result.issues.slice(0, this.config.maxIssuesPerFile);
                    result.summary += ` (showing top ${this.config.maxIssuesPerFile} issues)`;
                }
            }
            results[agentKey] = {
                ...result,
                timeSpent: Date.now() - agentStartTime,
            };
            console.log(`${agentKey} agent completed in ${Date.now() - agentStartTime}ms with ${result.issues?.length || 0} issues`);
        }
        catch (error) {
            console.error(`Agent ${agentKey} failed:`, error);
            results[agentKey] = this.createAgentErrorResult(agentKey, error);
        }
    }
    postProcessResults(results, filePath) {
        // Add metadata to each result
        Object.keys(results).forEach(agentKey => {
            const result = results[agentKey];
            result.metadata = {
                ...result.metadata,
                filePath,
                analyzedAt: new Date().toISOString(),
                agentVersion: '1.0.0',
            };
        });
    }
    async analyzeProject(files, context) {
        const projectResults = new Map();
        console.log(`Starting project analysis for ${files.length} files...`);
        // Prepare progress reporting
        const progressIncrement = Math.max(1, Math.floor(files.length / 10));
        let processedFiles = 0;
        // Process files with limited concurrency
        const concurrencyLimit = this.config.concurrencyLimit;
        const fileQueue = [...files];
        const runningPromises = [];
        while (fileQueue.length > 0 || runningPromises.length > 0) {
            // Start new files while under concurrency limit
            while (fileQueue.length > 0 && runningPromises.length < concurrencyLimit) {
                const file = fileQueue.shift();
                const promise = this.analyzeFile(file.path, file.content, context)
                    .then(result => {
                    projectResults.set(file.path, result);
                    processedFiles++;
                    // Report progress
                    if (processedFiles % progressIncrement === 0) {
                        const progress = ((processedFiles / files.length) * 100).toFixed(1);
                        console.log(`Project analysis progress: ${progress}% (${processedFiles}/${files.length} files)`);
                    }
                })
                    .catch(error => {
                    console.error(`Failed to analyze ${file.path}:`, error);
                    projectResults.set(file.path, this.createFileErrorResult(file.path, error));
                    processedFiles++;
                })
                    .finally(() => {
                    // Remove from running promises when done
                    const index = runningPromises.indexOf(promise);
                    if (index > -1) {
                        runningPromises.splice(index, 1);
                    }
                });
                runningPromises.push(promise);
            }
            // Wait for at least one file to complete if we're at the concurrency limit
            if (runningPromises.length >= concurrencyLimit && runningPromises.length > 0) {
                await Promise.race(runningPromises);
            }
        }
        console.log(`Project analysis complete. Analyzed ${processedFiles} files.`);
        return projectResults;
    }
    async analyzeProjectSummary(files, context) {
        const fileResults = await this.analyzeProject(files, context);
        // Generate project-wide summary
        const summary = this.generateProjectSummary(fileResults);
        return {
            summary,
            fileResults,
        };
    }
    generateProjectSummary(fileResults) {
        const summary = {
            totalFiles: fileResults.size,
            agentsUsed: new Set(),
            totalIssues: 0,
            issuesBySeverity: {
                critical: 0,
                error: 0,
                warning: 0,
                suggestion: 0,
                info: 0,
            },
            issuesByAgent: {},
            filesWithCriticalIssues: [],
            filesWithErrors: [],
            overallQualityScore: 0,
        };
        let totalQualityScore = 0;
        let filesWithScores = 0;
        for (const [filePath, agentResults] of fileResults.entries()) {
            let fileHasCritical = false;
            let fileHasError = false;
            for (const [agentKey, result] of Object.entries(agentResults)) {
                summary.agentsUsed.add(agentKey);
                // Count issues
                if (result.issues && Array.isArray(result.issues)) {
                    summary.totalIssues += result.issues.length;
                    // Initialize agent counter if needed
                    if (!summary.issuesByAgent[agentKey]) {
                        summary.issuesByAgent[agentKey] = 0;
                    }
                    summary.issuesByAgent[agentKey] += result.issues.length;
                    // Count by severity
                    for (const issue of result.issues) {
                        const severity = issue.type || 'info';
                        if (summary.issuesBySeverity[severity] !== undefined) {
                            summary.issuesBySeverity[severity]++;
                        }
                        if (severity === 'critical')
                            fileHasCritical = true;
                        if (severity === 'error')
                            fileHasError = true;
                    }
                }
                // Accumulate quality scores
                if (result.metrics && typeof result.metrics.qualityScore === 'number') {
                    totalQualityScore += result.metrics.qualityScore;
                    filesWithScores++;
                }
            }
            // Track files with critical issues or errors
            if (fileHasCritical) {
                summary.filesWithCriticalIssues.push(filePath);
            }
            if (fileHasError) {
                summary.filesWithErrors.push(filePath);
            }
        }
        // Calculate overall quality score
        if (filesWithScores > 0) {
            summary.overallQualityScore = Math.round(totalQualityScore / filesWithScores);
        }
        summary.agentsUsed = Array.from(summary.agentsUsed);
        return summary;
    }
    clearCache() {
        const cacheSize = this.cache.size;
        this.cache.clear();
        console.log(`Cache cleared (removed ${cacheSize} entries)`);
    }
    cleanupCache() {
        const now = Date.now();
        const maxAge = this.config.cacheDuration * 1000;
        let removedCount = 0;
        for (const [key, value] of this.cache.entries()) {
            if (now - value.timestamp > maxAge) {
                this.cache.delete(key);
                removedCount++;
            }
        }
        if (removedCount > 0) {
            console.log(`Cleaned up ${removedCount} expired cache entries`);
        }
    }
    getAgent(agentKey) {
        return this.agents.get(agentKey);
    }
    getAvailableAgents() {
        return Array.from(this.agents.keys());
    }
    getAgentCapabilities(agentKey) {
        const agent = this.agents.get(agentKey);
        return agent?.getCapabilities?.() || [];
    }
    getConfiguration() {
        return { ...this.config };
    }
    updateConfiguration(updates) {
        this.config = { ...this.config, ...updates };
        // Update enabled agents if changed
        if (updates.enabledAgents) {
            this.enableAgents(updates.enabledAgents);
        }
        console.log('Configuration updated:', this.config);
    }
    resetConfiguration() {
        this.loadConfiguration();
        console.log('Configuration reset to defaults');
    }
    getCacheStats() {
        return {
            size: this.cache.size,
        };
    }
    async warmupAgents() {
        console.log('Warming up agents...');
        const warmupPromises = [];
        for (const agent of this.agents.values()) {
            if (typeof agent.initialize === 'function') {
                warmupPromises.push(agent.initialize().catch((error) => {
                    console.warn('Agent warmup failed:', error);
                }));
            }
        }
        await Promise.all(warmupPromises);
        console.log('Agents warmed up');
    }
    hashString(str) {
        // Simple hash function for cache keys
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = (hash << 5) - hash + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return Math.abs(hash).toString(36);
    }
    createSizeLimitError(filePath, fileSize) {
        const errorResult = {
            agent: 'AgentManager',
            issues: [
                {
                    id: 'file-too-large',
                    type: 'error',
                    message: `File exceeds size limit (${fileSize} bytes > ${this.config.maxFileSize} bytes)`,
                    suggestion: 'Split the file into smaller parts or adjust the maxFileSize configuration.',
                    confidence: 1.0,
                    tags: ['size-limit', 'configuration'],
                },
            ],
            summary: `${filePath}: File too large for analysis (${fileSize} bytes)`,
            metrics: {
                fileSize,
                maxFileSize: this.config.maxFileSize,
                exceededBy: fileSize - this.config.maxFileSize,
            },
            insights: ['Consider splitting the file or increasing maxFileSize in settings'],
            timeSpent: 0,
        };
        return { 'agent-manager': errorResult };
    }
    createAgentErrorResult(agentKey, error) {
        return {
            agent: agentKey,
            issues: [
                {
                    id: `agent-error-${Date.now()}`,
                    type: 'error',
                    message: `Agent analysis failed: ${error.message}`,
                    suggestion: 'Check agent configuration and try again. If the problem persists, disable this agent.',
                    confidence: 1.0,
                    tags: ['agent-error', agentKey],
                },
            ],
            summary: `Analysis failed for ${agentKey} agent`,
            metrics: { error: error.message, timestamp: new Date().toISOString() },
            insights: ['Agent encountered an error. Check logs for details.'],
            timeSpent: 0,
            metadata: {
                agentVersion: '1.0.0',
                analyzedAt: new Date().toISOString(),
            },
        };
    }
    createFileErrorResult(filePath, error) {
        const errorResult = {
            agent: 'AgentManager',
            issues: [
                {
                    id: `file-error-${Date.now()}`,
                    type: 'error',
                    message: `Failed to analyze file: ${error.message}`,
                    line: 1,
                    suggestion: 'Check file permissions and ensure the file is valid source code.',
                    confidence: 1.0,
                    tags: ['file-error', 'analysis-failed'],
                },
            ],
            summary: `Failed to analyze ${filePath}`,
            metrics: { error: error.message, filePath },
            insights: ['File analysis failed. Check the file format and permissions.'],
            timeSpent: 0,
        };
        return { 'agent-manager': errorResult };
    }
}
exports.AgentManager = AgentManager;
//# sourceMappingURL=AgentManager.js.map