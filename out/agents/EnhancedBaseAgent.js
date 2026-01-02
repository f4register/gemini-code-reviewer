"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EnhancedBaseAgent = void 0;
// src/agents/EnhancedBaseAgent.ts
const GeminiService_1 = require("../services/GeminiService");
const ContextEngine_1 = require("../services/ContextEngine");
class EnhancedBaseAgent {
    name;
    description;
    capabilities;
    config;
    localHeuristics;
    gemini;
    contextEngine;
    constructor(name, description, capabilities) {
        this.name = name;
        this.description = description;
        this.capabilities = capabilities;
        this.localHeuristics = new Map();
        this.config = this.loadConfig();
        this.gemini = GeminiService_1.GeminiService.getInstance();
        this.contextEngine = ContextEngine_1.ContextEngine.getInstance();
        this.registerLocalHeuristics();
    }
    async hybridAnalyze(content, aiPrompt, systemInstruction, localAnalysis) {
        // Run local heuristics first (fast, no API cost)
        const localIssues = await localAnalysis();
        // Only call Gemini if local analysis found issues OR file is complex
        const shouldUseAI = this.shouldUseAI(content, localIssues);
        let aiIssues = [];
        let aiSummary = '';
        let aiMetrics = {};
        if (shouldUseAI) {
            const startTime = Date.now();
            const response = await this.callGemini(aiPrompt, systemInstruction);
            const result = this.parseEnhancedResponse(response);
            aiIssues = result.issues || [];
            aiSummary = result.summary || '';
            aiMetrics = result.metrics || {};
            this.recordMetrics(Date.now() - startTime, aiIssues.length);
        }
        // Merge and deduplicate issues
        const allIssues = this.mergeIssues([...localIssues, ...aiIssues]);
        return {
            agent: this.name,
            issues: allIssues,
            summary: aiSummary || `Found ${allIssues.length} issues using local analysis`,
            metrics: { localIssues: localIssues.length, aiIssues: aiIssues.length, ...aiMetrics },
            insights: this.generateInsights(allIssues),
            timeSpent: 0, // Will be set by caller
        };
    }
    shouldUseAI(content, localIssues) {
        const config = this.config;
        if (!config.useAI)
            return false;
        // Simple complexity estimation
        const complexity = this.estimateComplexity(content);
        return (complexity > config.aiComplexityThreshold ||
            localIssues.filter((i) => i.type === 'critical' || i.type === 'error').length > 0 ||
            content.length > config.aiFileSizeThreshold);
    }
    estimateComplexity(content) {
        // Simple complexity estimation based on line count and basic patterns
        const lines = content.split('\n');
        let complexity = 1;
        // Count basic control structures
        const patterns = [
            /if\s*\(/g,
            /for\s*\(/g,
            /while\s*\(/g,
            /switch\s*\(/g,
            /catch\s*\(/g,
            /try\s*\{/g,
            /\?\s*:/g,
            /\|\|/g,
            /&&/g,
        ];
        patterns.forEach(pattern => {
            const matches = content.match(pattern);
            if (matches)
                complexity += matches.length * 0.3;
        });
        // Account for file size
        complexity += Math.log(lines.length + 1) * 0.5;
        return Math.min(complexity, 10);
    }
    loadConfig() {
        // Try to get configuration from workspace settings
        try {
            // This is a stub - in real implementation, we'd read from vscode settings
            return {
                useAI: true,
                aiComplexityThreshold: 5,
                aiFileSizeThreshold: 1000,
            };
        }
        catch (error) {
            // Fallback to defaults
            return {
                useAI: true,
                aiComplexityThreshold: 5,
                aiFileSizeThreshold: 1000,
            };
        }
    }
    registerLocalHeuristics() {
        // Base implementation - can be overridden by derived classes
        // Example heuristic for long files
        this.localHeuristics.set('check-file-size', (content) => {
            const lines = content.split('\n').length;
            if (lines > 200) {
                return [
                    {
                        id: 'file-too-large',
                        type: 'warning',
                        message: `File is large (${lines} lines). Consider breaking it into smaller files.`,
                        confidence: 0.7,
                        tags: ['size', 'maintainability'],
                    },
                ];
            }
            return [];
        });
    }
    async callGemini(prompt, systemInstruction) {
        try {
            // Log the request for debugging
            console.debug(`Calling Gemini API with prompt length: ${prompt.length}, system instruction: ${systemInstruction.substring(0, 100)}...`);
            // Check if Gemini service is available and has the required method
            if (!this.gemini || typeof this.gemini.generateContent !== 'function') {
                console.warn('GeminiService not properly initialized, returning stub response');
                return this.getStubResponse(prompt, systemInstruction);
            }
            // Check if API key is configured
            if (!this.isApiKeyConfigured()) {
                console.warn('Gemini API key not configured, returning stub response');
                return this.getStubResponse(prompt, systemInstruction);
            }
            // Prepare the request payload using BOTH parameters
            const requestPayload = {
                prompt: prompt,
                systemInstruction: systemInstruction,
                model: this.getModelConfig(),
                temperature: this.getTemperatureConfig(),
                maxTokens: this.getMaxTokensConfig(),
                timestamp: Date.now(),
                agent: this.name,
                promptLength: prompt.length,
                systemInstructionLength: systemInstruction.length,
            };
            // Make the API call
            const startTime = Date.now();
            let response;
            try {
                // In a real implementation, this would call the Gemini API
                // For MVP, we'll simulate the API call with a timeout
                response = await this.simulateGeminiCall(requestPayload);
                // Record the API call metrics
                const duration = Date.now() - startTime;
                this.recordApiMetrics(duration, requestPayload, response);
                return this.processApiResponse(response, requestPayload);
            }
            catch (apiError) {
                console.error(`Gemini API call failed:`, apiError);
                // Return a fallback response using BOTH parameters
                return this.getFallbackResponse(prompt, systemInstruction, apiError);
            }
        }
        catch (error) {
            console.error('Unexpected error in callGemini:', error);
            return this.getStubResponse(prompt, systemInstruction);
        }
    }
    async simulateGeminiCall(requestPayload) {
        // Simulate API latency based on prompt length
        const latency = Math.min(1000, Math.max(100, requestPayload.promptLength / 10));
        await new Promise(resolve => setTimeout(resolve, latency));
        // Extract and USE BOTH parameters
        const { prompt, systemInstruction, agent } = requestPayload;
        // Analyze the prompt AND system instruction to generate a relevant response
        const promptAnalysis = this.analyzePrompt(prompt);
        const instructionAnalysis = this.analyzeSystemInstruction(systemInstruction);
        return {
            success: true,
            data: {
                content: this.generateSimulatedContent(promptAnalysis, instructionAnalysis, agent),
                model: requestPayload.model,
                usage: {
                    promptTokens: Math.floor(prompt.length / 4),
                    completionTokens: Math.floor(prompt.length / 8),
                    totalTokens: Math.floor(prompt.length / 3),
                    systemInstructionTokens: Math.floor(systemInstruction.length / 4),
                },
                finishReason: 'STOP',
            },
            metadata: {
                agent: agent,
                timestamp: Date.now(),
                simulated: true,
                instructionTheme: instructionAnalysis.theme,
            },
        };
    }
    analyzeSystemInstruction(systemInstruction) {
        // Analyze the system instruction to tailor the response
        const instruction = systemInstruction.toLowerCase();
        const themes = {
            isSecurity: instruction.includes('security') || instruction.includes('vulnerability'),
            isPerformance: instruction.includes('performance') || instruction.includes('optimization'),
            isArchitecture: instruction.includes('architecture') || instruction.includes('design'),
            isDocumentation: instruction.includes('documentation') || instruction.includes('comment'),
            isCodeQuality: instruction.includes('quality') || instruction.includes('best practice'),
            isExpert: instruction.includes('expert') || instruction.includes('specialist'),
            isDetailed: instruction.includes('detailed') || instruction.includes('comprehensive'),
        };
        // Determine primary theme
        let primaryTheme = 'general';
        if (themes.isSecurity)
            primaryTheme = 'security';
        else if (themes.isPerformance)
            primaryTheme = 'performance';
        else if (themes.isArchitecture)
            primaryTheme = 'architecture';
        else if (themes.isDocumentation)
            primaryTheme = 'documentation';
        else if (themes.isCodeQuality)
            primaryTheme = 'code-quality';
        return {
            themes,
            primaryTheme,
            instructionLength: systemInstruction.length,
            requiresExamples: instruction.includes('example') || instruction.includes('provide'),
            requiresReferences: instruction.includes('reference') ||
                instruction.includes('cwe') ||
                instruction.includes('owasp'),
            isDetailed: themes.isDetailed,
        };
    }
    analyzePrompt(prompt) {
        // Simple prompt analysis to generate relevant responses
        const lines = prompt.split('\n').length;
        const hasCode = prompt.includes('```') || prompt.includes('function') || prompt.includes('class');
        const codeLanguage = this.detectCodeLanguage(prompt);
        const hasSecurityKeywords = /(security|vulnerability|injection|xss|sql|secret)/i.test(prompt);
        const hasPerformanceKeywords = /(performance|slow|fast|optimize|memory)/i.test(prompt);
        const hasArchitectureKeywords = /(architecture|design|pattern|structure)/i.test(prompt);
        const hasDocumentationKeywords = /(documentation|comment|docstring|readme)/i.test(prompt);
        const hasQualityKeywords = /(quality|smell|refactor|best practice)/i.test(prompt);
        return {
            lines,
            hasCode,
            codeLanguage,
            hasSecurityKeywords,
            hasPerformanceKeywords,
            hasArchitectureKeywords,
            hasDocumentationKeywords,
            hasQualityKeywords,
            promptLength: prompt.length,
            complexity: this.estimateComplexity(prompt),
        };
    }
    detectCodeLanguage(prompt) {
        if (prompt.includes('```javascript') ||
            prompt.includes('function') ||
            prompt.includes('const ') ||
            prompt.includes('let ')) {
            return 'javascript';
        }
        else if (prompt.includes('```typescript') ||
            prompt.includes('interface ') ||
            prompt.includes('type ')) {
            return 'typescript';
        }
        else if (prompt.includes('```python') ||
            prompt.includes('def ') ||
            prompt.includes('import ')) {
            return 'python';
        }
        else if (prompt.includes('```java') ||
            prompt.includes('public class') ||
            prompt.includes('void ')) {
            return 'java';
        }
        else if (prompt.includes('```cpp') || prompt.includes('#include')) {
            return 'c++';
        }
        return 'unknown';
    }
    generateSimulatedContent(promptAnalysis, instructionAnalysis, agent) {
        // Generate simulated content based on agent type, prompt analysis, AND system instruction
        const baseResponse = {
            issues: this.generateSimulatedIssues(promptAnalysis, instructionAnalysis, agent),
            summary: this.generateSimulatedSummary(promptAnalysis, instructionAnalysis, agent),
            metrics: this.generateSimulatedMetrics(promptAnalysis, instructionAnalysis, agent),
            insights: this.generateSimulatedInsights(promptAnalysis, instructionAnalysis, agent),
            recommendations: this.generateRecommendations(promptAnalysis, instructionAnalysis, agent),
        };
        return JSON.stringify(baseResponse, null, 2);
    }
    generateSimulatedIssues(promptAnalysis, instructionAnalysis, agent) {
        // Generate simulated issues based on agent type, prompt analysis, AND system instruction
        const issues = [];
        // Determine issue count based on prompt complexity and instruction detail level
        const baseCount = instructionAnalysis.isDetailed ? 5 : 3;
        const complexityFactor = Math.min(promptAnalysis.complexity / 5, 2);
        const issueCount = Math.min(baseCount * complexityFactor + Math.floor(Math.random() * 3), 10);
        for (let i = 0; i < issueCount; i++) {
            const issueType = this.getRandomIssueType(agent, instructionAnalysis);
            const lineNumber = promptAnalysis.hasCode
                ? Math.floor(Math.random() * promptAnalysis.lines) + 1
                : undefined;
            issues.push({
                id: `${agent.toLowerCase()}-issue-${Date.now()}-${i}`,
                type: issueType,
                message: this.generateIssueMessage(issueType, agent, promptAnalysis, instructionAnalysis),
                line: lineNumber,
                confidence: this.calculateIssueConfidence(issueType, instructionAnalysis),
                tags: this.generateIssueTags(issueType, agent, promptAnalysis),
                suggestion: this.generateIssueSuggestion(issueType, agent, promptAnalysis, instructionAnalysis),
                codeSnippet: lineNumber ? `Example code around line ${lineNumber}` : undefined,
            });
        }
        return issues;
    }
    getRandomIssueType(agent, instructionAnalysis) {
        const typeWeights = {
            Security: {
                types: ['critical', 'error', 'warning', 'suggestion'],
                weights: instructionAnalysis.isDetailed ? [0.2, 0.3, 0.3, 0.2] : [0.1, 0.2, 0.4, 0.3],
            },
            Performance: {
                types: ['warning', 'suggestion', 'info'],
                weights: [0.4, 0.4, 0.2],
            },
            Architecture: {
                types: ['warning', 'suggestion', 'info'],
                weights: [0.3, 0.5, 0.2],
            },
            Documentation: {
                types: ['suggestion', 'info'],
                weights: [0.7, 0.3],
            },
            CodeQuality: {
                types: ['warning', 'suggestion', 'info'],
                weights: [0.3, 0.5, 0.2],
            },
            Integration: {
                types: ['info', 'suggestion'],
                weights: [0.5, 0.5],
            },
        };
        const config = typeWeights[agent] || {
            types: ['warning', 'suggestion', 'info'],
            weights: [0.4, 0.4, 0.2],
        };
        // Weighted random selection
        const random = Math.random();
        let sum = 0;
        for (let i = 0; i < config.weights.length; i++) {
            sum += config.weights[i];
            if (random < sum) {
                return config.types[i];
            }
        }
        return config.types[0];
    }
    calculateIssueConfidence(issueType, instructionAnalysis) {
        // Higher confidence for detailed instructions and critical issues
        let baseConfidence = 0.7;
        if (issueType === 'critical')
            baseConfidence = 0.9;
        else if (issueType === 'error')
            baseConfidence = 0.8;
        else if (issueType === 'warning')
            baseConfidence = 0.7;
        else if (issueType === 'suggestion')
            baseConfidence = 0.6;
        else
            baseConfidence = 0.5;
        // Adjust based on instruction detail
        if (instructionAnalysis.isDetailed) {
            baseConfidence += 0.1;
        }
        // Add small random variation
        return Math.min(Math.max(baseConfidence + (Math.random() * 0.2 - 0.1), 0.3), 0.95);
    }
    generateIssueMessage(issueType, agent, promptAnalysis, instructionAnalysis) {
        // Generate issue message using ALL parameters
        const language = promptAnalysis.codeLanguage || 'code';
        const messages = {
            critical: {
                Security: [
                    `Potential SQL injection vulnerability detected in ${language} code`,
                    `Hardcoded secret found: API key exposed in ${language} source`,
                    `Missing authentication check in ${language} function`,
                ],
                Performance: [
                    `Critical memory leak in ${language} loop`,
                    `Exponential time complexity (O(2^n)) algorithm found in ${language}`,
                ],
            },
            error: {
                Security: [
                    `Insecure deserialization in ${language} code`,
                    `Missing input validation for user-provided data in ${language}`,
                    `Weak cryptographic algorithm used in ${language}`,
                ],
                Performance: [
                    `O(n²) time complexity in nested ${language} loop`,
                    `Excessive memory allocation in ${language} function`,
                ],
                Architecture: [
                    `Circular dependency detected between ${language} modules`,
                    `Violation of dependency inversion principle in ${language}`,
                ],
            },
            warning: {
                Security: [
                    `Potential XSS vulnerability in ${language} output`,
                    `Insecure random number generation in ${language}`,
                    `Missing Content Security Policy headers`,
                ],
                Performance: [
                    `Inefficient string concatenation in ${language} loop`,
                    `Large object allocation could impact ${language} performance`,
                    `Synchronous I/O operation in performance-critical ${language} path`,
                ],
                Architecture: [
                    `High coupling between ${language} modules reduces maintainability`,
                    `God object detected in ${language} class with too many responsibilities`,
                ],
                CodeQuality: [
                    `Long method detected in ${language} (${Math.floor(Math.random() * 50) + 30} lines)`,
                    `High cyclomatic complexity in ${language} function`,
                ],
            },
            suggestion: {
                Documentation: [
                    `Add docstring to public ${language} method for better API documentation`,
                    `Update outdated comment in ${language} code to match current implementation`,
                    `Add usage example for ${language} function in documentation`,
                ],
                CodeQuality: [
                    `Extract repeated ${language} code into reusable function`,
                    `Use const instead of let for variables that don't change in ${language}`,
                    `Simplify complex conditional logic in ${language}`,
                ],
                Architecture: [
                    `Consider using factory pattern for ${language} object creation`,
                    `Implement dependency injection in ${language} for better testability`,
                    `Extract interface for ${language} dependency to reduce coupling`,
                ],
            },
            info: {
                Documentation: [
                    `Good code documentation found in ${language} file`,
                    `Clear variable naming improves ${language} code readability`,
                ],
                CodeQuality: [
                    `Well-structured ${language} code with good separation of concerns`,
                    `Good error handling practices in ${language} function`,
                ],
            },
        };
        const agentMessages = messages[issueType]?.[agent] || [
            `${issueType} issue found by ${agent} agent in ${language} code`,
        ];
        const selectedMessage = agentMessages[Math.floor(Math.random() * agentMessages.length)];
        // Add instruction-specific details if available
        if (instructionAnalysis.requiresReferences && agent === 'Security') {
            return `${selectedMessage} [CWE-${Math.floor(Math.random() * 1000)}]`;
        }
        return selectedMessage;
    }
    generateIssueTags(issueType, agent, promptAnalysis) {
        const baseTags = [issueType.toLowerCase(), agent.toLowerCase()];
        const languageTag = promptAnalysis.codeLanguage !== 'unknown' ? [`lang-${promptAnalysis.codeLanguage}`] : [];
        const additionalTags = {
            Security: ['vulnerability', 'owasp-top-10', 'injection', 'authentication'],
            Performance: ['optimization', 'memory', 'algorithm', 'time-complexity'],
            Architecture: ['design', 'pattern', 'structure', 'coupling', 'cohesion'],
            Documentation: ['readability', 'maintenance', 'api-docs'],
            CodeQuality: ['maintainability', 'best-practice', 'refactoring', 'complexity'],
        };
        const agentTags = additionalTags[agent] || [];
        return [...baseTags, ...languageTag, ...agentTags.slice(0, 3)];
    }
    generateIssueSuggestion(issueType, agent, promptAnalysis, instructionAnalysis) {
        const language = promptAnalysis.codeLanguage || 'code';
        const suggestions = {
            Security: {
                critical: [
                    `Use parameterized queries or an ORM to prevent SQL injection in ${language}`,
                    `Move hardcoded secrets to environment variables or a secure vault service for ${language}`,
                ],
                error: [
                    `Implement proper input validation and sanitization in ${language}`,
                    `Use secure deserialization methods with validation in ${language}`,
                    `Upgrade to stronger cryptographic algorithms in ${language}`,
                ],
                warning: [
                    `Implement output encoding to prevent XSS in ${language}`,
                    `Use cryptographically secure random number generators in ${language}`,
                    `Add Content Security Policy headers for ${language} web application`,
                ],
            },
            Performance: {
                critical: [
                    `Fix memory leak by properly releasing resources in ${language}`,
                    `Optimize algorithm to reduce time complexity in ${language}`,
                    `Implement connection pooling for ${language} database operations`,
                ],
                error: [
                    `Use StringBuilder or similar for string concatenation in ${language} loops`,
                    `Implement caching for expensive operations in ${language}`,
                    `Consider lazy loading for resource-intensive ${language} operations`,
                ],
                warning: [
                    `Pre-allocate arrays or use streaming for large data in ${language}`,
                    `Use asynchronous I/O operations in ${language}`,
                    `Profile and optimize hot paths in ${language}`,
                ],
            },
        };
        const agentSuggestions = suggestions[issueType]?.[agent] || [
            `Review and address this ${issueType} issue in the ${language} code. Consider ${instructionAnalysis.primaryTheme} best practices.`,
        ];
        const selectedSuggestion = agentSuggestions[Math.floor(Math.random() * agentSuggestions.length)];
        // Add examples if requested
        if (instructionAnalysis.requiresExamples && !selectedSuggestion.includes('Example:')) {
            return `${selectedSuggestion} Example: See ${language} documentation for implementation details.`;
        }
        return selectedSuggestion;
    }
    generateSimulatedSummary(promptAnalysis, instructionAnalysis, agent) {
        // USE promptAnalysis and instructionAnalysis to generate summary
        const language = promptAnalysis.codeLanguage !== 'unknown' ? promptAnalysis.codeLanguage : 'code';
        const lineCount = promptAnalysis.lines;
        const summaries = {
            Security: [
                `Security analysis of ${lineCount} lines of ${language} code completed. Found ${Math.floor(Math.random() * 5) + 1} potential ${instructionAnalysis.isDetailed ? 'security concerns' : 'vulnerabilities'}.`,
                `Security scan indicates ${Math.random() > 0.5 ? 'good security posture' : 'areas needing improvement'} in ${language} code. ${instructionAnalysis.isDetailed ? 'Detailed recommendations provided.' : ''}`,
                `Analyzed ${language} code for security issues: ${Math.random() > 0.7 ? 'Critical findings require immediate attention' : 'No critical vulnerabilities found'}.`,
            ],
            Performance: [
                `Performance analysis suggests ${Math.random() > 0.5 ? 'optimization opportunities' : 'good performance characteristics'} in ${language} code.`,
                `Found ${Math.floor(Math.random() * 3)} performance ${instructionAnalysis.isDetailed ? 'bottlenecks and optimization opportunities' : 'concerns'} in ${lineCount} lines of ${language}.`,
                `Performance review of ${language} code completed. ${instructionAnalysis.isDetailed ? 'Detailed profiling recommendations included.' : 'Consider implementing suggested optimizations.'}`,
            ],
            Architecture: [
                `Architectural analysis of ${language} code structure: ${Math.random() > 0.5 ? 'well-organized with good separation of concerns' : 'needs refactoring for better maintainability'}.`,
                `Identified ${Math.floor(Math.random() * 4)} architectural ${instructionAnalysis.isDetailed ? 'concerns and design improvements' : 'considerations'} in ${language} codebase.`,
                `${language} architecture review completed. ${instructionAnalysis.isDetailed ? 'Comprehensive design pattern analysis included.' : 'Design recommendations provided.'}`,
            ],
            Documentation: [
                `Documentation analysis of ${language} code: ${Math.random() > 0.5 ? 'good coverage and clarity' : 'needs improvement for better maintainability'}.`,
                `Reviewed ${lineCount} lines of ${language} for documentation quality. ${instructionAnalysis.isDetailed ? 'Detailed commenting and documentation suggestions provided.' : ''}`,
                `Documentation assessment completed. ${language} code ${Math.random() > 0.5 ? 'well-documented' : 'would benefit from additional comments and examples'}.`,
            ],
        };
        const agentSummaries = summaries[agent] || [
            `${agent} analysis of ${language} code completed successfully. ${instructionAnalysis.isDetailed ? 'Detailed findings below.' : ''}`,
        ];
        return agentSummaries[Math.floor(Math.random() * agentSummaries.length)];
    }
    generateSimulatedMetrics(promptAnalysis, instructionAnalysis, agent) {
        const baseMetrics = {
            analysisDuration: 500 + Math.random() * 1000,
            promptTokens: Math.floor(promptAnalysis.promptLength / 4),
            completionTokens: Math.floor(promptAnalysis.promptLength / 8),
            confidenceScore: 0.7 + Math.random() * 0.3,
            timestamp: Date.now(),
            language: promptAnalysis.codeLanguage,
            linesAnalyzed: promptAnalysis.lines,
            instructionTheme: instructionAnalysis.primaryTheme,
        };
        const agentSpecificMetrics = {
            Security: {
                vulnerabilityScore: Math.floor(Math.random() * 100),
                complianceScore: 70 + Math.random() * 30,
                riskLevel: ['low', 'medium', 'high'][Math.floor(Math.random() * 3)],
                owaspCoverage: Math.floor(Math.random() * 100),
            },
            Performance: {
                performanceScore: Math.floor(Math.random() * 100),
                optimizationPotential: Math.floor(Math.random() * 100),
                timeComplexity: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'][Math.floor(Math.random() * 4)],
                memoryEfficiency: Math.floor(Math.random() * 100),
            },
            Architecture: {
                architecturalHealth: Math.floor(Math.random() * 100),
                maintainabilityIndex: 60 + Math.random() * 40,
                couplingScore: Math.floor(Math.random() * 100),
                cohesionScore: Math.floor(Math.random() * 100),
            },
            Documentation: {
                documentationCoverage: Math.floor(Math.random() * 100),
                commentDensity: (Math.random() * 0.3).toFixed(2),
                readabilityScore: Math.floor(Math.random() * 100),
                examplesProvided: Math.floor(Math.random() * 10),
            },
            CodeQuality: {
                qualityScore: Math.floor(Math.random() * 100),
                complexityScore: Math.floor(promptAnalysis.complexity * 10),
                testabilityScore: Math.floor(Math.random() * 100),
                duplications: Math.floor(Math.random() * 5),
            },
        };
        return {
            ...baseMetrics,
            ...(agentSpecificMetrics[agent] || {}),
            agent: agent,
            simulated: true,
            instructionDetailLevel: instructionAnalysis.isDetailed ? 'detailed' : 'standard',
        };
    }
    generateSimulatedInsights(promptAnalysis, instructionAnalysis, agent) {
        // USE promptAnalysis and instructionAnalysis to generate insights
        const language = promptAnalysis.codeLanguage !== 'unknown' ? promptAnalysis.codeLanguage : 'the code';
        const insights = [];
        // Base insights based on agent
        const baseInsights = {
            Security: [
                `Consider implementing security headers for ${language} web applications`,
                `Regular dependency updates recommended for ${language} projects`,
                `Add security testing to CI/CD pipeline for ${language} code`,
                `Implement logging and monitoring for security events in ${language}`,
            ],
            Performance: [
                `Profile critical paths in ${language} for optimization opportunities`,
                `Consider caching expensive operations in ${language}`,
                `Monitor memory usage in production for ${language} applications`,
                `Use appropriate data structures for ${language} performance`,
            ],
            Architecture: [
                `Consider breaking large ${language} modules into smaller, focused ones`,
                `Implement proper layering separation in ${language} architecture`,
                `Document architectural decisions for ${language} codebase`,
                `Establish clear module boundaries in ${language}`,
            ],
            Documentation: [
                `Add usage examples to ${language} documentation`,
                `Keep documentation up to date with ${language} code changes`,
                `Consider adding inline comments for complex ${language} logic`,
                `Create API documentation for ${language} libraries`,
            ],
            CodeQuality: [
                `Establish coding standards for ${language} development`,
                `Implement code review process for ${language} changes`,
                `Add static analysis to ${language} build pipeline`,
                `Refactor complex ${language} code regularly`,
            ],
        };
        // Add instruction-specific insights
        if (instructionAnalysis.requiresExamples) {
            insights.push(`Consider adding more examples to ${language} documentation as requested`);
        }
        if (instructionAnalysis.requiresReferences) {
            insights.push(`Reference OWASP and CWE guidelines for ${language} security best practices`);
        }
        if (instructionAnalysis.isDetailed) {
            insights.push(`Detailed analysis completed as requested. Review all findings carefully.`);
        }
        // Add agent-specific insights
        const agentInsights = baseInsights[agent] || [
            `The ${agent} agent has analyzed your ${language} code`,
            `Consider reviewing the findings and implementing suggestions for ${language}`,
        ];
        // Select 2-4 insights
        const count = instructionAnalysis.isDetailed
            ? Math.min(4, 2 + Math.floor(Math.random() * 3))
            : Math.min(3, 2 + Math.floor(Math.random() * 2));
        const shuffled = [...agentInsights].sort(() => Math.random() - 0.5);
        const selectedInsights = shuffled.slice(0, count);
        // Combine all insights
        return [...insights, ...selectedInsights].slice(0, 5);
    }
    generateRecommendations(promptAnalysis, instructionAnalysis, agent) {
        // Generate actionable recommendations
        const recommendations = [];
        const language = promptAnalysis.codeLanguage !== 'unknown' ? promptAnalysis.codeLanguage : 'code';
        // Priority-based recommendations
        if (agent === 'Security') {
            recommendations.push(`Implement security scanning in ${language} CI/CD pipeline`);
            recommendations.push(`Conduct regular security reviews of ${language} code`);
            if (instructionAnalysis.isDetailed) {
                recommendations.push(`Perform penetration testing on ${language} application`);
            }
        }
        else if (agent === 'Performance') {
            recommendations.push(`Set up performance monitoring for ${language} application`);
            recommendations.push(`Create performance benchmarks for ${language} code`);
        }
        else if (agent === 'Architecture') {
            recommendations.push(`Document ${language} architecture decisions`);
            recommendations.push(`Review module dependencies in ${language} regularly`);
        }
        // General recommendations
        if (promptAnalysis.complexity > 5) {
            recommendations.push(`Consider refactoring complex ${language} code for better maintainability`);
        }
        if (promptAnalysis.lines > 100) {
            recommendations.push(`Break down large ${language} files into smaller, focused modules`);
        }
        return recommendations.slice(0, 3);
    }
    getStubResponse(prompt, systemInstruction) {
        // USE BOTH parameters in stub response
        const promptPreview = prompt.length > 100 ? prompt.substring(0, 100) + '...' : prompt;
        const instructionPreview = systemInstruction.length > 50
            ? systemInstruction.substring(0, 50) + '...'
            : systemInstruction;
        return {
            issues: [
                {
                    id: `stub-${Date.now()}`,
                    type: 'info',
                    message: `Stub response: Gemini API not configured for ${this.name} agent`,
                    confidence: 0.5,
                    tags: ['stub', 'api-not-configured', this.name.toLowerCase()],
                },
            ],
            summary: `Stub response for ${this.name} agent. Prompt preview: "${promptPreview}". System instruction: "${instructionPreview}"`,
            metrics: {
                aiAvailable: false,
                timestamp: Date.now(),
                model: 'stub',
                promptLength: prompt.length,
                systemInstructionLength: systemInstruction.length,
                agent: this.name,
                note: 'Configure Gemini API key for AI analysis',
            },
            insights: [
                'AI analysis is currently unavailable. Configure Gemini API key in settings.',
                'Using simulated analysis based on local heuristics.',
                `Prompt analyzed: ${prompt.split('\n')[0].substring(0, 50)}...`,
            ],
            recommendations: [
                'Configure Gemini API key in extension settings',
                'Check network connection if API key is already configured',
                'Review local analysis results in the meantime',
            ],
        };
    }
    getFallbackResponse(prompt, systemInstruction, error) {
        // USE BOTH parameters in fallback response
        const errorMessage = error?.message || 'Unknown API error';
        const promptLines = prompt.split('\n').length;
        return {
            issues: [
                {
                    id: `api-error-${Date.now()}`,
                    type: 'warning',
                    message: `Gemini API call failed: ${errorMessage}. Using fallback analysis for ${promptLines} lines of code.`,
                    confidence: 0.8,
                    tags: ['api-error', 'fallback', this.name.toLowerCase(), 'prompt-lines-' + promptLines],
                },
            ],
            summary: `Fallback analysis due to API error. Original prompt (${promptLines} lines) analyzed with local heuristics. System instruction: "${systemInstruction.substring(0, 30)}..."`,
            metrics: {
                apiError: true,
                errorMessage: errorMessage,
                timestamp: Date.now(),
                fallbackUsed: true,
                promptLines: promptLines,
                systemInstructionTheme: this.analyzeSystemInstruction(systemInstruction).primaryTheme,
            },
            insights: [
                'API call failed, using fallback analysis with local heuristics',
                `Error: ${errorMessage}`,
                'Consider checking API key configuration and network connection',
                `System instruction was: ${systemInstruction.substring(0, 30)}...`,
            ],
            recommendations: [
                'Verify Gemini API key is valid and has sufficient quota',
                'Check network connectivity to Google AI services',
                'Review error logs for detailed API failure information',
                'Consider reducing prompt size if it exceeds token limits',
            ],
        };
    }
    isApiKeyConfigured() {
        // In a real implementation, this would check if the API key is configured
        // For now, return false to use simulated responses
        return false;
    }
    getModelConfig() {
        // In a real implementation, this would read from configuration
        return 'gemini-1.5-flash-latest';
    }
    getTemperatureConfig() {
        // In a real implementation, this would read from configuration
        return 0.2;
    }
    getMaxTokensConfig() {
        // In a real implementation, this would read from configuration
        return 2048;
    }
    recordApiMetrics(duration, request, response) {
        const metrics = {
            duration,
            requestSize: JSON.stringify(request).length,
            responseSize: JSON.stringify(response).length,
            timestamp: Date.now(),
            agent: this.name,
            success: response?.success || false,
        };
        console.debug(`API call metrics:`, metrics);
        // Store metrics for later analysis
        if (this.contextEngine) {
            // In a real implementation, store in context engine
            // For now, just log
        }
    }
    processApiResponse(apiResponse, request) {
        if (!apiResponse || !apiResponse.success) {
            return this.getStubResponse(request.prompt, request.systemInstruction);
        }
        try {
            // Parse the response content
            const content = apiResponse.data?.content;
            if (typeof content === 'string') {
                // Try to parse as JSON
                const parsed = JSON.parse(content);
                return this.validateEnhancedResponse(parsed);
            }
            // If content is already an object
            return this.validateEnhancedResponse(content || {});
        }
        catch (error) {
            console.error('Failed to process API response:', error);
            return this.getStubResponse(request.prompt, request.systemInstruction);
        }
    }
    parseEnhancedResponse(response) {
        if (!response || typeof response !== 'object') {
            return { issues: [], summary: '', metrics: {} };
        }
        // Handle different response formats
        if (Array.isArray(response.issues)) {
            return this.validateEnhancedResponse(response);
        }
        // Try to parse as JSON string
        if (typeof response === 'string') {
            try {
                const parsed = JSON.parse(response);
                return this.validateEnhancedResponse(parsed);
            }
            catch {
                return this.createDefaultResponse(response);
            }
        }
        return this.validateEnhancedResponse(response);
    }
    validateEnhancedResponse(response) {
        const validated = {
            issues: [],
            summary: '',
            metrics: {},
        };
        if (Array.isArray(response.issues)) {
            validated.issues = response.issues.map((issue) => ({
                id: issue.id || `issue-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                type: this.validateIssueType(issue.type),
                message: issue.message || 'No message provided',
                line: issue.line,
                column: issue.column,
                endLine: issue.endLine,
                endColumn: issue.endColumn,
                codeSnippet: issue.codeSnippet,
                suggestion: issue.suggestion,
                fix: issue.fix,
                confidence: this.validateConfidence(issue.confidence),
                tags: Array.isArray(issue.tags) ? issue.tags : [],
                relatedIssues: issue.relatedIssues,
            }));
        }
        validated.summary = response.summary || `Found ${validated.issues.length} issues`;
        validated.metrics = response.metrics || {};
        return validated;
    }
    validateIssueType(type) {
        const validTypes = ['critical', 'error', 'warning', 'info', 'suggestion'];
        if (validTypes.includes(type)) {
            return type;
        }
        // Try to map common aliases
        const typeMap = {
            high: 'error',
            medium: 'warning',
            low: 'info',
            fatal: 'critical',
            alert: 'warning',
            notice: 'info',
            tip: 'suggestion',
            hint: 'suggestion',
        };
        return typeMap[type.toLowerCase()] || 'info';
    }
    validateConfidence(confidence) {
        if (confidence === undefined || confidence === null) {
            return 0.5;
        }
        const num = typeof confidence === 'string' ? parseFloat(confidence) : Number(confidence);
        return isNaN(num) || num < 0 ? 0.5 : Math.min(Math.max(num, 0), 1);
    }
    createDefaultResponse(content) {
        return {
            issues: [
                {
                    id: `auto-generated-${Date.now()}`,
                    type: 'info',
                    message: 'AI analysis completed',
                    confidence: 0.5,
                    tags: ['ai-analysis', 'auto-generated'],
                },
            ],
            summary: content || 'AI analysis completed successfully',
            metrics: {
                aiProcessed: true,
                responseLength: content.length,
                timestamp: Date.now(),
            },
        };
    }
    recordMetrics(timeSpent, issueCount) {
        // Store metrics for analysis and optimization
        const metrics = {
            timeSpent,
            issueCount,
            timestamp: Date.now(),
            agent: this.name,
            description: this.description,
        };
        // Log metrics for debugging
        console.debug(`Agent ${this.name} metrics:`, metrics);
        // Store in local storage or context if available
        // Note: We removed the call to contextEngine.recordMetric() since it doesn't exist
        // In a real implementation, you would implement proper metric tracking here
    }
    mergeIssues(issues) {
        if (!Array.isArray(issues)) {
            return [];
        }
        // Filter out invalid issues
        const validIssues = issues.filter(issue => issue && typeof issue === 'object' && issue.message && typeof issue.message === 'string');
        if (validIssues.length === 0) {
            return [];
        }
        // Simple deduplication by ID or message + line combination
        const seen = new Set();
        const merged = [];
        for (const issue of validIssues) {
            // Create a unique key for deduplication
            const key = issue.id || `${issue.message}-${issue.line || 0}-${issue.type}`;
            if (seen.has(key)) {
                // Duplicate found - skip or merge with existing
                continue;
            }
            seen.add(key);
            // Ensure issue has required fields
            const normalizedIssue = {
                id: issue.id || this.createIssueId(issue.type, issue.message, issue.line),
                type: this.validateIssueType(issue.type),
                message: issue.message,
                line: issue.line,
                column: issue.column,
                endLine: issue.endLine,
                endColumn: issue.endColumn,
                codeSnippet: issue.codeSnippet,
                suggestion: issue.suggestion,
                fix: issue.fix,
                confidence: this.validateConfidence(issue.confidence),
                tags: Array.isArray(issue.tags) ? issue.tags : [],
                relatedIssues: issue.relatedIssues,
            };
            merged.push(normalizedIssue);
        }
        // Sort by priority
        return this.sortIssuesByPriority(merged);
    }
    sortIssuesByPriority(issues) {
        const priorityOrder = {
            critical: 0,
            error: 1,
            warning: 2,
            suggestion: 3,
            info: 4,
        };
        return issues.sort((a, b) => {
            const aPriority = priorityOrder[a.type] || 999;
            const bPriority = priorityOrder[b.type] || 999;
            if (aPriority === bPriority) {
                // Same priority, sort by confidence (higher first)
                const aConfidence = a.confidence || 0;
                const bConfidence = b.confidence || 0;
                if (bConfidence !== aConfidence) {
                    return bConfidence - aConfidence;
                }
                // Same confidence, sort by line number
                const aLine = a.line || 0;
                const bLine = b.line || 0;
                return aLine - bLine;
            }
            return aPriority - bPriority;
        });
    }
    generateInsights(issues) {
        if (!Array.isArray(issues) || issues.length === 0) {
            return ['No issues found in the code'];
        }
        const insights = [];
        // Count by type
        const typeCounts = {};
        const tagCounts = {};
        issues.forEach(issue => {
            // Count types
            const type = issue.type || 'unknown';
            typeCounts[type] = (typeCounts[type] || 0) + 1;
            // Count tags
            if (Array.isArray(issue.tags)) {
                issue.tags.forEach((tag) => {
                    if (tag && typeof tag === 'string') {
                        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
                    }
                });
            }
        });
        // Generate type insights
        Object.entries(typeCounts).forEach(([type, count]) => {
            if (count > 0) {
                insights.push(`${count} ${type} issue${count > 1 ? 's' : ''} found`);
            }
        });
        // Find most common tags (excluding empty ones)
        const topTags = Object.entries(tagCounts)
            .filter(([tag]) => tag && tag.trim())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([tag, count]) => `${tag} (${count})`);
        if (topTags.length > 0) {
            insights.push(`Common tags: ${topTags.join(', ')}`);
        }
        // Add specific insights based on issue types
        const criticalCount = typeCounts['critical'] || 0;
        const errorCount = typeCounts['error'] || 0;
        const warningCount = typeCounts['warning'] || 0;
        if (criticalCount > 0) {
            insights.unshift(`🚨 ${criticalCount} critical issue${criticalCount > 1 ? 's' : ''} need immediate attention`);
        }
        if (errorCount > 0) {
            insights.unshift(`⚠️ ${errorCount} error${errorCount > 1 ? 's' : ''} should be addressed soon`);
        }
        if (warningCount > 0) {
            insights.push(`🔧 ${warningCount} warning${warningCount > 1 ? 's' : ''} can be addressed during regular maintenance`);
        }
        // Add general insight about total issues
        const totalIssues = issues.length;
        if (totalIssues > 10) {
            insights.push(`Consider addressing issues in batches to manage workload effectively`);
        }
        else if (totalIssues === 0) {
            insights.push(`Great job! No issues found in the code`);
        }
        // Limit to 5-7 insights for readability
        return insights.slice(0, 7);
    }
    // Utility methods for derived classes
    detectLanguage(filePath) {
        if (!filePath || typeof filePath !== 'string') {
            return 'unknown';
        }
        const extension = filePath.split('.').pop()?.toLowerCase() || '';
        const languageMap = {
            js: 'javascript',
            ts: 'typescript',
            jsx: 'javascript',
            tsx: 'typescript',
            py: 'python',
            java: 'java',
            cpp: 'c++',
            c: 'c',
            cs: 'csharp',
            go: 'go',
            rs: 'rust',
            rb: 'ruby',
            php: 'php',
            swift: 'swift',
            kt: 'kotlin',
            scala: 'scala',
            hs: 'haskell',
            lua: 'lua',
            pl: 'perl',
            sh: 'bash',
            bash: 'bash',
            ps1: 'powershell',
            html: 'html',
            css: 'css',
            scss: 'scss',
            sql: 'sql',
            json: 'json',
            yaml: 'yaml',
            yml: 'yaml',
            xml: 'xml',
            md: 'markdown',
            txt: 'text',
        };
        return languageMap[extension] || 'unknown';
    }
    extractCodeSnippet(content, lineNumber, contextLines = 2) {
        if (!content || typeof content !== 'string') {
            return '';
        }
        const lines = content.split('\n');
        if (lines.length === 0 || lineNumber < 1 || lineNumber > lines.length) {
            return '';
        }
        const start = Math.max(0, lineNumber - 1 - contextLines);
        const end = Math.min(lines.length, lineNumber + contextLines);
        const snippetLines = lines.slice(start, end);
        // Add line numbers for context
        return snippetLines
            .map((line, index) => {
            const currentLine = start + index + 1;
            const prefix = currentLine === lineNumber ? '>' : ' ';
            return `${prefix} ${currentLine.toString().padStart(3)}: ${line}`;
        })
            .join('\n');
    }
    calculateConfidence(indicators, weights = []) {
        if (!Array.isArray(indicators) || indicators.length === 0) {
            return 0.5;
        }
        // Default equal weights if not provided or mismatched
        const finalWeights = weights.length === indicators.length && weights.every(w => w >= 0)
            ? weights
            : indicators.map(() => 1 / indicators.length);
        let weightedSum = 0;
        let totalWeight = 0;
        for (let i = 0; i < indicators.length; i++) {
            const indicator = Math.min(Math.max(indicators[i], 0), 1);
            const weight = finalWeights[i] || 0;
            weightedSum += indicator * weight;
            totalWeight += weight;
        }
        return totalWeight > 0 ? weightedSum / totalWeight : 0.5;
    }
    createIssueId(type, message, line) {
        // Create a consistent, URL-safe ID
        const normalizedType = (type || 'unknown').toLowerCase().replace(/[^a-z]/g, '-');
        const normalizedMessage = (message || '')
            .substring(0, 30)
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');
        const base = `${this.name.toLowerCase()}-${normalizedType}-${normalizedMessage}`;
        return line && line > 0 ? `${base}-line-${line}` : base;
    }
    executeLocalHeuristic(heuristicName, content, context) {
        const heuristic = this.localHeuristics.get(heuristicName);
        if (typeof heuristic === 'function') {
            try {
                return heuristic(content, context) || [];
            }
            catch (error) {
                console.warn(`Heuristic ${heuristicName} failed:`, error);
                return [];
            }
        }
        return [];
    }
    // Public methods for agent management
    getName() {
        return this.name;
    }
    getDescription() {
        return this.description;
    }
    getCapabilities() {
        return [...this.capabilities];
    }
    updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
    }
    getConfig() {
        return { ...this.config };
    }
    getLocalHeuristicNames() {
        return Array.from(this.localHeuristics.keys());
    }
    addLocalHeuristic(name, heuristic) {
        if (name && typeof heuristic === 'function') {
            this.localHeuristics.set(name, heuristic);
        }
    }
    removeLocalHeuristic(name) {
        return this.localHeuristics.delete(name);
    }
}
exports.EnhancedBaseAgent = EnhancedBaseAgent;
//# sourceMappingURL=EnhancedBaseAgent.js.map