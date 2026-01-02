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
exports.FileAnalyzer = void 0;
// src/services/FileAnalyzer.ts
const path = __importStar(require("path"));
const fs = __importStar(require("fs"));
const crypto = __importStar(require("crypto"));
class FileAnalyzer {
    languagePatterns;
    binaryExtensions;
    generatedFilePatterns;
    configFilePatterns;
    testFilePatterns;
    constructor() {
        this.languagePatterns = new Map();
        this.binaryExtensions = new Set([
            '.png',
            '.jpg',
            '.jpeg',
            '.gif',
            '.bmp',
            '.ico',
            '.svg',
            '.pdf',
            '.doc',
            '.docx',
            '.xls',
            '.xlsx',
            '.ppt',
            '.pptx',
            '.zip',
            '.tar',
            '.gz',
            '.rar',
            '.7z',
            '.exe',
            '.dll',
            '.so',
            '.dylib',
            '.mp3',
            '.mp4',
            '.wav',
            '.avi',
            '.mov',
        ]);
        this.generatedFilePatterns = [
            /\.min\.(js|css)$/,
            /\.bundle\.(js|css)$/,
            /-generated\./,
            /\.d\.ts$/,
            /\.map$/,
            /Thumbs\.db$/,
            /\.DS_Store$/,
        ];
        this.configFilePatterns = [
            /^package\.json$/,
            /^tsconfig\.json$/,
            /^webpack\.config\.(js|ts)$/,
            /^jest\.config\.(js|ts|json)$/,
            /^\.eslintrc(\.(js|json|yaml|yml))?$/,
            /^\.prettierrc(\.(js|json|yaml|yml))?$/,
            /^\.babelrc(\.js)?$/,
            /^dockerfile$/i,
            /^\.env(\..*)?$/,
            /^\.gitignore$/,
            /^\.npmrc$/,
            /^\.dockerignore$/,
        ];
        this.testFilePatterns = [
            /\.test\.(js|ts|jsx|tsx)$/,
            /\.spec\.(js|ts|jsx|tsx)$/,
            /test\.(js|ts|jsx|tsx)$/,
            /__tests__/,
            /__specs__/,
        ];
        this.initializeLanguagePatterns();
    }
    initializeLanguagePatterns() {
        const patterns = [
            {
                name: 'javascript',
                extensions: ['.js', '.jsx', '.mjs', '.cjs'],
                keywords: ['function', 'const', 'let', 'var', 'import', 'export', 'class'],
                commentStyle: {
                    singleLine: '//',
                    multiLineStart: '/*',
                    multiLineEnd: '*/',
                },
                patterns: {
                    function: /(function\s+\w+|const\s+\w+\s*=\s*\(|let\s+\w+\s*=\s*\(|var\s+\w+\s*=\s*\(|\w+\s*\([^)]*\)\s*=>)/,
                    class: /class\s+\w+/,
                    import: /import\s+.*from\s+|require\s*\(/,
                    comment: /\/\/|\/\*|\*\//,
                },
            },
            {
                name: 'typescript',
                extensions: ['.ts', '.tsx'],
                keywords: [
                    'function',
                    'const',
                    'let',
                    'var',
                    'import',
                    'export',
                    'class',
                    'interface',
                    'type',
                    'namespace',
                ],
                commentStyle: {
                    singleLine: '//',
                    multiLineStart: '/*',
                    multiLineEnd: '*/',
                },
                patterns: {
                    function: /(function\s+\w+|const\s+\w+\s*=\s*\(|let\s+\w+\s*=\s*\(|var\s+\w+\s*=\s*\(|\w+\s*\([^)]*\)\s*=>)/,
                    class: /class\s+\w+/,
                    import: /import\s+.*from\s+|require\s*\(/,
                    comment: /\/\/|\/\*|\*\//,
                },
            },
            {
                name: 'python',
                extensions: ['.py', '.pyw'],
                shebang: '#!/usr/bin/env python',
                keywords: ['def', 'class', 'import', 'from', 'lambda'],
                commentStyle: {
                    singleLine: '#',
                    multiLineStart: '"""',
                    multiLineEnd: '"""',
                },
                patterns: {
                    function: /def\s+\w+\s*\(/,
                    class: /class\s+\w+/,
                    import: /import\s+\w+|from\s+\w+\s+import/,
                    comment: /#|"""|'''/,
                },
            },
            {
                name: 'java',
                extensions: ['.java'],
                keywords: [
                    'class',
                    'interface',
                    'public',
                    'private',
                    'protected',
                    'static',
                    'void',
                    'import',
                ],
                commentStyle: {
                    singleLine: '//',
                    multiLineStart: '/*',
                    multiLineEnd: '*/',
                },
                patterns: {
                    function: /(public|private|protected|static|\s)+\s+\w+\s+\w+\s*\([^)]*\)\s*\{/,
                    class: /class\s+\w+/,
                    import: /import\s+[\w.]+;/,
                    comment: /\/\/|\/\*|\*\//,
                },
            },
            {
                name: 'html',
                extensions: ['.html', '.htm'],
                keywords: ['<!DOCTYPE', '<html', '<head', '<body', '<div', '<script', '<style'],
                commentStyle: {
                    singleLine: '<!--',
                    multiLineStart: '<!--',
                    multiLineEnd: '-->',
                },
                patterns: {
                    function: /<\w+\s+[^>]*>/,
                    class: /class\s*=\s*["'][^"']*["']/,
                    import: /(src|href)\s*=\s*["'][^"']*["']/,
                    comment: /<!--|-->/,
                },
            },
            {
                name: 'css',
                extensions: ['.css', '.scss', '.sass', '.less'],
                keywords: ['@import', '@media', '@keyframes', '@font-face'],
                commentStyle: {
                    singleLine: '/*',
                    multiLineStart: '/*',
                    multiLineEnd: '*/',
                },
                patterns: {
                    function: /@\w+\s+\w+|\.\w+\s*\{/,
                    class: /\.\w+/,
                    import: /@import/,
                    comment: /\/\*|\*\//,
                },
            },
            {
                name: 'json',
                extensions: ['.json'],
                keywords: ['{', '}', '[', ']', '"'],
                commentStyle: {
                    singleLine: '//',
                    multiLineStart: '/*',
                    multiLineEnd: '*/',
                },
                patterns: {
                    function: /"[\w]+"\s*:/,
                    class: /"@type"\s*:\s*"[\w]+"/,
                    import: /"dependencies"|"devDependencies"/,
                    comment: /\/\/|\/\*|\*/,
                },
            },
            {
                name: 'markdown',
                extensions: ['.md', '.markdown'],
                keywords: ['# ', '## ', '### ', '- ', '```', '> '],
                commentStyle: {
                    singleLine: '<!--',
                    multiLineStart: '<!--',
                    multiLineEnd: '-->',
                },
                patterns: {
                    function: /^#{1,6}\s+\w+/,
                    class: /`{3}\w+/,
                    import: /\[.*\]\(.*\)/,
                    comment: /<!--|-->/,
                },
            },
            {
                name: 'yaml',
                extensions: ['.yaml', '.yml'],
                keywords: ['---', ':', '- ', '#'],
                commentStyle: {
                    singleLine: '#',
                },
                patterns: {
                    function: /^\w+:/,
                    class: /^[\w-]+:/,
                    import: /^imports:/,
                    comment: /#/,
                },
            },
            {
                name: 'xml',
                extensions: ['.xml'],
                keywords: ['<?xml', '<', '>', '</', '/>'],
                commentStyle: {
                    singleLine: '<!--',
                    multiLineStart: '<!--',
                    multiLineEnd: '-->',
                },
                patterns: {
                    function: /<\w+/,
                    class: /class\s*=\s*["'][^"']*["']/,
                    import: /<!DOCTYPE/,
                    comment: /<!--|-->/,
                },
            },
        ];
        for (const pattern of patterns) {
            for (const ext of pattern.extensions) {
                this.languagePatterns.set(ext, pattern);
            }
        }
    }
    async analyzeFile(filePath) {
        try {
            const stats = await fs.promises.stat(filePath);
            const content = await fs.promises.readFile(filePath, 'utf-8');
            return await this.analyzeFileContent(filePath, content, stats);
        }
        catch (error) {
            // If we can't read as text, it might be binary
            const fileName = path.basename(filePath);
            const fileExtension = path.extname(filePath).toLowerCase();
            return {
                filePath,
                fileName,
                fileExtension,
                language: this.detectLanguage(filePath, ''),
                lines: 0,
                size: (await fs.promises.stat(filePath)).size,
                encoding: 'binary',
                lastModified: new Date(),
                complexity: 0,
                hasTests: false,
                hasDependencies: false,
                isConfig: this.isConfigFile(fileName),
                isBinary: true,
                isGenerated: this.isGeneratedFile(fileName),
                metrics: {
                    commentDensity: 0,
                    functionCount: 0,
                    classCount: 0,
                    importCount: 0,
                    averageLineLength: 0,
                    maxLineLength: 0,
                },
                issues: [
                    {
                        type: 'info',
                        message: 'Binary file - skipping detailed analysis',
                    },
                ],
            };
        }
    }
    async analyzeFileContent(filePath, content, stats) {
        const fileName = path.basename(filePath);
        const fileExtension = path.extname(filePath).toLowerCase();
        const lines = content.split('\n');
        if (!stats) {
            stats = await fs.promises.stat(filePath);
        }
        const language = this.detectLanguage(filePath, content);
        const languagePattern = this.languagePatterns.get(fileExtension);
        const metrics = await this.calculateMetrics(content, languagePattern);
        const issues = this.detectFileIssues(filePath, content, language);
        return {
            filePath,
            fileName,
            fileExtension,
            language,
            lines: lines.length,
            size: stats.size,
            encoding: this.detectEncoding(content),
            lastModified: stats.mtime,
            complexity: this.calculateComplexity(content),
            hasTests: this.isTestFile(filePath),
            hasDependencies: this.hasDependencies(content, language),
            isConfig: this.isConfigFile(fileName),
            isBinary: this.isBinaryContent(content),
            isGenerated: this.isGeneratedFile(fileName),
            metrics,
            issues,
        };
    }
    detectLanguage(filePath, content) {
        const fileExtension = path.extname(filePath).toLowerCase();
        const fileName = path.basename(filePath);
        // Check if we have a pattern for this extension
        if (this.languagePatterns.has(fileExtension)) {
            return this.languagePatterns.get(fileExtension).name;
        }
        // Check for shebang
        if (content.trim().startsWith('#!')) {
            const firstLine = content.split('\n')[0];
            if (firstLine.includes('python'))
                return 'python';
            if (firstLine.includes('bash'))
                return 'bash';
            if (firstLine.includes('sh'))
                return 'shell';
        }
        // Check by file name patterns
        if (fileName === 'Dockerfile' || fileName.endsWith('.dockerfile')) {
            return 'dockerfile';
        }
        if (fileName === 'Makefile' || fileName === 'makefile') {
            return 'makefile';
        }
        if (fileName === '.gitignore') {
            return 'gitignore';
        }
        if (fileName === '.env' || fileName.startsWith('.env.')) {
            return 'env';
        }
        // Try to detect by content patterns
        const contentLanguage = this.detectLanguageFromContent(content);
        if (contentLanguage) {
            return contentLanguage;
        }
        return 'unknown';
    }
    detectLanguageFromContent(content) {
        // Use languagePatterns to detect by content
        for (const pattern of this.languagePatterns.values()) {
            // Check for keywords
            let keywordCount = 0;
            for (const keyword of pattern.keywords) {
                if (content.includes(keyword)) {
                    keywordCount++;
                }
            }
            // If we found enough keywords, return this language
            if (keywordCount >= 2) {
                return pattern.name;
            }
            // Check patterns
            if (pattern.patterns.function.test(content) ||
                pattern.patterns.class.test(content) ||
                pattern.patterns.import.test(content)) {
                return pattern.name;
            }
        }
        return null;
    }
    async calculateMetrics(content, languagePattern) {
        const lines = content.split('\n');
        const totalLines = lines.length;
        let commentLines = 0;
        let functionCount = 0;
        let classCount = 0;
        let importCount = 0;
        let totalLineLength = 0;
        let maxLineLength = 0;
        for (const line of lines) {
            const trimmedLine = line.trim();
            totalLineLength += line.length;
            maxLineLength = Math.max(maxLineLength, line.length);
            // Count comments
            if (languagePattern) {
                if (languagePattern.commentStyle.singleLine &&
                    trimmedLine.startsWith(languagePattern.commentStyle.singleLine)) {
                    commentLines++;
                }
                // Check for multi-line comments that start and end on same line
                if (languagePattern.commentStyle.multiLineStart &&
                    languagePattern.commentStyle.multiLineEnd &&
                    trimmedLine.includes(languagePattern.commentStyle.multiLineStart) &&
                    trimmedLine.includes(languagePattern.commentStyle.multiLineEnd)) {
                    commentLines++;
                }
            }
            // Count functions, classes, imports based on language
            if (languagePattern) {
                if (languagePattern.patterns.function.test(trimmedLine)) {
                    functionCount++;
                }
                if (languagePattern.patterns.class.test(trimmedLine)) {
                    classCount++;
                }
                if (languagePattern.patterns.import.test(trimmedLine)) {
                    importCount++;
                }
            }
        }
        return {
            commentDensity: totalLines > 0 ? commentLines / totalLines : 0,
            functionCount,
            classCount,
            importCount,
            averageLineLength: totalLines > 0 ? totalLineLength / totalLines : 0,
            maxLineLength,
        };
    }
    calculateComplexity(content) {
        const lines = content.split('\n');
        let complexity = 1; // Base complexity
        // Simple complexity calculation based on control structures
        const controlPatterns = [
            /\b(if|else\s+if|else)\b/,
            /\b(for|while|do)\b/,
            /\b(switch|case|default)\b/,
            /\b(try|catch|finally|throw)\b/,
            /\b(return|break|continue)\b/,
            /(\?\s*:|&&|\|\|)/,
            /(\+\+|\-\-)/,
            /(\+=|\-=|\*=|\/=|%=)/,
        ];
        for (const line of lines) {
            for (const pattern of controlPatterns) {
                const matches = line.match(pattern);
                if (matches) {
                    complexity += matches.length * 0.1;
                }
            }
        }
        // Account for file size
        complexity += Math.log(lines.length + 1) * 0.5;
        // Normalize to 0-10 scale
        return Math.min(complexity, 10);
    }
    detectEncoding(content) {
        // Simple encoding detection
        const buffer = Buffer.from(content, 'utf-8');
        // Check for UTF-8 BOM
        if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
            return 'utf-8-bom';
        }
        // Check for UTF-16 BOM
        if (buffer.length >= 2) {
            if (buffer[0] === 0xfe && buffer[1] === 0xff) {
                return 'utf-16be';
            }
            if (buffer[0] === 0xff && buffer[1] === 0xfe) {
                return 'utf-16le';
            }
        }
        // Try to detect non-ASCII characters
        const hasNonAscii = /[^\x00-\x7F]/.test(content);
        return hasNonAscii ? 'utf-8' : 'ascii';
    }
    isBinaryContent(content) {
        // Check if content contains null bytes or too many non-printable characters
        if (content.includes('\x00')) {
            return true;
        }
        const printableChars = content.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
        const printableRatio = printableChars.length / content.length;
        return printableRatio < 0.8;
    }
    async isBinaryFile(filePath) {
        const fileExtension = path.extname(filePath).toLowerCase();
        // Check by extension first
        if (this.binaryExtensions.has(fileExtension)) {
            return true;
        }
        // Check by content
        try {
            const buffer = await fs.promises.readFile(filePath, { encoding: null });
            const sample = buffer.slice(0, 1024);
            // Check for null bytes in first 1024 bytes
            if (sample.includes(0)) {
                return true;
            }
            // Count printable characters
            let printableCount = 0;
            for (let i = 0; i < sample.length; i++) {
                const byte = sample[i];
                if ((byte >= 32 && byte <= 126) || byte === 9 || byte === 10 || byte === 13) {
                    printableCount++;
                }
            }
            const printableRatio = printableCount / sample.length;
            return printableRatio < 0.8;
        }
        catch {
            return true; // If we can't read, assume binary
        }
    }
    isGeneratedFile(fileName) {
        return this.generatedFilePatterns.some(pattern => pattern.test(fileName));
    }
    isConfigFile(fileName) {
        return this.configFilePatterns.some(pattern => pattern.test(fileName));
    }
    isTestFile(filePath) {
        const fileName = path.basename(filePath);
        return (this.testFilePatterns.some(pattern => pattern.test(fileName)) ||
            filePath.includes('/__tests__/') ||
            filePath.includes('\\__tests__\\') ||
            filePath.includes('/test/') ||
            filePath.includes('\\test\\'));
    }
    hasDependencies(content, language) {
        switch (language) {
            case 'javascript':
            case 'typescript':
                return (content.includes('require(') ||
                    content.includes('import ') ||
                    content.includes('from ') ||
                    content.includes('"dependencies"') ||
                    content.includes('"devDependencies"'));
            case 'python':
                return (content.includes('import ') ||
                    content.includes('from ') ||
                    content.includes('requirements.txt'));
            case 'java':
                return (content.includes('import ') || content.includes('package ') || content.includes('pom.xml'));
            default:
                return content.includes('import ') || content.includes('require');
        }
    }
    detectFileIssues(filePath, content, language) {
        const issues = [];
        const lines = content.split('\n');
        // Check for very long files
        if (lines.length > 1000) {
            issues.push({
                type: 'warning',
                message: `File is very large (${lines.length} lines)`,
                suggestion: 'Consider breaking this file into smaller, more focused files.',
            });
        }
        // Check for trailing whitespace
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].endsWith(' ') || lines[i].endsWith('\t')) {
                issues.push({
                    type: 'warning',
                    message: 'Trailing whitespace',
                    line: i + 1,
                    suggestion: 'Remove trailing spaces or tabs.',
                });
                break; // Only report once per file
            }
        }
        // Check for mixed tabs and spaces
        const hasTabs = content.includes('\t');
        const hasSpaces = content.includes('  ');
        if (hasTabs && hasSpaces) {
            issues.push({
                type: 'warning',
                message: 'Mixed tabs and spaces',
                suggestion: 'Use consistent indentation (preferably spaces).',
            });
        }
        // Check for inconsistent line endings
        const hasCRLF = content.includes('\r\n');
        const hasLF = content.includes('\n') && !content.includes('\r\n');
        if (hasCRLF && hasLF) {
            issues.push({
                type: 'warning',
                message: 'Inconsistent line endings',
                suggestion: 'Use consistent line endings (preferably LF for Unix/Linux).',
            });
        }
        // Check for missing newline at end of file
        if (content.length > 0 && !content.endsWith('\n')) {
            issues.push({
                type: 'warning',
                message: 'Missing newline at end of file',
                suggestion: 'Add a newline at the end of the file.',
            });
        }
        // Check for BOM (Byte Order Mark)
        if (content.charCodeAt(0) === 0xfeff) {
            issues.push({
                type: 'warning',
                message: 'File starts with UTF-8 BOM',
                suggestion: 'Remove the BOM as it can cause issues with some tools.',
            });
        }
        // Check for very long lines
        for (let i = 0; i < lines.length; i++) {
            if (lines[i].length > 200) {
                issues.push({
                    type: 'warning',
                    message: `Line ${i + 1} is very long (${lines[i].length} characters)`,
                    line: i + 1,
                    suggestion: 'Break the line into multiple lines for better readability.',
                });
                break; // Only report once
            }
        }
        // Language-specific checks
        if (language === 'javascript' || language === 'typescript') {
            // Check for console.log statements
            for (let i = 0; i < lines.length; i++) {
                if (lines[i].includes('console.log') || lines[i].includes('console.error')) {
                    issues.push({
                        type: 'warning',
                        message: 'Console statement in code',
                        line: i + 1,
                        suggestion: 'Remove debug statements before committing or use proper logging.',
                    });
                    break; // Only report once
                }
            }
            // Check for eval()
            if (content.includes('eval(')) {
                issues.push({
                    type: 'error',
                    message: 'eval() function detected',
                    suggestion: 'Avoid using eval() as it can lead to security vulnerabilities.',
                });
            }
        }
        if (language === 'python') {
            // Check for print statements in non-test files
            if (!this.isTestFile(filePath) && content.includes('print(')) {
                issues.push({
                    type: 'warning',
                    message: 'print() statement in non-test file',
                    suggestion: 'Use proper logging instead of print() statements.',
                });
            }
        }
        return issues;
    }
    async getFileHash(filePath) {
        const content = await fs.promises.readFile(filePath);
        return crypto.createHash('sha256').update(content).digest('hex');
    }
    async isValidFile(filePath) {
        try {
            const stats = await fs.promises.stat(filePath);
            // Check if it's a file (not directory)
            if (!stats.isFile()) {
                return false;
            }
            // Check file size (skip very large files)
            const maxSize = 10 * 1024 * 1024; // 10MB
            if (stats.size > maxSize) {
                return false;
            }
            // Check if it's a binary file
            const isBinary = await this.isBinaryFile(filePath);
            if (isBinary) {
                return false;
            }
            return true;
        }
        catch {
            return false;
        }
    }
    async readFileSafely(filePath, maxSize = 10 * 1024 * 1024) {
        try {
            const stats = await fs.promises.stat(filePath);
            if (!stats.isFile() || stats.size > maxSize) {
                return null;
            }
            const isBinary = await this.isBinaryFile(filePath);
            if (isBinary) {
                return null;
            }
            return await fs.promises.readFile(filePath, 'utf-8');
        }
        catch {
            return null;
        }
    }
    // Public API methods
    getLanguagePattern(language) {
        for (const pattern of this.languagePatterns.values()) {
            if (pattern.name === language) {
                return pattern;
            }
        }
        return undefined;
    }
    getAllSupportedLanguages() {
        const languages = new Set();
        for (const pattern of this.languagePatterns.values()) {
            languages.add(pattern.name);
        }
        return Array.from(languages);
    }
    getExtensionsForLanguage(language) {
        const extensions = [];
        for (const [ext, pattern] of this.languagePatterns.entries()) {
            if (pattern.name === language) {
                extensions.push(ext);
            }
        }
        return extensions;
    }
    isSupportedLanguage(language) {
        return this.getAllSupportedLanguages().includes(language);
    }
    getBinaryExtensions() {
        return Array.from(this.binaryExtensions);
    }
    isBinaryExtension(extension) {
        return this.binaryExtensions.has(extension.toLowerCase());
    }
    getConfigFilePatterns() {
        return [...this.configFilePatterns];
    }
    getTestFilePatterns() {
        return [...this.testFilePatterns];
    }
    getGeneratedFilePatterns() {
        return [...this.generatedFilePatterns];
    }
    async getFileSummary(filePath) {
        const result = await this.analyzeFile(filePath);
        return {
            language: result.language,
            lines: result.lines,
            size: result.size,
            complexity: result.complexity,
            issues: result.issues.length,
        };
    }
}
exports.FileAnalyzer = FileAnalyzer;
//# sourceMappingURL=FileAnalyzer.js.map