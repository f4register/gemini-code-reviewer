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
exports.EnhancedSecurityAgent = void 0;
// src/agents/EnhancedSecurityAgent.ts
const vscode = __importStar(require("vscode"));
const EnhancedBaseAgent_1 = require("./EnhancedBaseAgent");
const helperClasses_1 = require("./helperClasses");
class EnhancedSecurityAgent extends EnhancedBaseAgent_1.EnhancedBaseAgent {
    vulnerabilityDB;
    securityRules;
    dataFlowAnalyzer;
    constructor(_context) {
        super('Security', 'Comprehensive security analysis with vulnerability intelligence', [
            'vulnerability-scanning',
            'data-flow-analysis',
            'secrets-detection',
            'dependency-security',
            'compliance-checking',
        ]);
        this.vulnerabilityDB = new Map();
        this.securityRules = [];
        this.dataFlowAnalyzer = new helperClasses_1.DataFlowAnalyzer();
        this.initializeSecurityRules(_context);
        this.loadVulnerabilityDatabase(_context);
    }
    initializeSecurityRules(context) {
        if (context) {
            const config = vscode.workspace.getConfiguration('geminiReviewer');
            const customRules = config.get('securityRules') || [];
            customRules.forEach(rule => {
                this.securityRules.push({ name: rule, description: 'Custom security rule' });
            });
        }
        this.securityRules.push({ name: 'SQL Injection Detection' }, { name: 'XSS Prevention' }, { name: 'Command Injection' }, { name: 'Secure Deserialization' }, { name: 'Secret Management' });
    }
    loadVulnerabilityDatabase(context) {
        if (context) {
            const globalState = context.globalState;
            const cachedDB = globalState.get('vulnerabilityDB');
            if (cachedDB) {
                try {
                    const db = JSON.parse(cachedDB);
                    Object.entries(db).forEach(([id, vuln]) => {
                        this.vulnerabilityDB.set(id, vuln);
                    });
                    console.log('Loaded vulnerability database from cache');
                    return;
                }
                catch (error) {
                    console.warn('Failed to parse cached vulnerability DB:', error);
                }
            }
        }
        // Load default vulnerabilities
        this.loadDefaultVulnerabilities();
    }
    loadDefaultVulnerabilities() {
        const defaultVulnerabilities = [
            {
                id: 'CWE-89',
                title: 'SQL Injection',
                description: 'Improper neutralization of special elements used in an SQL command',
                severity: 'HIGH',
                category: 'injection',
                cweId: 'CWE-89',
                recommendation: 'Use parameterized queries or prepared statements',
            },
            {
                id: 'CWE-79',
                title: 'Cross-site Scripting (XSS)',
                description: 'Improper neutralization of input during web page generation',
                severity: 'MEDIUM',
                category: 'injection',
                cweId: 'CWE-79',
                recommendation: 'Implement proper output encoding and Content Security Policy',
            },
            {
                id: 'CWE-78',
                title: 'Command Injection',
                description: 'Improper neutralization of special elements used in an OS command',
                severity: 'HIGH',
                category: 'injection',
                cweId: 'CWE-78',
                recommendation: 'Use safe APIs or properly validate and sanitize input',
            },
            {
                id: 'CWE-22',
                title: 'Path Traversal',
                description: 'Improper limitation of a pathname to a restricted directory',
                severity: 'HIGH',
                category: 'file-system',
                cweId: 'CWE-22',
                recommendation: 'Validate and sanitize file paths, use path.join()',
            },
            {
                id: 'CWE-327',
                title: 'Use of a Broken or Risky Cryptographic Algorithm',
                description: 'Use of a broken or risky cryptographic algorithm',
                severity: 'MEDIUM',
                category: 'cryptography',
                cweId: 'CWE-327',
                recommendation: 'Use strong, up-to-date cryptographic algorithms',
            },
        ];
        defaultVulnerabilities.forEach(vuln => {
            this.vulnerabilityDB.set(vuln.id, vuln);
        });
    }
    async analyze(filePath, content, context) {
        const startTime = Date.now();
        // Run security scans
        const rapidIssues = await this.rapidSecurityScan(filePath, content);
        const allIssues = [...rapidIssues];
        // Add dependency analysis for package files
        if (this.isPackageFile(filePath)) {
            const dependencyIssues = await this.analyzeDependencies(content, filePath);
            allIssues.push(...dependencyIssues);
        }
        // Add data flow analysis for complex files
        if (content.length > 500) {
            const dataFlowIssues = await this.analyzeDataFlow(filePath, content);
            allIssues.push(...dataFlowIssues);
        }
        // AI analysis for complex scenarios
        let aiResult = { issues: [], summary: '', metrics: {} };
        if (this.needsAISecurityAnalysis(content, allIssues)) {
            aiResult = await this.aiSecurityAnalysis(filePath, content, context);
        }
        const mergedIssues = this.mergeIssues([...allIssues, ...aiResult.issues]);
        return {
            agent: this.name,
            issues: this.prioritizeIssues(mergedIssues),
            summary: aiResult.summary || this.generateSecuritySummary(mergedIssues),
            metrics: {
                ...this.calculateSecurityMetrics(mergedIssues),
                ...aiResult.metrics,
            },
            insights: this.generateSecurityInsights(mergedIssues),
            timeSpent: Date.now() - startTime,
        };
    }
    async rapidSecurityScan(filePath, content) {
        const issues = [];
        const language = this.detectLanguage(filePath);
        const lines = content.split('\n');
        // 1. Hardcoded secrets detection
        const secretPatterns = [
            /(api[_-]?key|apikey)\s*[:=]\s*["'][^"']{20,}["']/gi,
            /(secret|token|password)\s*[:=]\s*["'][^"']{8,}["']/gi,
            /(BEGIN\s+(RSA|DSA|EC|PGP|OPENSSH)\s+PRIVATE KEY)/gi,
            /(mysql|postgres|mongodb):\/\/[^:]+:[^@]+@/gi,
            /eyJ[a-zA-Z0-9_-]+\.eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g,
        ];
        secretPatterns.forEach((pattern, index) => {
            let match;
            while ((match = pattern.exec(content)) !== null) {
                issues.push({
                    id: `secret-${index}-${match.index}`,
                    type: 'critical',
                    message: 'Hardcoded secret detected',
                    line: this.getLineNumber(content, match.index),
                    codeSnippet: this.maskSecret(match[0]),
                    suggestion: 'Use environment variables or a secret management service.',
                    fix: this.createSecretFix(match.index, content),
                    confidence: 0.95,
                    tags: ['secret', 'credential', 'security'],
                });
            }
        });
        // 2. SQL Injection detection
        const sqlInjectionPatterns = this.getSqlInjectionPatterns(language);
        sqlInjectionPatterns.forEach((pattern) => {
            lines.forEach((line, lineNum) => {
                if (pattern.test.test(line)) {
                    issues.push({
                        id: `sqli-${lineNum}-${pattern.name || 'pattern'}`,
                        type: pattern.severity || 'error',
                        message: `Potential SQL injection: ${pattern.description || 'pattern detected'}`,
                        line: lineNum + 1,
                        codeSnippet: line.trim(),
                        suggestion: pattern.suggestion,
                        confidence: pattern.confidence || 0.8,
                        tags: ['injection', 'database', 'security'],
                    });
                }
            });
        });
        // 3. XSS vulnerabilities
        const xssPatterns = this.getXSSPatterns(language);
        xssPatterns.forEach((pattern) => {
            lines.forEach((line, lineNum) => {
                if (pattern.test.test(line)) {
                    issues.push({
                        id: `xss-${lineNum}-${pattern.name || 'pattern'}`,
                        type: pattern.severity || 'error',
                        message: `Potential XSS vulnerability: ${pattern.description || 'pattern detected'}`,
                        line: lineNum + 1,
                        codeSnippet: line.trim(),
                        suggestion: pattern.suggestion,
                        confidence: pattern.confidence || 0.9,
                        tags: ['xss', 'web-security', 'injection'],
                    });
                }
            });
        });
        // 4. Command injection
        const commandInjectionPatterns = this.getCommandInjectionPatterns(language);
        commandInjectionPatterns.forEach((pattern) => {
            const matches = content.match(pattern.regex);
            if (matches) {
                matches.forEach(match => {
                    const lineNum = this.getLineNumber(content, content.indexOf(match));
                    issues.push({
                        id: `cmdi-${lineNum}`,
                        type: pattern.severity,
                        message: pattern.message,
                        line: lineNum,
                        codeSnippet: match,
                        suggestion: pattern.suggestion,
                        confidence: pattern.confidence,
                        tags: ['command-injection', 'security'],
                    });
                });
            }
        });
        // 5. Insecure deserialization
        const deserializationPatterns = this.getDeserializationPatterns(language);
        deserializationPatterns.forEach((pattern) => {
            lines.forEach((line, lineNum) => {
                if (pattern.test.test(line)) {
                    issues.push({
                        id: `deserialization-${lineNum}`,
                        type: pattern.severity || 'error',
                        message: pattern.message || 'Insecure deserialization detected',
                        line: lineNum + 1,
                        codeSnippet: line.trim(),
                        suggestion: pattern.suggestion,
                        confidence: pattern.confidence || 0.8,
                        tags: ['deserialization', 'security'],
                    });
                }
            });
        });
        // 6. Path traversal
        const pathTraversalPatterns = this.getPathTraversalPatterns(language);
        pathTraversalPatterns.forEach((pattern) => {
            const matches = content.match(pattern.regex);
            if (matches) {
                matches.forEach(match => {
                    const lineNum = this.getLineNumber(content, content.indexOf(match));
                    issues.push({
                        id: `path-traversal-${lineNum}`,
                        type: pattern.severity,
                        message: pattern.message,
                        line: lineNum,
                        codeSnippet: match,
                        suggestion: pattern.suggestion,
                        confidence: pattern.confidence,
                        tags: ['path-traversal', 'file-system', 'security'],
                    });
                });
            }
        });
        // 7. Insecure random number generation
        const insecureRandomPatterns = this.getInsecureRandomPatterns(language);
        insecureRandomPatterns.forEach((pattern) => {
            lines.forEach((line, lineNum) => {
                if (pattern.test.test(line)) {
                    issues.push({
                        id: `insecure-random-${lineNum}`,
                        type: 'warning',
                        message: pattern.message || 'Insecure random number generation',
                        line: lineNum + 1,
                        codeSnippet: line.trim(),
                        suggestion: pattern.suggestion,
                        confidence: pattern.confidence || 0.7,
                        tags: ['cryptography', 'random', 'security'],
                    });
                }
            });
        });
        // 8. SSRF (Server-Side Request Forgery) patterns
        const ssrfPatterns = this.getSSRFPatterns(language);
        ssrfPatterns.forEach((pattern) => {
            const matches = content.match(pattern.regex);
            if (matches) {
                matches.forEach(match => {
                    const lineNum = this.getLineNumber(content, content.indexOf(match));
                    issues.push({
                        id: `ssrf-${lineNum}`,
                        type: pattern.severity,
                        message: pattern.message,
                        line: lineNum,
                        codeSnippet: match,
                        suggestion: pattern.suggestion,
                        confidence: pattern.confidence,
                        tags: ['ssrf', 'network', 'security'],
                    });
                });
            }
        });
        // 9. XXE (XML External Entity) patterns
        const xxePatterns = this.getXXEPatterns(language);
        xxePatterns.forEach((pattern) => {
            lines.forEach((line, lineNum) => {
                if (pattern.test.test(line)) {
                    issues.push({
                        id: `xxe-${lineNum}`,
                        type: pattern.severity || 'error',
                        message: pattern.message || 'Potential XXE vulnerability',
                        line: lineNum + 1,
                        codeSnippet: line.trim(),
                        suggestion: pattern.suggestion,
                        confidence: pattern.confidence || 0.8,
                        tags: ['xxe', 'xml', 'security'],
                    });
                }
            });
        });
        return issues;
    }
    needsAISecurityAnalysis(content, localIssues) {
        const hasCriticalIssues = localIssues.some(issue => issue.type === 'critical');
        const isComplexFile = content.length > 1000;
        const hasSuspiciousPatterns = localIssues.length > 5;
        return hasCriticalIssues || isComplexFile || hasSuspiciousPatterns;
    }
    getSqlInjectionPatterns(language) {
        const patterns = [
            {
                test: new RegExp(/["']\s*\+\s*[\w$]+\s*\+\s*["']/),
                severity: 'error',
                description: 'String concatenation in SQL query',
                suggestion: 'Use parameterized queries or prepared statements.',
                confidence: 0.8,
                name: 'sql-string-concat',
            },
            {
                test: new RegExp(/(query|sql|execute)\s*\(\s*["'][^"']*\$\{?[\w]+\}?/),
                severity: 'error',
                description: 'Template literal in SQL query',
                suggestion: 'Avoid using template literals in SQL queries. Use parameterized queries instead.',
                confidence: 0.9,
                name: 'sql-template-literal',
            },
            {
                test: new RegExp(/SELECT\s+\*\s+FROM\s+[\w]+\s+WHERE\s+[\w]+\s*=\s*["'][^"']*["']/i),
                severity: 'warning',
                description: 'Direct variable interpolation in SQL WHERE clause',
                suggestion: 'Use parameterized queries to prevent SQL injection.',
                confidence: 0.7,
                name: 'sql-direct-interpolation',
            },
        ];
        if (language === 'javascript' || language === 'typescript') {
            patterns.push({
                test: new RegExp(/\.query\s*\(\s*["'][^"']*\$\{/),
                severity: 'error',
                description: 'Template literal in database query',
                suggestion: 'Use parameterized queries with placeholders instead of string interpolation.',
                confidence: 0.85,
                name: 'js-sql-template',
            });
        }
        if (language === 'python') {
            patterns.push({
                test: new RegExp(/cursor\.execute\s*\(\s*["'][^"']*%s[^"']*["']/),
                severity: 'error',
                description: 'String formatting in SQL query',
                suggestion: 'Use parameterized queries with placeholders (%s) and pass parameters separately.',
                confidence: 0.9,
                name: 'python-sql-format',
            });
        }
        return patterns;
    }
    getXSSPatterns(language) {
        const patterns = [
            {
                test: new RegExp(/\.innerHTML\s*=/),
                severity: 'error',
                description: 'Direct innerHTML assignment',
                suggestion: 'Use textContent or proper output encoding. Consider using a templating engine with auto-escaping.',
                confidence: 0.9,
                name: 'innerhtml-assignment',
            },
            {
                test: new RegExp(/\.outerHTML\s*=/),
                severity: 'error',
                description: 'Direct outerHTML assignment',
                suggestion: 'Avoid direct outerHTML assignment. Use DOM manipulation methods instead.',
                confidence: 0.9,
                name: 'outerhtml-assignment',
            },
            {
                test: new RegExp(/document\.write\s*\(/),
                severity: 'error',
                description: 'document.write usage',
                suggestion: 'Avoid document.write() as it can lead to XSS. Use DOM manipulation methods instead.',
                confidence: 0.8,
                name: 'document-write',
            },
            {
                test: new RegExp(/eval\s*\(/),
                severity: 'critical',
                description: 'eval() function usage',
                suggestion: 'Avoid eval() as it can execute arbitrary code. Use safer alternatives like Function constructor with validation.',
                confidence: 0.95,
                name: 'eval-usage',
            },
            {
                test: new RegExp(/setTimeout\s*\(\s*["']/),
                severity: 'warning',
                description: 'String argument to setTimeout',
                suggestion: 'Use function references instead of strings for setTimeout.',
                confidence: 0.7,
                name: 'settimeout-string',
            },
        ];
        if (language === 'php') {
            patterns.push({
                test: new RegExp(/echo\s+\$\_(GET|POST|REQUEST)/),
                severity: 'error',
                description: 'Direct output of user input',
                suggestion: 'Use htmlspecialchars() or filter_var() before outputting user input.',
                confidence: 0.9,
                name: 'php-direct-output',
            });
        }
        return patterns;
    }
    getCommandInjectionPatterns(language) {
        const patterns = [
            {
                regex: new RegExp(/(exec|spawn|fork|system)\s*\([^)]*[\w$]+\s*\+/, 'g'),
                severity: 'critical',
                message: 'Potential command injection with string concatenation',
                suggestion: 'Use safe APIs or properly sanitize and validate input',
                confidence: 0.85,
                name: 'command-concat',
            },
        ];
        if (language === 'javascript' || language === 'typescript') {
            patterns.push({
                regex: new RegExp(/child_process\.(exec|spawn)\s*\([^)]*`\$\{/, 'g'),
                severity: 'critical',
                message: 'Command injection with template literal',
                suggestion: 'Avoid using template literals in command arguments. Use array format for spawn() with validated arguments.',
                confidence: 0.9,
                name: 'child-process-template',
            });
        }
        if (language === 'python') {
            patterns.push({
                regex: new RegExp(/os\.system\s*\([^)]*\+/, 'g'),
                severity: 'critical',
                message: 'Potential command injection in os.system()',
                suggestion: 'Use subprocess module with argument lists instead of os.system()',
                confidence: 0.9,
                name: 'python-os-system',
            }, {
                regex: new RegExp(/subprocess\.(call|run|Popen)\s*\([^)]*shell\s*=\s*True/, 'g'),
                severity: 'critical',
                message: 'Potential command injection with shell=True',
                suggestion: 'Avoid shell=True. Use argument lists and validate input.',
                confidence: 0.95,
                name: 'python-shell-true',
            });
        }
        return patterns;
    }
    getDeserializationPatterns(language) {
        const patterns = [
            {
                test: new RegExp(/JSON\.parse\s*\([^)]*\)/),
                severity: 'warning',
                message: 'JSON.parse usage without validation',
                suggestion: 'Validate JSON structure before parsing. Consider using JSON schema validation.',
                confidence: 0.6,
                name: 'json-parse',
            },
        ];
        if (language === 'javascript' || language === 'typescript') {
            patterns.push({
                test: new RegExp(/eval\s*\(\s*(JSON\.parse|atob)/),
                severity: 'critical',
                message: 'Dangerous deserialization pattern',
                suggestion: 'Avoid eval() with parsed data. Use safe deserialization methods.',
                confidence: 0.95,
                name: 'eval-deserialization',
            }, {
                test: new RegExp(/Function\s*\(\s*["']return/),
                severity: 'warning',
                message: 'Dynamic function creation with user input',
                suggestion: 'Avoid creating functions dynamically with user input.',
                confidence: 0.8,
                name: 'function-constructor',
            });
        }
        if (language === 'python') {
            patterns.push({
                test: new RegExp(/pickle\.loads/),
                severity: 'critical',
                message: 'Unsafe pickle deserialization',
                suggestion: 'Avoid pickle for untrusted data. Use JSON or other safe serialization formats.',
                confidence: 0.95,
                name: 'python-pickle',
            }, {
                test: new RegExp(/yaml\.load\s*\(/),
                severity: 'warning',
                message: 'Unsafe YAML loading',
                suggestion: 'Use yaml.safe_load() instead of yaml.load() for untrusted data.',
                confidence: 0.8,
                name: 'python-yaml-load',
            });
        }
        if (language === 'java') {
            patterns.push({
                test: new RegExp(/readObject\s*\(/),
                severity: 'critical',
                message: 'Java object deserialization',
                suggestion: 'Avoid Java serialization for untrusted data. Implement readObject() with validation or use safer formats.',
                confidence: 0.9,
                name: 'java-readobject',
            }, {
                test: new RegExp(/ObjectInputStream/),
                severity: 'warning',
                message: 'Java ObjectInputStream usage',
                suggestion: 'Validate serialized objects and consider using safer serialization formats.',
                confidence: 0.7,
                name: 'java-objectinputstream',
            });
        }
        return patterns;
    }
    getPathTraversalPatterns(language) {
        const patterns = [
            {
                regex: new RegExp(/(readFile|open|createReadStream)\s*\([^)]*[\w$]+\s*\+/, 'g'),
                severity: 'error',
                message: 'Potential path traversal vulnerability',
                suggestion: 'Validate and sanitize file paths. Use path.join() and avoid user input in file paths.',
                confidence: 0.8,
                name: 'file-path-concat',
            },
            {
                regex: new RegExp(/\.\.\//g),
                severity: 'warning',
                message: 'Directory traversal sequence (../)',
                suggestion: 'Validate file paths to prevent directory traversal attacks.',
                confidence: 0.6,
                name: 'directory-traversal',
            },
        ];
        if (language === 'javascript' || language === 'typescript') {
            patterns.push({
                regex: new RegExp(/fs\.(readFile|writeFile|createReadStream)\s*\([^)]*`\$\{/, 'g'),
                severity: 'error',
                message: 'Path traversal with template literal',
                suggestion: 'Avoid template literals in file paths. Use path.join() with validated segments.',
                confidence: 0.85,
                name: 'fs-template-path',
            });
        }
        if (language === 'python') {
            patterns.push({
                regex: new RegExp(/open\s*\([^)]*\+/, 'g'),
                severity: 'error',
                message: 'Path concatenation in file open',
                suggestion: 'Use os.path.join() and validate file paths.',
                confidence: 0.8,
                name: 'python-open-concat',
            });
        }
        return patterns;
    }
    getInsecureRandomPatterns(language) {
        const patterns = [];
        if (language === 'javascript' || language === 'typescript') {
            patterns.push({
                test: new RegExp(/Math\.random\s*\(/),
                severity: 'warning',
                message: 'Insecure random number generation for security purposes',
                suggestion: 'Use crypto.getRandomValues() for cryptographic randomness',
                confidence: 0.7,
                name: 'math-random',
            }, {
                test: new RegExp(/Date\.now\s*\(/),
                severity: 'warning',
                message: 'Using timestamp for randomness',
                suggestion: 'Avoid using timestamps for cryptographic randomness.',
                confidence: 0.6,
                name: 'timestamp-random',
            });
        }
        if (language === 'python') {
            patterns.push({
                test: new RegExp(/random\.(randint|random|choice)\s*\(/),
                severity: 'warning',
                message: 'Insecure random for security purposes',
                suggestion: 'Use secrets module for cryptographic randomness',
                confidence: 0.7,
                name: 'python-random',
            }, {
                test: new RegExp(/time\.time\s*\(/),
                severity: 'warning',
                message: 'Using time for randomness',
                suggestion: 'Avoid using time for cryptographic randomness.',
                confidence: 0.6,
                name: 'python-time-random',
            });
        }
        if (language === 'java') {
            patterns.push({
                test: new RegExp(/Random\s+[a-zA-Z]+\s*=/),
                severity: 'warning',
                message: 'Insecure Random class for security',
                suggestion: 'Use SecureRandom for cryptographic randomness',
                confidence: 0.7,
                name: 'java-insecure-random',
            });
        }
        return patterns;
    }
    getSSRFPatterns(language) {
        const patterns = [
            {
                regex: new RegExp(/(fetch|axios\.get|request)\s*\([^)]*[\w$]+\s*\+/, 'g'),
                severity: 'error',
                message: 'URL concatenation in HTTP request',
                suggestion: 'Validate and sanitize URLs before making requests.',
                confidence: 0.8,
                name: 'url-concat',
            },
        ];
        if (language === 'javascript' || language === 'typescript') {
            patterns.push({
                regex: new RegExp(/fetch\s*\([^)]*`\$\{/, 'g'),
                severity: 'error',
                message: 'Template literal in fetch URL',
                suggestion: 'Validate URLs and consider using URL object for construction.',
                confidence: 0.85,
                name: 'fetch-template-url',
            });
        }
        if (language === 'python') {
            patterns.push({
                regex: new RegExp(/requests\.(get|post|put|delete)\s*\([^)]*\+/, 'g'),
                severity: 'error',
                message: 'URL concatenation in requests',
                suggestion: 'Validate URLs and use proper URL building libraries.',
                confidence: 0.8,
                name: 'python-requests-concat',
            });
        }
        return patterns;
    }
    getXXEPatterns(language) {
        const patterns = [];
        if (language === 'java') {
            patterns.push({
                test: new RegExp(/DocumentBuilderFactory\.newInstance/),
                severity: 'warning',
                message: 'XML parsing without XXE protection',
                suggestion: 'Disable external entity resolution: factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true)',
                confidence: 0.8,
                name: 'java-documentbuilder',
            }, {
                test: new RegExp(/SAXParserFactory\.newInstance/),
                severity: 'warning',
                message: 'SAX parser without XXE protection',
                suggestion: 'Configure parser to prevent XXE attacks.',
                confidence: 0.8,
                name: 'java-saxparser',
            });
        }
        if (language === 'python') {
            patterns.push({
                test: new RegExp(/xml\.etree\.ElementTree\.parse/),
                severity: 'warning',
                message: 'XML parsing without XXE protection',
                suggestion: 'Use defusedxml library for safe XML parsing.',
                confidence: 0.7,
                name: 'python-elementtree',
            });
        }
        return patterns;
    }
    async analyzeDependencies(content, filePath) {
        const issues = [];
        try {
            const dependencies = this.extractDependencies(content, filePath);
            for (const [name, version] of Object.entries(dependencies)) {
                const vulnerabilities = await this.checkVulnerabilityDB(name, version);
                vulnerabilities.forEach(vuln => {
                    issues.push({
                        id: `vuln-dependency-${name}-${vuln.id}`,
                        type: vuln.severity === 'CRITICAL' || vuln.severity === 'HIGH' ? 'critical' : 'warning',
                        message: `Vulnerable dependency: ${name}@${version} - ${vuln.title}`,
                        suggestion: `Upgrade to ${vuln.fixedVersion || 'a secure version'}. ${vuln.recommendation}`,
                        confidence: 0.9,
                        tags: ['dependency', 'vulnerability', 'security'],
                    });
                });
            }
            const outdated = await this.checkOutdatedDependencies(dependencies);
            outdated.forEach(dep => {
                issues.push({
                    id: `outdated-${dep.name}`,
                    type: 'warning',
                    message: `Outdated dependency: ${dep.name}@${dep.current} (latest: ${dep.latest})`,
                    suggestion: `Consider upgrading to version ${dep.latest} for security fixes and features.`,
                    confidence: 0.7,
                    tags: ['dependency', 'maintenance', 'security'],
                });
            });
            // Check for development dependencies in production code
            const devDeps = this.extractDevDependencies(content, filePath);
            if (devDeps.length > 0 && this.isProductionFile(filePath)) {
                issues.push({
                    id: 'dev-deps-in-prod',
                    type: 'warning',
                    message: `Development dependencies found in production file: ${devDeps.join(', ')}`,
                    suggestion: 'Move development dependencies to devDependencies section.',
                    confidence: 0.8,
                    tags: ['dependency', 'configuration', 'security'],
                });
            }
        }
        catch (error) {
            console.warn(`Dependency analysis failed:`, error);
        }
        return issues;
    }
    async analyzeDataFlow(filePath, content) {
        const issues = [];
        try {
            const ast = await this.parseToAST(filePath, content);
            const inputSources = this.identifyInputSources(ast);
            const sensitiveSinks = this.identifySensitiveSinks(ast);
            const taintedFlows = this.dataFlowAnalyzer.analyzeTaint(ast, inputSources, sensitiveSinks);
            taintedFlows.forEach(flow => {
                issues.push({
                    id: `dataflow-${flow.source.line}-${flow.sink.line}`,
                    type: flow.severity,
                    message: `Unvalidated data flows from ${flow.source.type} to ${flow.sink.type}`,
                    line: flow.source.line,
                    endLine: flow.sink.line,
                    codeSnippet: `${flow.source.code} → ${flow.sink.code}`,
                    suggestion: 'Add validation/sanitization at the source or before the sink.',
                    confidence: flow.confidence,
                    tags: ['data-flow', 'taint-analysis', flow.sink.type],
                });
            });
            const missingValidation = this.checkMissingValidation(ast, inputSources);
            issues.push(...missingValidation);
            const infoExposure = this.checkInformationExposure(ast);
            issues.push(...infoExposure);
        }
        catch (error) {
            console.warn(`Data flow analysis failed for ${filePath}:`, error);
        }
        return issues;
    }
    async aiSecurityAnalysis(filePath, content, context) {
        const language = this.detectLanguage(filePath);
        const prompt = this.buildSecurityAIPrompt(filePath, content, context);
        const systemInstruction = `You are a senior application security expert specializing in ${language}.
You have extensive experience with OWASP Top 10, CWE, and real-world attack vectors.

ANALYSIS APPROACH:
1. Think like an attacker - what would you exploit?
2. Consider business impact of vulnerabilities
3. Evaluate defense in depth
4. Check security controls alignment

RESPONSE FORMAT: JSON with:
- issues: Array of vulnerability objects with type, message, line, suggestion, CWE reference
- summary: Overall security posture
- metrics: Security score, attack surface assessment
- insights: Strategic security recommendations

Prioritize:
1. Critical vulnerabilities that could lead to data breach
2. Business logic flaws
3. Authentication/authorization issues
4. Data protection gaps
5. Compliance violations

For each issue, include:
- Specific line numbers or code snippets
- Exploitation scenarios
- Remediation steps with code examples
- Relevant CWE/OWASP references
- Severity rating (critical, high, medium, low)`;
        const response = await this.callGemini(prompt, systemInstruction);
        return this.parseEnhancedResponse(response);
    }
    buildSecurityAIPrompt(filePath, content, context) {
        const language = this.detectLanguage(filePath);
        const projectType = this.determineProjectType(context);
        const existingIssues = this.extractExistingSecurityIssues(content);
        const prompt = `SECURITY AUDIT REQUEST - ${filePath}

PROJECT CONTEXT:
- Project Type: ${projectType}
- Language: ${language}
- File Type: ${this.determineFileType(filePath)}
- Estimated Purpose: ${this.estimateFilePurpose(content)}

EXISTING SECURITY ISSUES FOUND BY STATIC ANALYSIS:
${existingIssues.length > 0 ? existingIssues.map((issue, i) => `${i + 1}. ${issue}`).join('\n') : 'No existing issues found by static analysis'}

CODE TO AUDIT:
\`\`\`${language}
${content}
\`\`\`

SPECIFIC SECURITY ANALYSIS REQUESTS:

1. ADVANCED VULNERABILITY DETECTION:
   - Business logic bypass opportunities
   - Race conditions and time-of-check/time-of-use (TOCTOU) flaws
   - Authentication/authorization bypass techniques
   - Session management weaknesses
   - Cryptographic implementation flaws

2. ARCHITECTURAL SECURITY ISSUES:
   - Insecure direct object references (IDOR)
   - Mass assignment vulnerabilities
   - Excessive data exposure in APIs
   - Insecure file upload handling
   - Server-side request forgery (SSRF) vectors

3. SECURE CODING PRACTICES:
   - Input validation completeness
   - Output encoding implementation
   - Error handling and information leakage
   - Secure default configurations
   - Principle of least privilege violations

4. COMPLIANCE AND STANDARDS:
   - OWASP Top 10 2021 compliance gaps
   - CWE/SANS Top 25 most dangerous weaknesses
   - Industry-specific compliance (PCI DSS, HIPAA, GDPR)
   - Secure development lifecycle gaps

5. EXPLOIT SCENARIOS:
   - Specific attack vectors for this code
   - Proof-of-concept exploitation steps
   - Business impact assessment
   - Remediation priority guidance

Provide detailed analysis with:
- Line-by-line security assessment
- Specific code examples for fixes
- References to security standards
- Risk assessment matrix
- Mitigation strategy`;
        return prompt;
    }
    // Helper methods
    getLineNumber(content, index) {
        if (!content || index < 0 || index >= content.length) {
            return 1;
        }
        const substring = content.substring(0, index);
        return (substring.match(/\n/g) || []).length + 1;
    }
    maskSecret(secret) {
        if (secret.length <= 8) {
            return '***';
        }
        return secret.substring(0, 4) + '...' + secret.substring(secret.length - 4);
    }
    createSecretFix(index, content) {
        const lines = content.split('\n');
        const lineIndex = this.getLineNumber(content, index) - 1;
        const line = lines[lineIndex];
        const match = line.match(/(\w+)\s*[:=]\s*["'][^"']+["']/);
        if (match) {
            const variableName = match[1];
            return {
                range: [
                    lineIndex + 1,
                    match.index || 0,
                    lineIndex + 1,
                    (match.index || 0) + match[0].length,
                ],
                replacement: `${variableName}: process.env.${variableName.toUpperCase()} || ''`,
            };
        }
        return null;
    }
    isPackageFile(filePath) {
        return (filePath.endsWith('package.json') ||
            filePath.endsWith('requirements.txt') ||
            filePath.endsWith('pom.xml') ||
            filePath.endsWith('build.gradle') ||
            filePath.endsWith('build.gradle.kts') ||
            filePath.endsWith('Cargo.toml') ||
            filePath.endsWith('go.mod') ||
            filePath.endsWith('Gemfile') ||
            filePath.endsWith('composer.json') ||
            filePath.endsWith('Podfile') ||
            filePath.endsWith('pubspec.yaml'));
    }
    extractDependencies(content, filePath) {
        const dependencies = {};
        if (filePath.endsWith('package.json')) {
            try {
                const pkg = JSON.parse(content);
                Object.assign(dependencies, pkg.dependencies || {}, pkg.devDependencies || {});
            }
            catch (error) {
                console.warn('Failed to parse package.json:', error);
            }
        }
        else if (filePath.endsWith('requirements.txt')) {
            const lines = content.split('\n');
            lines.forEach(line => {
                const trimmed = line.trim();
                if (trimmed && !trimmed.startsWith('#') && !trimmed.startsWith('-')) {
                    const match = trimmed.match(/^([a-zA-Z0-9._\[\]-]+)([=<>!~]+.*)?$/);
                    if (match) {
                        dependencies[match[1]] = match[2] || 'latest';
                    }
                }
            });
        }
        else if (filePath.endsWith('pom.xml')) {
            // Basic XML parsing for Maven dependencies
            const depMatches = content.match(/<dependency>[\s\S]*?<artifactId>([^<]+)<\/artifactId>[\s\S]*?<version>([^<]+)<\/version>/g);
            if (depMatches) {
                depMatches.forEach(match => {
                    const artifactMatch = match.match(/<artifactId>([^<]+)<\/artifactId>/);
                    const versionMatch = match.match(/<version>([^<]+)<\/version>/);
                    if (artifactMatch && versionMatch) {
                        dependencies[artifactMatch[1]] = versionMatch[1];
                    }
                });
            }
        }
        return dependencies;
    }
    extractDevDependencies(content, filePath) {
        const devDeps = [];
        if (filePath.endsWith('package.json')) {
            try {
                const pkg = JSON.parse(content);
                if (pkg.devDependencies) {
                    devDeps.push(...Object.keys(pkg.devDependencies));
                }
            }
            catch (error) {
                console.warn('Failed to parse devDependencies:', error);
            }
        }
        return devDeps;
    }
    isProductionFile(filePath) {
        const productionIndicators = [
            'src/main/',
            'src/prod/',
            'lib/',
            'dist/',
            'build/',
            'production/',
            'app/',
            'server/',
        ];
        return (productionIndicators.some(indicator => filePath.includes(indicator)) ||
            (!filePath.includes('test') && !filePath.includes('spec') && !filePath.includes('example')));
    }
    async checkVulnerabilityDB(name, version) {
        const vulnerabilities = [];
        // Simulated vulnerability database check
        const knownVulnerablePackages = {
            lodash: {
                id: 'CWE-1321',
                title: 'Prototype Pollution in lodash',
                description: 'Improperly controlled modification of object prototype attributes',
                severity: 'HIGH',
                category: 'prototype-pollution',
                cweId: 'CWE-1321',
                recommendation: 'Upgrade to lodash@4.17.21 or later',
                fixedVersion: '4.17.21',
            },
            express: {
                id: 'CWE-22',
                title: 'Path Traversal in express.static',
                description: 'Improper limitation of a pathname to a restricted directory',
                severity: 'MEDIUM',
                category: 'path-traversal',
                cweId: 'CWE-22',
                recommendation: 'Upgrade to express@4.17.3 or later',
                fixedVersion: '4.17.3',
            },
            axios: {
                id: 'CWE-918',
                title: 'Server-Side Request Forgery (SSRF) in axios',
                description: 'Insufficient URL validation leading to SSRF',
                severity: 'MEDIUM',
                category: 'ssrf',
                cweId: 'CWE-918',
                recommendation: 'Upgrade to axios@0.21.1 or later',
                fixedVersion: '0.21.1',
            },
            moment: {
                id: 'CWE-400',
                title: 'Regular Expression Denial of Service (ReDoS) in moment',
                description: 'Inefficient regular expression complexity',
                severity: 'MEDIUM',
                category: 'denial-of-service',
                cweId: 'CWE-400',
                recommendation: 'Upgrade to moment@2.29.4 or later',
                fixedVersion: '2.29.4',
            },
        };
        const normalizedName = name.toLowerCase();
        if (knownVulnerablePackages[normalizedName]) {
            vulnerabilities.push(knownVulnerablePackages[normalizedName]);
        }
        // Check version-specific vulnerabilities
        const versionVulnerabilities = {
            lodash: {
                '<4.17.21': {
                    id: 'CWE-1321-2',
                    title: 'Prototype Pollution in lodash <4.17.21',
                    description: 'Multiple prototype pollution vulnerabilities',
                    severity: 'HIGH',
                    category: 'prototype-pollution',
                    cweId: 'CWE-1321',
                    recommendation: 'Upgrade to lodash@4.17.21 or later',
                    fixedVersion: '4.17.21',
                },
            },
        };
        if (versionVulnerabilities[normalizedName]) {
            for (const [versionRange, vuln] of Object.entries(versionVulnerabilities[normalizedName])) {
                if (this.isVersionInRange(version, versionRange)) {
                    vulnerabilities.push(vuln);
                }
            }
        }
        return vulnerabilities;
    }
    isVersionInRange(version, range) {
        // Simplified version range checking
        try {
            const semver = require('semver');
            return semver.satisfies(version, range);
        }
        catch (error) {
            // Fallback to simple string comparison
            return version.includes(range.replace(/[<>]=?/, ''));
        }
    }
    async checkOutdatedDependencies(dependencies) {
        const outdated = [];
        // This would normally call an API to check for latest versions
        // For simulation, flag some common outdated patterns
        Object.entries(dependencies).forEach(([name, version]) => {
            // Flag specific outdated packages
            const knownOutdated = {
                lodash: '4.17.21',
                express: '4.18.2',
                react: '18.2.0',
                axios: '1.6.0',
            };
            if (knownOutdated[name.toLowerCase()]) {
                const latest = knownOutdated[name.toLowerCase()];
                if (version !== latest && !version.includes(latest)) {
                    outdated.push({
                        name,
                        current: version,
                        latest,
                        reason: 'Known outdated version',
                    });
                }
            }
            // Flag version patterns that indicate outdated
            if (version === 'latest' || version === '*' || version === '') {
                outdated.push({
                    name,
                    current: version,
                    latest: 'unknown',
                    reason: 'Version not pinned',
                });
            }
            // Flag very old version patterns
            if (version.match(/^\d+\.\d+\.\d+$/)) {
                const [major] = version.split('.').map(Number);
                if (major < 1) {
                    outdated.push({
                        name,
                        current: version,
                        latest: 'unknown',
                        reason: 'Pre-1.0.0 version may be unstable',
                    });
                }
            }
        });
        return outdated;
    }
    async parseToAST(filePath, content) {
        const language = this.detectLanguage(filePath);
        try {
            if (language === 'javascript' || language === 'typescript') {
                // Dynamically import babel parser
                const babelParser = require('@babel/parser'); //await import('@babel/parser');
                return babelParser.parse(content, {
                    sourceType: 'module',
                    plugins: ['typescript', 'jsx', 'decorators-legacy'],
                    tokens: true,
                    errorRecovery: true,
                });
            }
            // For other languages, return simplified structure
            return {
                type: language,
                content: content,
                lines: content.split('\n'),
                length: content.length,
                tokens: this.tokenizeContent(content),
            };
        }
        catch (error) {
            console.warn(`Failed to parse ${filePath} to AST:`, error);
            return {
                type: 'error',
                content: content,
                lines: content.split('\n'),
                error: String(error),
            };
        }
    }
    tokenizeContent(content) {
        const tokens = [];
        const lines = content.split('\n');
        lines.forEach((line, lineNum) => {
            // Simple tokenization by whitespace and common symbols
            const words = line.split(/[\s\+\-\*\/=<>!&|\(\)\[\]\{\};,:]+/);
            words.forEach(word => {
                if (word.trim()) {
                    tokens.push({
                        type: 'word',
                        value: word,
                        line: lineNum + 1,
                        column: line.indexOf(word) + 1,
                    });
                }
            });
        });
        return tokens;
    }
    identifyInputSources(ast) {
        const sources = [];
        if (!ast || ast.type === 'error') {
            return sources;
        }
        const content = ast.content || '';
        const lines = content.split('\n');
        // Common user input sources across languages
        const inputPatterns = [
            // Web frameworks
            {
                type: 'req.query',
                patterns: [/req\.query/, /request\.query/, /\$\.query/, /queryParameters/],
            },
            { type: 'req.body', patterns: [/req\.body/, /request\.body/, /\$\.body/, /requestBody/] },
            {
                type: 'req.params',
                patterns: [/req\.params/, /request\.params/, /\$\.params/, /pathParameters/],
            },
            {
                type: 'req.headers',
                patterns: [/req\.headers/, /request\.headers/, /\$\.headers/, /requestHeaders/],
            },
            { type: 'req.cookies', patterns: [/req\.cookies/, /request\.cookies/, /\$\.cookies/] },
            // Browser/DOM APIs
            {
                type: 'document.location',
                patterns: [/document\.location/, /window\.location/, /location\.href/],
            },
            { type: 'document.referrer', patterns: [/document\.referrer/] },
            { type: 'window.name', patterns: [/window\.name/] },
            { type: 'localStorage', patterns: [/localStorage\.getItem/, /sessionStorage\.getItem/] },
            // Node.js/System
            { type: 'process.argv', patterns: [/process\.argv/] },
            { type: 'process.env', patterns: [/process\.env/] },
            { type: 'console input', patterns: [/readline/, /prompt/, /scanf/, /gets/] },
            // File system
            { type: 'file input', patterns: [/readFile/, /fs\.readFile/, /open\(/, /fread/] },
            // Network
            {
                type: 'network input',
                patterns: [/socket\.recv/, /fetch\(/, /XMLHttpRequest/, /axios\.get/],
            },
            // Database
            { type: 'database input', patterns: [/query\(/, /executeQuery/, /find\(/, /select\(/] },
        ];
        inputPatterns.forEach(patternGroup => {
            patternGroup.patterns.forEach(pattern => {
                const regex = new RegExp(pattern, 'g');
                let match;
                while ((match = regex.exec(content)) !== null) {
                    const lineNumber = this.getLineNumber(content, match.index);
                    sources.push({
                        type: patternGroup.type,
                        line: lineNumber,
                        code: lines[lineNumber - 1]?.trim() || match[0],
                    });
                }
            });
        });
        return sources;
    }
    identifySensitiveSinks(ast) {
        const sinks = [];
        if (!ast || ast.type === 'error') {
            return sinks;
        }
        const content = ast.content || '';
        const lines = content.split('\n');
        // Common sensitive sinks (where untrusted data could cause harm)
        const sinkPatterns = [
            // Code execution
            { type: 'eval', patterns: [/eval\(/, /Function\(/, /setTimeout\(.*\)/, /setInterval\(.*\)/] },
            { type: 'exec', patterns: [/exec\(/, /spawn\(/, /system\(/, /popen\(/] },
            // Database operations
            { type: 'SQL query', patterns: [/query\(/, /execute\(/, /prepare\(/, /raw\(/] },
            // File system operations
            { type: 'file write', patterns: [/writeFile\(/, /createWriteStream/, /fwrite/, /fputs/] },
            { type: 'file delete', patterns: [/unlink\(/, /rm\(/, /remove\(/] },
            // Command execution
            {
                type: 'shell command',
                patterns: [/child_process\.(exec|spawn)/, /subprocess\.(run|call)/, /Runtime\.exec/],
            },
            // HTML/JavaScript injection
            { type: 'innerHTML', patterns: [/\.innerHTML\s*=/, /\.outerHTML\s*=/, /document\.write\(/] },
            {
                type: 'script injection',
                patterns: [/createElement\s*\(\s*['"]script['"]/, /appendChild.*script/],
            },
            // Redirects
            {
                type: 'redirect',
                patterns: [/window\.location\s*=/, /document\.location\s*=/, /response\.redirect\(/],
            },
            // Network requests
            {
                type: 'HTTP request',
                patterns: [/fetch\(/, /axios\.(get|post|put|delete)/, /XMLHttpRequest\.send/],
            },
            // Logging (could leak sensitive data)
            { type: 'logging', patterns: [/console\.log\(/, /logger\.(info|error|debug)\(/, /log\(/] },
        ];
        sinkPatterns.forEach(patternGroup => {
            patternGroup.patterns.forEach(pattern => {
                const regex = new RegExp(pattern, 'g');
                let match;
                while ((match = regex.exec(content)) !== null) {
                    const lineNumber = this.getLineNumber(content, match.index);
                    sinks.push({
                        type: patternGroup.type,
                        line: lineNumber,
                        code: lines[lineNumber - 1]?.trim() || match[0],
                    });
                }
            });
        });
        return sinks;
    }
    checkMissingValidation(ast, inputSources) {
        const issues = [];
        if (!ast || inputSources.length === 0) {
            return issues;
        }
        const content = ast.content || '';
        const lines = content.split('\n');
        // Validation patterns to look for
        const validationPatterns = [
            /validate|sanitize|escape|encode|trim|strip|clean|filter/,
            /test|match|search|indexOf|includes/,
            /parseInt|parseFloat|Number|String|Boolean/,
            /if\s*\(.*(typeof|instanceof|===|!==|>=|<=|>|<).*\)/,
            /try\s*{|catch\s*\(|finally/,
            /regex|RegExp/,
            /validator|joi|yup|class-validator|express-validator/,
        ];
        inputSources.forEach(source => {
            const lineNum = source.line;
            const contextStart = Math.max(0, lineNum - 10);
            const contextEnd = Math.min(lines.length, lineNum + 10);
            let hasValidation = false;
            // let validationLine = -1;
            for (let i = contextStart; i < contextEnd; i++) {
                const line = lines[i];
                if (validationPatterns.some(pattern => pattern.test(line))) {
                    hasValidation = true;
                    // validationLine = i + 1;
                    break;
                }
            }
            if (!hasValidation) {
                issues.push({
                    id: `missing-validation-${lineNum}`,
                    type: 'warning',
                    message: `Missing input validation for ${source.type} at line ${lineNum}`,
                    line: lineNum,
                    codeSnippet: source.code,
                    suggestion: `Add input validation, sanitization, or type checking before using ${source.type}. Consider using validation libraries or built-in methods.`,
                    confidence: 0.7,
                    tags: ['validation', 'input-security', source.type],
                });
            }
        });
        return issues;
    }
    checkInformationExposure(ast) {
        const issues = [];
        if (!ast || ast.type === 'error') {
            return issues;
        }
        const content = ast.content || '';
        const lines = content.split('\n');
        // Patterns that might expose sensitive information
        const exposurePatterns = [
            {
                pattern: /console\.(log|warn|error|debug)\(.*(password|secret|token|key|auth).*\)/i,
                type: 'sensitive-logging',
                severity: 'error',
            },
            {
                pattern: /throw\s+new\s+Error\(.*(password|secret|token|key).*\)/i,
                type: 'error-exposure',
                severity: 'error',
            },
            {
                pattern: /response\.(send|json|write)\(.*(exception|error|stack).*\)/i,
                type: 'error-stack-exposure',
                severity: 'critical',
            },
            { pattern: /debugger;/, type: 'debugger-statement', severity: 'warning' },
            {
                pattern: /\/\/\s*TODO:.*(password|secret|token)/i,
                type: 'todo-sensitive',
                severity: 'warning',
            },
        ];
        exposurePatterns.forEach(({ pattern, type, severity }) => {
            let match;
            while ((match = pattern.exec(content)) !== null) {
                const lineNum = this.getLineNumber(content, match.index);
                issues.push({
                    id: `info-exposure-${type}-${lineNum}`,
                    type: severity,
                    message: `Potential information exposure: ${type.replace('-', ' ')}`,
                    line: lineNum,
                    codeSnippet: lines[lineNum - 1]?.trim() || match[0],
                    suggestion: 'Remove or redact sensitive information from logs, errors, and comments.',
                    confidence: 0.8,
                    tags: ['information-exposure', 'logging', 'security'],
                });
            }
        });
        return issues;
    }
    detectLanguage(filePath) {
        const extension = filePath.split('.').pop()?.toLowerCase() || '';
        const languageMap = {
            js: 'javascript',
            ts: 'typescript',
            jsx: 'javascript',
            tsx: 'typescript',
            mjs: 'javascript',
            cjs: 'javascript',
            py: 'python',
            pyc: 'python',
            pyo: 'python',
            java: 'java',
            class: 'java',
            jar: 'java',
            cpp: 'c++',
            cc: 'c++',
            cxx: 'c++',
            c: 'c',
            h: 'c',
            hpp: 'c++',
            cs: 'csharp',
            go: 'go',
            rs: 'rust',
            rb: 'ruby',
            php: 'php',
            swift: 'swift',
            kt: 'kotlin',
            kts: 'kotlin',
            scala: 'scala',
            hs: 'haskell',
            lhs: 'haskell',
            lua: 'lua',
            pl: 'perl',
            pm: 'perl',
            sh: 'bash',
            bash: 'bash',
            zsh: 'bash',
            ps1: 'powershell',
            psm1: 'powershell',
            html: 'html',
            htm: 'html',
            css: 'css',
            scss: 'scss',
            sass: 'scss',
            less: 'css',
            sql: 'sql',
            json: 'json',
            yaml: 'yaml',
            yml: 'yaml',
            xml: 'xml',
            md: 'markdown',
            markdown: 'markdown',
            txt: 'text',
            text: 'text',
        };
        return languageMap[extension] || 'unknown';
    }
    determineProjectType(context) {
        if (context?.applicationContext?.projectType) {
            return context.applicationContext.projectType;
        }
        // Try to determine from file patterns
        if (context?.files) {
            const files = context.files;
            if (files.some(f => f.endsWith('package.json')))
                return 'Node.js';
            if (files.some(f => f.endsWith('pom.xml')))
                return 'Java/Maven';
            if (files.some(f => f.endsWith('build.gradle')))
                return 'Java/Gradle';
            if (files.some(f => f.endsWith('go.mod')))
                return 'Go';
            if (files.some(f => f.endsWith('Cargo.toml')))
                return 'Rust';
            if (files.some(f => f.endsWith('requirements.txt')))
                return 'Python';
            if (files.some(f => f.endsWith('Gemfile')))
                return 'Ruby';
            if (files.some(f => f.endsWith('composer.json')))
                return 'PHP';
            if (files.some(f => f.endsWith('Podfile')))
                return 'iOS';
            if (files.some(f => f.endsWith('.csproj')))
                return '.NET';
        }
        return 'General Application';
    }
    determineFileType(filePath) {
        if (filePath.includes('test') || filePath.includes('spec'))
            return 'Test';
        if (filePath.includes('config') || filePath.includes('Config'))
            return 'Configuration';
        if (filePath.includes('api') || filePath.includes('Api'))
            return 'API';
        if (filePath.includes('controller') || filePath.includes('Controller'))
            return 'Controller';
        if (filePath.includes('service') || filePath.includes('Service'))
            return 'Service';
        if (filePath.includes('model') || filePath.includes('Model'))
            return 'Model';
        if (filePath.includes('view') || filePath.includes('View'))
            return 'View';
        if (filePath.includes('util') || filePath.includes('Util'))
            return 'Utility';
        if (filePath.includes('middleware'))
            return 'Middleware';
        if (filePath.includes('route'))
            return 'Route';
        return 'Source Code';
    }
    estimateFilePurpose(content) {
        const lines = content.split('\n');
        if (lines.length <= 5)
            return 'Configuration or small utility';
        const hasRoutes = content.includes('app.get') ||
            content.includes('app.post') ||
            content.includes('@GetMapping') ||
            content.includes('@PostMapping');
        const hasDatabase = content.includes('query') ||
            content.includes('execute') ||
            content.includes('find') ||
            content.includes('select');
        const hasBusinessLogic = content.includes('function') ||
            content.includes('def ') ||
            content.includes('public ') ||
            content.includes('private ');
        if (hasRoutes)
            return 'API endpoint or route handler';
        if (hasDatabase)
            return 'Data access or repository';
        if (hasBusinessLogic)
            return 'Business logic or service';
        return 'General application code';
    }
    extractExistingSecurityIssues(content) {
        const issues = [];
        const lines = content.split('\n');
        // Look for security-related TODO/FIXME comments
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (line.includes('TODO') || line.includes('FIXME') || line.includes('HACK')) {
                const lowerLine = line.toLowerCase();
                if (lowerLine.includes('security') ||
                    lowerLine.includes('vuln') ||
                    lowerLine.includes('injection') ||
                    lowerLine.includes('xss') ||
                    lowerLine.includes('auth') ||
                    lowerLine.includes('password')) {
                    issues.push(`Line ${i + 1}: ${line.trim()}`);
                }
            }
        }
        return issues;
    }
    prioritizeIssues(issues) {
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
    generateSecuritySummary(issues) {
        const criticalCount = issues.filter(i => i.type === 'critical').length;
        const errorCount = issues.filter(i => i.type === 'error').length;
        const warningCount = issues.filter(i => i.type === 'warning').length;
        const suggestionCount = issues.filter(i => i.type === 'suggestion').length;
        const total = issues.length;
        if (total === 0) {
            return '✅ No security issues found. Code appears secure.';
        }
        if (criticalCount > 0) {
            return `🚨 Found ${criticalCount} critical security issue${criticalCount > 1 ? 's' : ''} requiring immediate attention. ${errorCount} error${errorCount > 1 ? 's' : ''} and ${warningCount} warning${warningCount > 1 ? 's' : ''} also found.`;
        }
        if (errorCount > 0) {
            return `⚠️ Found ${errorCount} security error${errorCount > 1 ? 's' : ''} that should be addressed soon. ${warningCount} warning${warningCount > 1 ? 's' : ''} also found.`;
        }
        return `🔍 Found ${total} security issue${total > 1 ? 's' : ''} (${warningCount} warning${warningCount > 1 ? 's' : ''}, ${suggestionCount} suggestion${suggestionCount > 1 ? 's' : ''}).`;
    }
    calculateSecurityMetrics(issues) {
        const criticalCount = issues.filter(i => i.type === 'critical').length;
        const errorCount = issues.filter(i => i.type === 'error').length;
        const warningCount = issues.filter(i => i.type === 'warning').length;
        const suggestionCount = issues.filter(i => i.type === 'suggestion').length;
        const total = issues.length;
        // Calculate security score (0-100)
        let securityScore = 100;
        securityScore -= criticalCount * 25;
        securityScore -= errorCount * 10;
        securityScore -= warningCount * 5;
        securityScore -= suggestionCount * 2;
        securityScore = Math.max(0, Math.min(100, securityScore));
        // Determine risk level
        let riskLevel = 'NONE';
        if (criticalCount > 0)
            riskLevel = 'CRITICAL';
        else if (errorCount > 0)
            riskLevel = 'HIGH';
        else if (warningCount > 0)
            riskLevel = 'MEDIUM';
        else if (suggestionCount > 0)
            riskLevel = 'LOW';
        // Calculate category breakdown
        const categories = {};
        issues.forEach(issue => {
            if (issue.tags) {
                issue.tags.forEach((tag) => {
                    if (tag !== 'security') {
                        categories[tag] = (categories[tag] || 0) + 1;
                    }
                });
            }
        });
        return {
            securityScore: Math.round(securityScore),
            criticalIssues: criticalCount,
            errorIssues: errorCount,
            warningIssues: warningCount,
            suggestionIssues: suggestionCount,
            totalIssues: total,
            riskLevel,
            categories,
            complianceScore: Math.round(securityScore * 0.9), // Simulated compliance score
            attackSurface: this.calculateAttackSurface(issues),
        };
    }
    calculateAttackSurface(issues) {
        const attackVectors = new Set();
        const severityCount = {
            critical: 0,
            error: 0,
            warning: 0,
            suggestion: 0,
        };
        issues.forEach(issue => {
            severityCount[issue.type] = (severityCount[issue.type] || 0) + 1;
            // Identify attack vectors from tags
            if (issue.tags) {
                issue.tags.forEach((tag) => {
                    if (tag.includes('injection') ||
                        tag.includes('xss') ||
                        tag.includes('traversal') ||
                        tag.includes('deserialization') ||
                        tag.includes('ssrf')) {
                        attackVectors.add(tag);
                    }
                });
            }
        });
        return {
            vectors: Array.from(attackVectors),
            vectorCount: attackVectors.size,
            severityBreakdown: severityCount,
            exposureScore: Math.min(100, attackVectors.size * 10 + severityCount.critical * 20 + severityCount.error * 10),
        };
    }
    generateSecurityInsights(issues) {
        const insights = [];
        const criticalCount = issues.filter(i => i.type === 'critical').length;
        const errorCount = issues.filter(i => i.type === 'error').length;
        if (criticalCount > 0) {
            insights.push(`🚨 ${criticalCount} critical security issue${criticalCount > 1 ? 's' : ''} need immediate attention`);
        }
        if (errorCount > 0) {
            insights.push(`⚠️ ${errorCount} security error${errorCount > 1 ? 's' : ''} should be addressed soon`);
        }
        // Analyze issue categories
        const categoryCount = {};
        issues.forEach(issue => {
            if (issue.tags) {
                issue.tags.forEach((tag) => {
                    if (tag !== 'security') {
                        categoryCount[tag] = (categoryCount[tag] || 0) + 1;
                    }
                });
            }
        });
        // Add insights for top categories
        const topCategories = Object.entries(categoryCount)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3);
        topCategories.forEach(([category, count]) => {
            insights.push(`🔍 ${count} ${category} issue${count > 1 ? 's' : ''} found`);
        });
        // Secret detection insights
        const secretIssues = issues.filter(i => i.tags?.includes('secret')).length;
        if (secretIssues > 0) {
            insights.push(`🔑 ${secretIssues} hardcoded secret${secretIssues > 1 ? 's' : ''} found - consider using environment variables or a secrets manager`);
        }
        // Injection insights
        const injectionIssues = issues.filter(i => i.tags?.includes('injection') ||
            i.tags?.includes('sql') ||
            i.tags?.includes('xss') ||
            i.tags?.includes('command-injection')).length;
        if (injectionIssues > 0) {
            insights.push(`💉 ${injectionIssues} injection vulnerability${injectionIssues > 1 ? 'ies' : ''} detected - implement input validation and output encoding`);
        }
        // Dependency insights
        const dependencyIssues = issues.filter(i => i.tags?.includes('dependency')).length;
        if (dependencyIssues > 0) {
            insights.push(`📦 ${dependencyIssues} dependency issue${dependencyIssues > 1 ? 's' : ''} found - review and update dependencies`);
        }
        if (issues.length > 15) {
            insights.push('📊 Consider addressing security issues in priority order, starting with critical vulnerabilities');
        }
        if (issues.length === 0) {
            insights.push('✅ Excellent! No security issues detected. Maintain this standard with regular security reviews.');
        }
        return insights.slice(0, 8); // Limit to 8 insights
    }
    // Call Gemini method from EnhancedBaseAgent
    async callGemini(prompt, systemInstruction) {
        return super.callGemini(prompt, systemInstruction);
    }
    parseEnhancedResponse(response) {
        return super.parseEnhancedResponse(response);
    }
}
exports.EnhancedSecurityAgent = EnhancedSecurityAgent;
//# sourceMappingURL=EnhancedSecurityAgent.js.map