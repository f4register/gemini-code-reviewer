"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EnhancedPerformanceAgent = void 0;
// src/agents/EnhancedPerformanceAgent.ts
const EnhancedBaseAgent_1 = require("./EnhancedBaseAgent");
class ComplexityAnalyzer {
    analyze(content) {
        const lines = content.split('\n');
        let cyclomatic = 1; // Base complexity
        // Count control structures for cyclomatic complexity
        const controlPatterns = [
            /\bif\s*\(/g,
            /\bfor\s*\(/g,
            /\bwhile\s*\(/g,
            /\bswitch\s*\(/g,
            /\bcase\s+.*:/g,
            /\bcatch\s*\(/g,
            /\?\s*:/g,
            /&&/g,
            /\|\|/g,
        ];
        controlPatterns.forEach(pattern => {
            const matches = content.match(pattern);
            if (matches) {
                cyclomatic += matches.length;
            }
        });
        // Calculate cognitive complexity (simplified)
        let cognitive = 0;
        let nestingLevel = 0;
        lines.forEach(line => {
            // Increase for control structures
            if (line.match(/\bif\s*\(|\bfor\s*\(|\bwhile\s*\(|\bswitch\s*\(/)) {
                cognitive += 1 + nestingLevel;
                nestingLevel++;
            }
            // Decrease when leaving control structures
            if (line.match(/\}/)) {
                nestingLevel = Math.max(0, nestingLevel - 1);
            }
            // Increase for nested operations
            if (line.match(/&&|\|\|/)) {
                cognitive += 1;
            }
        });
        // Calculate Halstead metrics (simplified)
        const operators = ['+', '-', '*', '/', '=', '==', '!=', '<', '>', '<=', '>=', '&&', '||'];
        const operands = content.match(/\b[a-zA-Z_][a-zA-Z0-9_]*\b/g) || [];
        const uniqueOperators = new Set(operators.filter(op => {
            const escapedOp = op.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return new RegExp(`\\${escapedOp}`).test(content);
        })).size;
        const uniqueOperands = new Set(operands).size;
        const totalOperators = operators.reduce((sum, op) => {
            const escapedOp = op.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const matches = content.match(new RegExp(`\\${escapedOp}`, 'g'));
            return sum + (matches ? matches.length : 0);
        }, 0);
        const totalOperands = operands.length;
        const halsteadVolume = uniqueOperators > 0 && uniqueOperands > 0
            ? (totalOperators + totalOperands) * Math.log2(uniqueOperators + uniqueOperands)
            : 0;
        // Calculate maintainability index
        const loc = lines.length;
        const commentLines = lines.filter(l => l.trim().startsWith('//') || l.trim().startsWith('/*')).length;
        const commentRatio = loc > 0 ? commentLines / loc : 0;
        const maintainabilityIndex = Math.max(0, Math.min(100, 171 -
            5.2 * Math.log(halsteadVolume + 1) -
            0.23 * cyclomatic -
            16.2 * Math.log(loc + 1) +
            50 * Math.sin(Math.sqrt(2.4 * commentRatio))));
        return {
            cyclomaticComplexity: cyclomatic,
            cognitiveComplexity: cognitive,
            halsteadVolume: halsteadVolume,
            maintainabilityIndex: maintainabilityIndex,
        };
    }
}
class ResourceTracker {
    memoryUsage = new Map();
    cpuUsage = new Map();
    trackMemory(identifier, estimatedSize) {
        this.memoryUsage.set(identifier, estimatedSize);
    }
    trackCPU(identifier, estimatedCost) {
        this.cpuUsage.set(identifier, estimatedCost);
    }
    analyzeContent(content) {
        const lines = content.split('\n');
        let totalMemory = 0;
        let totalCPU = 0;
        // Analyze for memory-intensive patterns
        lines.forEach(line => {
            // Large data structures
            if (line.match(/new Array\((\d+)\)/)) {
                const match = line.match(/new Array\((\d+)\)/);
                if (match) {
                    const size = parseInt(match[1]);
                    totalMemory += size * 0.008; // Estimate 8 bytes per element
                }
            }
            if (line.match(/\[\s*\]/)) {
                // Array literal - conservative estimate
                totalMemory += 10 * 0.008; // Estimate 10 elements
            }
            // Nested loops
            if (line.match(/for\s*\(.*\)\s*\{/)) {
                totalCPU += 10; // Higher CPU cost for loops
            }
            // String concatenation in loops
            if (line.includes('+') && line.includes('for')) {
                totalCPU += 5; // String concatenation in loops is expensive
            }
            // Regex operations
            if (line.match(/\.match\(|\.replace\(|\.search\(|RegExp/)) {
                totalCPU += 3;
            }
            // File I/O operations
            if (line.match(/\.readFile|\.writeFile|fs\./)) {
                totalCPU += 8; // I/O is expensive
            }
        });
        // Determine time and space complexity
        const hasNestedLoops = content.match(/for.*\{[^}]*for/);
        let timeComplexity = 'O(1)';
        let spaceComplexity = 'O(1)';
        if (hasNestedLoops) {
            timeComplexity = 'O(n²)';
        }
        else if (content.match(/for\s*\(|while\s*\(/)) {
            timeComplexity = 'O(n)';
        }
        if (totalMemory > 100) {
            // More than 100MB estimated
            spaceComplexity = 'O(n)';
        }
        return {
            memory: Math.round(totalMemory * 100) / 100, // MB
            cpu: Math.min(100, totalCPU), // Percentage
            timeComplexity,
            spaceComplexity,
        };
    }
    getTotalMemory() {
        return Array.from(this.memoryUsage.values()).reduce((sum, size) => sum + size, 0);
    }
    getTotalCPU() {
        return Math.min(100, Array.from(this.cpuUsage.values()).reduce((sum, cost) => sum + cost, 0));
    }
}
class EnhancedPerformanceAgent extends EnhancedBaseAgent_1.EnhancedBaseAgent {
    performancePatterns = [];
    complexityAnalyzer;
    resourceTracker;
    constructor() {
        // Remove unused context parameter
        super('Performance', 'Advanced performance analysis with complexity metrics and resource tracking', [
            'complexity-analysis',
            'resource-tracking',
            'algorithm-optimization',
            'memory-management',
            'bottleneck-detection',
        ]);
        this.complexityAnalyzer = new ComplexityAnalyzer();
        this.resourceTracker = new ResourceTracker();
        this.initializePerformancePatterns();
    }
    initializePerformancePatterns() {
        this.performancePatterns = [
            {
                name: 'Nested Loops',
                description: 'Nested loops can lead to O(n²) or worse time complexity',
                pattern: /for.*\{[^}]*for/,
                severity: 'warning',
                suggestion: 'Consider optimizing nested loops or using more efficient algorithms.',
            },
            {
                name: 'String Concatenation in Loop',
                description: 'String concatenation in loops creates many intermediate strings',
                pattern: /for.*\{.*\+=.*\}/,
                severity: 'warning',
                suggestion: 'Use StringBuilder, join(), or template literals for better performance.',
            },
            {
                name: 'Exponential Recursion',
                description: 'Recursive functions without memoization can be exponential',
                // FIXED: Removed invalid backreference or added capturing group
                // Option 1: Remove backreference and simplify
                // pattern: /function\s+\w+\s*\(.*\)\s*\{[^}]*\b\w+\s*\(/,
                // Option 2: Add capturing group for function name
                pattern: /function\s+(\w+)\s*\([^)]*\)\s*\{[^}]*\1\s*\(/,
                severity: 'error',
                suggestion: 'Consider memoization or converting to iterative solution.',
            },
            {
                name: 'Large Object Allocation',
                description: 'Large objects allocated in performance-critical paths',
                pattern: /new\s+\w+\([^)]*\)/,
                severity: 'warning',
                suggestion: 'Consider object pooling or reusing objects when possible.',
            },
            {
                name: 'Synchronous I/O',
                description: 'Synchronous I/O operations block the event loop',
                // FIXED: Use word boundaries and proper escaping
                pattern: /\bSync\(|\breadFileSync|\bwriteFileSync/,
                severity: 'error',
                suggestion: 'Use asynchronous I/O operations to avoid blocking.',
            },
            {
                name: 'Memory Leak Pattern',
                description: 'Potential memory leak due to unclosed resources',
                // FIXED: Use word boundaries and proper escaping
                pattern: /\bcreate\(|\bopen\(/,
                severity: 'critical',
                suggestion: 'Ensure resources are properly closed in finally blocks or using try-with-resources.',
            },
        ];
    }
    async analyze(filePath, content, context) {
        const startTime = Date.now();
        // Run comprehensive performance analysis
        const analyses = [
            () => this.analyzeComplexity(content),
            () => this.analyzeResourceUsage(filePath, content),
            () => this.detectPerformancePatterns(content),
            () => this.analyzeAlgorithmEfficiency(filePath, content),
            () => this.identifyBottlenecks(content),
        ];
        const allIssues = [];
        for (const analysis of analyses) {
            try {
                const issues = await analysis();
                allIssues.push(...issues);
            }
            catch (error) {
                console.warn(`Performance analysis stage failed:`, error);
            }
        }
        // Run AI analysis for complex scenarios
        let aiResult = { issues: [], summary: '', metrics: {} };
        if (this.needsAIPerformanceAnalysis(content, allIssues)) {
            aiResult = await this.aiPerformanceAnalysis(filePath, content, context);
        }
        const mergedIssues = this.mergeIssues([...allIssues, ...aiResult.issues]);
        const prioritizedIssues = this.prioritizePerformanceIssues(mergedIssues);
        // Calculate comprehensive performance metrics
        const metrics = this.calculatePerformanceMetrics(content, prioritizedIssues);
        return {
            agent: this.name,
            issues: prioritizedIssues,
            summary: aiResult.summary || this.generatePerformanceSummary(metrics),
            metrics: {
                ...metrics,
                ...aiResult.metrics,
            },
            insights: this.generatePerformanceInsights(prioritizedIssues, metrics),
            timeSpent: Date.now() - startTime,
        };
    }
    async analyzeComplexity(content) {
        const issues = [];
        try {
            const complexityMetrics = this.complexityAnalyzer.analyze(content);
            // Check cyclomatic complexity
            if (complexityMetrics.cyclomaticComplexity > 15) {
                issues.push({
                    id: 'high-cyclomatic-complexity',
                    type: 'warning',
                    message: `High cyclomatic complexity (${complexityMetrics.cyclomaticComplexity})`,
                    suggestion: 'Consider refactoring into smaller, more focused functions.',
                    confidence: 0.8,
                    tags: ['complexity', 'maintainability', 'refactoring'],
                });
            }
            // Check cognitive complexity
            if (complexityMetrics.cognitiveComplexity > 25) {
                issues.push({
                    id: 'high-cognitive-complexity',
                    type: 'warning',
                    message: `High cognitive complexity (${complexityMetrics.cognitiveComplexity})`,
                    suggestion: 'Simplify logic and reduce nesting for better readability.',
                    confidence: 0.75,
                    tags: ['complexity', 'readability', 'cognitive'],
                });
            }
            // Check maintainability index
            if (complexityMetrics.maintainabilityIndex < 65) {
                issues.push({
                    id: 'low-maintainability',
                    type: 'warning',
                    message: `Low maintainability index (${Math.round(complexityMetrics.maintainabilityIndex)})`,
                    suggestion: 'Improve code structure, add comments, and reduce complexity.',
                    confidence: 0.7,
                    tags: ['maintainability', 'quality', 'complexity'],
                });
            }
        }
        catch (error) {
            console.warn(`Complexity analysis failed:`, error);
        }
        return issues;
    }
    async analyzeResourceUsage(filePath, content) {
        const issues = [];
        try {
            const resourceUsage = this.resourceTracker.analyzeContent(content);
            // Track resources for later analysis
            this.resourceTracker.trackMemory(filePath, resourceUsage.memory);
            this.resourceTracker.trackCPU(filePath, resourceUsage.cpu);
            // Check memory usage
            if (resourceUsage.memory > 50) {
                // More than 50MB
                issues.push({
                    id: 'high-memory-usage',
                    type: 'warning',
                    message: `High estimated memory usage (${resourceUsage.memory} MB)`,
                    suggestion: 'Consider optimizing data structures and memory allocation.',
                    confidence: 0.6,
                    tags: ['memory', 'performance', 'optimization'],
                });
            }
            // Check CPU usage
            if (resourceUsage.cpu > 50) {
                // More than 50% CPU
                issues.push({
                    id: 'high-cpu-usage',
                    type: 'warning',
                    message: `High estimated CPU usage (${resourceUsage.cpu}%)`,
                    suggestion: 'Optimize algorithms and reduce computational complexity.',
                    confidence: 0.6,
                    tags: ['cpu', 'performance', 'optimization'],
                });
            }
            // Check time complexity
            if (resourceUsage.timeComplexity === 'O(n²)' || resourceUsage.timeComplexity.includes('²')) {
                issues.push({
                    id: 'quadratic-time-complexity',
                    type: 'error',
                    message: `Quadratic time complexity detected (${resourceUsage.timeComplexity})`,
                    suggestion: 'Optimize algorithm to reduce time complexity (aim for O(n log n) or better).',
                    confidence: 0.7,
                    tags: ['algorithm', 'complexity', 'performance'],
                });
            }
            // Check space complexity
            if (resourceUsage.spaceComplexity === 'O(n)' && resourceUsage.memory > 10) {
                issues.push({
                    id: 'high-space-complexity',
                    type: 'warning',
                    message: `High space complexity with significant memory usage`,
                    suggestion: 'Consider streaming or chunking data to reduce memory footprint.',
                    confidence: 0.65,
                    tags: ['memory', 'space-complexity', 'optimization'],
                });
            }
        }
        catch (error) {
            console.warn(`Resource usage analysis failed:`, error);
        }
        return issues;
    }
    async detectPerformancePatterns(content) {
        const issues = [];
        const lines = content.split('\n');
        this.performancePatterns.forEach(pattern => {
            let match;
            pattern.pattern.lastIndex = 0; // Reset regex
            while ((match = pattern.pattern.exec(content)) !== null) {
                const lineNumber = this.getLineNumber(content, match.index);
                issues.push({
                    id: `performance-pattern-${pattern.name.toLowerCase().replace(/\s+/g, '-')}-${match.index}`,
                    type: pattern.severity,
                    message: `Performance pattern detected: ${pattern.name}`,
                    description: pattern.description,
                    line: lineNumber,
                    codeSnippet: lines[lineNumber - 1]?.trim() || match[0],
                    suggestion: pattern.suggestion,
                    confidence: 0.8,
                    tags: ['performance', 'pattern', pattern.name.toLowerCase().replace(/\s+/g, '-')],
                });
            }
        });
        return issues;
    }
    async analyzeAlgorithmEfficiency(filePath, content) {
        const issues = [];
        const language = this.detectLanguage(filePath);
        // Check for inefficient algorithms based on language
        if (language === 'javascript' || language === 'typescript') {
            // Check for inefficient array operations
            const inefficientArrayOps = [
                {
                    pattern: /\.indexOf\([^)]*\)\s*!=\s*-1/,
                    suggestion: 'Consider using .includes() for better readability and performance',
                },
                {
                    pattern: /\.filter\([^)]*\)\.length/,
                    suggestion: 'Use .reduce() or manual counting for better performance',
                },
                {
                    pattern: /\.concat\([^)]*\)/,
                    suggestion: 'Consider using spread operator [...] for better performance with large arrays',
                },
            ];
            inefficientArrayOps.forEach(({ pattern, suggestion }) => {
                let match;
                pattern.lastIndex = 0;
                while ((match = pattern.exec(content)) !== null) {
                    const lineNumber = this.getLineNumber(content, match.index);
                    issues.push({
                        id: `inefficient-array-op-${lineNumber}`,
                        type: 'suggestion',
                        message: 'Potentially inefficient array operation',
                        line: lineNumber,
                        codeSnippet: content.split('\n')[lineNumber - 1]?.trim() || match[0],
                        suggestion: suggestion,
                        confidence: 0.6,
                        tags: ['algorithm', 'performance', 'optimization', 'array'],
                    });
                }
            });
        }
        return issues;
    }
    // Fix the pattern in the identifyBottlenecks method
    async identifyBottlenecks(content) {
        const issues = [];
        const lines = content.split('\n');
        // Identify potential bottlenecks
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            // Database queries in loops - FIXED: Use word boundaries
            if ((line.includes('SELECT') || line.includes('INSERT') || line.includes('UPDATE')) &&
                lines.slice(Math.max(0, i - 5), i).some(l => l.includes('for') || l.includes('while'))) {
                issues.push({
                    id: `database-query-in-loop-${i}`,
                    type: 'error',
                    message: 'Database query inside loop - N+1 query problem',
                    line: i + 1,
                    codeSnippet: line.trim(),
                    suggestion: 'Use batch operations or join queries to reduce database calls.',
                    confidence: 0.85,
                    tags: ['database', 'performance', 'bottleneck', 'n+1'],
                });
            }
            // Network calls in loops - FIXED: Use word boundaries
            if ((/\bfetch\(/.test(line) || /\baxios\(/.test(line) || /\bhttp\./.test(line)) &&
                lines.slice(Math.max(0, i - 5), i).some(l => l.includes('for') || l.includes('while'))) {
                issues.push({
                    id: `network-call-in-loop-${i}`,
                    type: 'error',
                    message: 'Network call inside loop',
                    line: i + 1,
                    codeSnippet: line.trim(),
                    suggestion: 'Batch network requests or use parallel processing.',
                    confidence: 0.8,
                    tags: ['network', 'performance', 'bottleneck', 'io'],
                });
            }
            // Synchronous operations - FIXED: Use word boundaries
            if (/\breadFileSync\(/.test(line) || /\bwriteFileSync\(/.test(line)) {
                issues.push({
                    id: `sync-io-${i}`,
                    type: 'warning',
                    message: 'Synchronous I/O operation',
                    line: i + 1,
                    codeSnippet: line.trim(),
                    suggestion: 'Use asynchronous I/O to avoid blocking the event loop.',
                    confidence: 0.9,
                    tags: ['io', 'performance', 'blocking', 'synchronous'],
                });
            }
        }
        return issues;
    }
    async aiPerformanceAnalysis(filePath, content, context) {
        const language = this.detectLanguage(filePath);
        const prompt = this.buildPerformanceAIPrompt(filePath, content, context);
        const systemInstruction = `You are a performance optimization expert specializing in ${language} code.
Your task is to identify performance bottlenecks, suggest optimizations, and provide performance best practices.

ANALYSIS GUIDELINES:
1. Focus on time and space complexity analysis
2. Identify memory leaks and resource management issues
3. Suggest algorithm optimizations
4. Consider concurrency and parallelization opportunities
5. Evaluate I/O performance and caching strategies

RESPONSE FORMAT: JSON with:
- issues: Array of performance issues with type, message, line, suggestion, confidence, tags
- summary: Overall performance assessment
- metrics: Performance scores, complexity metrics, optimization potential
- insights: Key performance recommendations

CRITICAL ISSUES: Memory leaks, O(n²+) algorithms, blocking I/O, race conditions
HIGH ISSUES: Inefficient algorithms, unnecessary computations, large object allocations
MEDIUM ISSUES: Suboptimal data structures, missing caching, poor concurrency
LOW ISSUES: Micro-optimizations, code style issues with minor performance impact`;
        const response = await this.callGemini(prompt, systemInstruction);
        return this.parseEnhancedResponse(response);
    }
    needsAIPerformanceAnalysis(content, localIssues) {
        const isComplexFile = content.length > 2000;
        const hasComplexityIssues = localIssues.some(issue => issue.tags?.includes('complexity') || issue.type === 'error' || issue.type === 'critical');
        const hasMultiplePatterns = localIssues.filter(issue => issue.tags?.includes('pattern')).length > 3;
        return isComplexFile || hasComplexityIssues || hasMultiplePatterns;
    }
    buildPerformanceAIPrompt(filePath, content, context) {
        const language = this.detectLanguage(filePath);
        const fileType = this.getFileType(filePath);
        const complexityMetrics = this.complexityAnalyzer.analyze(content);
        const resourceUsage = this.resourceTracker.analyzeContent(content);
        let prompt = `PERFORMANCE ANALYSIS REQUEST

FILE INFORMATION:
- Path: ${filePath}
- Language: ${language}
- Type: ${fileType}
- Size: ${content.length} characters, ${content.split('\n').length} lines

COMPLEXITY METRICS:
- Cyclomatic Complexity: ${complexityMetrics.cyclomaticComplexity}
- Cognitive Complexity: ${complexityMetrics.cognitiveComplexity}
- Halstead Volume: ${complexityMetrics.halsteadVolume.toFixed(2)}
- Maintainability Index: ${complexityMetrics.maintainabilityIndex.toFixed(2)}

RESOURCE USAGE ESTIMATES:
- Memory: ${resourceUsage.memory} MB
- CPU: ${resourceUsage.cpu}%
- Time Complexity: ${resourceUsage.timeComplexity}
- Space Complexity: ${resourceUsage.spaceComplexity}

CONTEXT:
${JSON.stringify(context || {}, null, 2)}

CODE TO ANALYZE:
\`\`\`${language}
${content}
\`\`\`

PERFORMANCE ANALYSIS TASKS:

1. ALGORITHM ANALYSIS:
   - Identify time and space complexity issues
   - Suggest more efficient algorithms or data structures
   - Evaluate recursion vs iteration trade-offs
   - Check for unnecessary computations

2. MEMORY MANAGEMENT:
   - Identify potential memory leaks
   - Suggest memory optimization techniques
   - Evaluate object lifecycle and garbage collection
   - Check for large object allocations

3. I/O PERFORMANCE:
   - Analyze file/network operations
   - Suggest buffering and streaming strategies
   - Evaluate synchronous vs asynchronous operations
   - Check for blocking operations

4. CONCURRENCY AND PARALLELISM:
   - Identify opportunities for parallel processing
   - Suggest async/await patterns
   - Evaluate thread safety and race conditions
   - Check for deadlocks and livelocks

5. CACHING STRATEGIES:
   - Identify cacheable computations
   - Suggest caching strategies (LRU, TTL, etc.)
   - Evaluate cache invalidation patterns
   - Check for stale data issues

6. MICRO-OPTIMIZATIONS:
   - Suggest language-specific performance tips
   - Identify hot paths and bottlenecks
   - Suggest profiling and measurement approaches
   - Provide benchmark recommendations

7. SCALABILITY CONSIDERATIONS:
   - Evaluate horizontal vs vertical scaling
   - Suggest distributed computing patterns
   - Identify single points of failure
   - Check for state management issues

Please provide specific, actionable recommendations with code examples where appropriate.`;
        return prompt;
    }
    getLineNumber(content, index) {
        const lines = content.substring(0, index).split('\n');
        return lines.length;
    }
    prioritizePerformanceIssues(issues) {
        const priorityMap = {
            critical: 0,
            error: 1,
            warning: 2,
            suggestion: 3,
            info: 4,
        };
        return issues.sort((a, b) => {
            const aPriority = priorityMap[a.type] || 5;
            const bPriority = priorityMap[b.type] || 5;
            if (aPriority === bPriority) {
                // Same type, sort by confidence
                if (b.confidence !== a.confidence) {
                    return b.confidence - a.confidence;
                }
                // Same confidence, prefer issues with specific line numbers
                const aHasLine = a.line !== undefined;
                const bHasLine = b.line !== undefined;
                if (aHasLine !== bHasLine) {
                    return aHasLine ? -1 : 1;
                }
                // Both have line numbers, sort by line
                if (aHasLine && bHasLine) {
                    return a.line - b.line;
                }
            }
            return aPriority - bPriority;
        });
    }
    calculatePerformanceMetrics(content, issues) {
        const lines = content.split('\n').length;
        const complexityMetrics = this.complexityAnalyzer.analyze(content);
        const resourceUsage = this.resourceTracker.analyzeContent(content);
        const criticalCount = issues.filter(i => i.type === 'critical').length;
        const errorCount = issues.filter(i => i.type === 'error').length;
        const warningCount = issues.filter(i => i.type === 'warning').length;
        const totalIssues = issues.length;
        // Calculate performance score (0-100, higher is better)
        let performanceScore = 100;
        // Deduct for critical issues
        performanceScore -= criticalCount * 10;
        // Deduct for error issues
        performanceScore -= errorCount * 5;
        // Deduct for warning issues
        performanceScore -= warningCount * 2;
        // Adjust for complexity
        if (complexityMetrics.cyclomaticComplexity > 20) {
            performanceScore -= 10;
        }
        else if (complexityMetrics.cyclomaticComplexity > 10) {
            performanceScore -= 5;
        }
        // Adjust for maintainability
        if (complexityMetrics.maintainabilityIndex < 65) {
            performanceScore -= 15;
        }
        else if (complexityMetrics.maintainabilityIndex < 85) {
            performanceScore -= 5;
        }
        // Adjust for resource usage
        if (resourceUsage.memory > 100) {
            performanceScore -= 10;
        }
        else if (resourceUsage.memory > 50) {
            performanceScore -= 5;
        }
        if (resourceUsage.cpu > 80) {
            performanceScore -= 10;
        }
        else if (resourceUsage.cpu > 50) {
            performanceScore -= 5;
        }
        // Ensure score stays in range
        performanceScore = Math.max(0, Math.min(100, performanceScore));
        // Calculate optimization potential
        const optimizationPotential = Math.max(0, 100 - performanceScore);
        return {
            linesOfCode: lines,
            ...complexityMetrics,
            ...resourceUsage,
            criticalIssues: criticalCount,
            errorIssues: errorCount,
            warningIssues: warningCount,
            totalIssues: totalIssues,
            performanceScore: Math.round(performanceScore),
            optimizationPotential: Math.round(optimizationPotential),
            riskLevel: performanceScore < 50 ? 'HIGH' : performanceScore < 70 ? 'MEDIUM' : 'LOW',
        };
    }
    generatePerformanceSummary(metrics) {
        const performanceScore = metrics.performanceScore || 0;
        const optimizationPotential = metrics.optimizationPotential || 0;
        const criticalIssues = metrics.criticalIssues || 0;
        const errorIssues = metrics.errorIssues || 0;
        let summary = `Performance Score: ${performanceScore}/100`;
        if (performanceScore >= 80) {
            summary += ' - Excellent performance characteristics';
        }
        else if (performanceScore >= 60) {
            summary += ' - Good performance with some optimization opportunities';
        }
        else if (performanceScore >= 40) {
            summary += ' - Moderate performance, significant improvements needed';
        }
        else {
            summary += ' - Poor performance, major refactoring recommended';
        }
        if (criticalIssues > 0) {
            summary += `\n🚨 ${criticalIssues} critical performance issue${criticalIssues > 1 ? 's' : ''} found`;
        }
        if (errorIssues > 0) {
            summary += `\n⚠️ ${errorIssues} performance error${errorIssues > 1 ? 's' : ''} identified`;
        }
        if (optimizationPotential > 30) {
            summary += `\n🔧 High optimization potential (${optimizationPotential}%)`;
        }
        return summary;
    }
    generatePerformanceInsights(issues, metrics) {
        const insights = [];
        const criticalCount = issues.filter(i => i.type === 'critical').length;
        const errorCount = issues.filter(i => i.type === 'error').length;
        const complexityIssues = issues.filter(i => i.tags?.includes('complexity')).length;
        const memoryIssues = issues.filter(i => i.tags?.includes('memory')).length;
        const algorithmIssues = issues.filter(i => i.tags?.includes('algorithm')).length;
        const ioIssues = issues.filter(i => i.tags?.includes('io')).length;
        // Critical issues insight
        if (criticalCount > 0) {
            insights.push(`🚨 ${criticalCount} critical performance issue${criticalCount > 1 ? 's' : ''} - immediate attention required`);
        }
        // Error issues insight
        if (errorCount > 0) {
            insights.push(`⚠️ ${errorCount} performance error${errorCount > 1 ? 's' : ''} - address within 1-2 weeks`);
        }
        // Complexity insight
        if (complexityIssues > 0) {
            insights.push(`🧩 ${complexityIssues} complexity issue${complexityIssues > 1 ? 's' : ''} - consider refactoring for maintainability`);
        }
        // Memory insight
        if (memoryIssues > 0) {
            insights.push(`💾 ${memoryIssues} memory issue${memoryIssues > 1 ? 's' : ''} - optimize data structures and allocations`);
        }
        // Algorithm insight
        if (algorithmIssues > 0) {
            insights.push(`⚡ ${algorithmIssues} algorithm issue${algorithmIssues > 1 ? 's' : ''} - consider more efficient algorithms`);
        }
        // I/O insight
        if (ioIssues > 0) {
            insights.push(`📁 ${ioIssues} I/O performance issue${ioIssues > 1 ? 's' : ''} - optimize file/network operations`);
        }
        // Performance score insight
        const performanceScore = metrics.performanceScore || 0;
        if (performanceScore < 50) {
            insights.push(`📉 Low performance score (${performanceScore}/100) - significant improvements needed`);
        }
        else if (performanceScore > 85) {
            insights.push(`📈 High performance score (${performanceScore}/100) - excellent optimization`);
        }
        // Time complexity insight
        const timeComplexity = metrics.timeComplexity;
        if (timeComplexity && (timeComplexity.includes('²') || timeComplexity.includes('^2'))) {
            insights.push(`⏱️ Quadratic time complexity (${timeComplexity}) detected - consider optimizing`);
        }
        // Memory usage insight
        const memoryMB = metrics.memory || 0;
        if (memoryMB > 100) {
            insights.push(`🧠 High memory usage (${memoryMB} MB) - consider streaming or chunking`);
        }
        return insights.slice(0, 7); // Limit to 7 insights
    }
    getFileType(filePath) {
        if (filePath.includes('test') || filePath.includes('spec'))
            return 'Test';
        if (filePath.includes('config') || filePath.includes('setting'))
            return 'Configuration';
        if (filePath.includes('service') || filePath.includes('provider'))
            return 'Service';
        if (filePath.includes('controller') || filePath.includes('handler'))
            return 'Controller';
        if (filePath.includes('model') || filePath.includes('entity'))
            return 'Model';
        if (filePath.includes('util') || filePath.includes('helper'))
            return 'Utility';
        if (filePath.includes('middleware') || filePath.includes('interceptor'))
            return 'Middleware';
        return 'Source Code';
    }
}
exports.EnhancedPerformanceAgent = EnhancedPerformanceAgent;
//# sourceMappingURL=EnhancedPerformanceAgent.js.map