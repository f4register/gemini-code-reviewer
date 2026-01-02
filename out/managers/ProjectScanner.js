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
exports.ProjectScanner = void 0;
// src/managers/ProjectScanner.ts
const vscode = __importStar(require("vscode"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const glob_1 = require("glob");
class ProjectScanner {
    workspaceRoot;
    defaultIncludePatterns;
    defaultExcludePatterns;
    languageExtensions;
    testFilePatterns;
    configFilePatterns;
    constructor() {
        this.workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        this.defaultIncludePatterns = [
            '**/*.js',
            '**/*.ts',
            '**/*.jsx',
            '**/*.tsx',
            '**/*.py',
            '**/*.java',
            '**/*.cpp',
            '**/*.c',
            '**/*.cs',
            '**/*.go',
            '**/*.rs',
            '**/*.rb',
            '**/*.php',
            '**/*.swift',
            '**/*.kt',
            '**/*.scala',
            '**/*.hs',
            '**/*.lua',
            '**/*.pl',
            '**/*.r',
            '**/*.sh',
            '**/*.sql',
            '**/*.json',
            '**/*.yaml',
            '**/*.yml',
            '**/*.xml',
            '**/*.html',
            '**/*.htm',
            '**/*.css',
            '**/*.scss',
            '**/*.less',
            '**/*.md',
            '**/*.txt',
        ];
        this.defaultExcludePatterns = [
            '**/node_modules/**',
            '**/bower_components/**',
            '**/.git/**',
            '**/.svn/**',
            '**/.hg/**',
            '**/CVS/**',
            '**/.DS_Store/**',
            '**/dist/**',
            '**/build/**',
            '**/out/**',
            '**/target/**',
            '**/*.min.js',
            '**/*.min.css',
            '**/*.map',
            '**/.vscode/**',
            '**/.idea/**',
            '**/.vs/**',
            '**/coverage/**',
            '**/__pycache__/**',
            '**/*.pyc',
            '**/*.pyo',
            '**/*.pyd',
            '**/.pytest_cache/**',
            '**/.mypy_cache/**',
        ];
        this.languageExtensions = new Map([
            ['javascript', ['.js', '.jsx']],
            ['typescript', ['.ts', '.tsx']],
            ['python', ['.py', '.pyw']],
            ['java', ['.java']],
            ['cpp', ['.cpp', '.cc', '.cxx', '.h', '.hpp', '.hxx']],
            ['c', ['.c', '.h']],
            ['csharp', ['.cs']],
            ['go', ['.go']],
            ['rust', ['.rs']],
            ['ruby', ['.rb']],
            ['php', ['.php']],
            ['swift', ['.swift']],
            ['kotlin', ['.kt', '.kts']],
            ['scala', ['.scala']],
            ['haskell', ['.hs']],
            ['lua', ['.lua']],
            ['perl', ['.pl', '.pm']],
            ['r', ['.r', '.R']],
            ['shell', ['.sh', '.bash', '.zsh']],
            ['sql', ['.sql']],
            ['json', ['.json']],
            ['yaml', ['.yaml', '.yml']],
            ['xml', ['.xml']],
            ['html', ['.html', '.htm']],
            ['css', ['.css']],
            ['scss', ['.scss']],
            ['less', ['.less']],
            ['markdown', ['.md', '.markdown']],
            ['text', ['.txt']],
        ]);
        this.testFilePatterns = [
            /\.test\./i,
            /\.spec\./i,
            /_test\./i,
            /_spec\./i,
            /Test\./,
            /Spec\./,
            /\/test\//i,
            /\/spec\//i,
            /\/__tests__\//,
            /\/__specs__\//,
        ];
        this.configFilePatterns = [
            'package.json',
            'package-lock.json',
            'yarn.lock',
            'tsconfig.json',
            'webpack.config',
            'dockerfile',
            '.env',
            '.gitignore',
            'Makefile',
            'CMakeLists.txt',
            'pom.xml',
            'build.gradle',
            'gradle.properties',
            'settings.gradle',
            'Cargo.toml',
            'Cargo.lock',
            'requirements.txt',
            'setup.py',
            'pyproject.toml',
            'go.mod',
            'go.sum',
            'composer.json',
            'composer.lock',
            'Gemfile',
            'Gemfile.lock',
            '.eslintrc',
            '.prettierrc',
            '.babelrc',
            'webpack.config',
            'rollup.config',
            'vite.config',
            'jest.config',
            'karma.conf',
            '.travis.yml',
            'azure-pipelines.yml',
            'github-workflows',
            '.github/workflows',
            'docker-compose.yml',
        ];
    }
    async scanProject(options) {
        const startTime = Date.now();
        const stats = {
            totalFiles: 0,
            totalSize: 0,
            scannedFiles: 0,
            skippedFiles: 0,
            erroredFiles: 0,
            languages: {},
            scanDuration: 0,
            averageFileSize: 0,
        };
        const errors = [];
        const files = [];
        if (!this.workspaceRoot) {
            throw new Error('No workspace folder open. Please open a folder in VS Code.');
        }
        try {
            // Get configuration
            const config = vscode.workspace.getConfiguration('geminiReviewer');
            const maxFileSize = options?.maxFileSize || config.get('maxFileSize') || 1024 * 1024; // 1MB default
            const includePatterns = options?.includePatterns || config.get('includePatterns') || this.defaultIncludePatterns;
            const excludePatterns = options?.excludePatterns || config.get('excludePatterns') || this.defaultExcludePatterns;
            const followSymlinks = options?.followSymlinks ?? false;
            const scanDepth = options?.scanDepth ?? 10;
            const includeHidden = options?.includeHidden ?? false;
            // Read .gitignore if exists and respectGitignore is true
            const gitignorePatterns = await this.getGitignorePatterns();
            if (gitignorePatterns.length > 0) {
                excludePatterns.push(...gitignorePatterns);
            }
            // Get all files matching patterns
            const allFiles = await this.findFiles(includePatterns, excludePatterns, followSymlinks, scanDepth, includeHidden);
            stats.totalFiles = allFiles.length;
            // Process files in batches
            const batchSize = 50;
            for (let i = 0; i < allFiles.length; i += batchSize) {
                const batch = allFiles.slice(i, i + batchSize);
                const batchPromises = batch.map(filePath => this.processFile(filePath, maxFileSize).catch(error => {
                    stats.erroredFiles++;
                    errors.push({
                        filePath,
                        error: error.message,
                        timestamp: new Date(),
                    });
                    return null;
                }));
                const batchResults = await Promise.all(batchPromises);
                for (const result of batchResults) {
                    if (result) {
                        files.push(result);
                        stats.scannedFiles++;
                        stats.totalSize += result.size;
                        // Update language statistics
                        if (result.language) {
                            stats.languages[result.language] = (stats.languages[result.language] || 0) + 1;
                        }
                    }
                    else {
                        stats.skippedFiles++;
                    }
                }
                // Report progress
                const progress = (((i + batch.length) / allFiles.length) * 100).toFixed(1);
                vscode.window.setStatusBarMessage(`Scanning project... ${progress}% complete`, 1000);
            }
            // Calculate statistics
            stats.scanDuration = Date.now() - startTime;
            stats.averageFileSize =
                stats.scannedFiles > 0 ? Math.round(stats.totalSize / stats.scannedFiles) : 0;
            vscode.window.setStatusBarMessage(`Project scan complete: ${stats.scannedFiles} files scanned`, 3000);
            return { files, stats, errors };
        }
        catch (error) {
            throw new Error(`Project scan failed: ${error.message}`);
        }
    }
    async scanFile(filePath, options) {
        const maxFileSize = options?.maxFileSize ||
            vscode.workspace.getConfiguration('geminiReviewer').get('maxFileSize') ||
            1024 * 1024;
        return this.processFile(filePath, maxFileSize);
    }
    async scanFiles(filePaths, options) {
        const startTime = Date.now();
        const stats = {
            totalFiles: filePaths.length,
            totalSize: 0,
            scannedFiles: 0,
            skippedFiles: 0,
            erroredFiles: 0,
            languages: {},
            scanDuration: 0,
            averageFileSize: 0,
        };
        const errors = [];
        const files = [];
        const maxFileSize = options?.maxFileSize ||
            vscode.workspace.getConfiguration('geminiReviewer').get('maxFileSize') ||
            1024 * 1024;
        // Process files in batches
        const batchSize = 20;
        for (let i = 0; i < filePaths.length; i += batchSize) {
            const batch = filePaths.slice(i, i + batchSize);
            const batchPromises = batch.map(filePath => this.processFile(filePath, maxFileSize).catch(error => {
                stats.erroredFiles++;
                errors.push({
                    filePath,
                    error: error.message,
                    timestamp: new Date(),
                });
                return null;
            }));
            const batchResults = await Promise.all(batchPromises);
            for (const result of batchResults) {
                if (result) {
                    files.push(result);
                    stats.scannedFiles++;
                    stats.totalSize += result.size;
                    if (result.language) {
                        stats.languages[result.language] = (stats.languages[result.language] || 0) + 1;
                    }
                }
                else {
                    stats.skippedFiles++;
                }
            }
        }
        stats.scanDuration = Date.now() - startTime;
        stats.averageFileSize =
            stats.scannedFiles > 0 ? Math.round(stats.totalSize / stats.scannedFiles) : 0;
        return { files, stats, errors };
    }
    async findFiles(includePatterns, excludePatterns, followSymlinks, scanDepth, includeHidden) {
        if (!this.workspaceRoot) {
            return [];
        }
        const allFiles = [];
        for (const pattern of includePatterns) {
            try {
                const matches = await (0, glob_1.glob)(pattern, {
                    cwd: this.workspaceRoot,
                    ignore: excludePatterns,
                    nodir: true,
                    absolute: true,
                    follow: followSymlinks,
                    dot: includeHidden,
                    maxDepth: scanDepth,
                });
                allFiles.push(...matches);
            }
            catch (error) {
                console.warn(`Failed to process pattern ${pattern}:`, error);
            }
        }
        // Remove duplicates and sort
        return [...new Set(allFiles)].sort();
    }
    async processFile(filePath, maxFileSize) {
        try {
            const stats = await fs.promises.stat(filePath);
            // Check file size
            if (stats.size > maxFileSize) {
                throw new Error(`File too large: ${stats.size} bytes (max: ${maxFileSize} bytes)`);
            }
            // Skip directories
            if (stats.isDirectory()) {
                throw new Error('Is a directory');
            }
            // Skip symlinks if not following
            if (stats.isSymbolicLink()) {
                throw new Error('Is a symbolic link');
            }
            // Get relative path
            const relativePath = this.workspaceRoot
                ? path.relative(this.workspaceRoot, filePath)
                : filePath;
            // Detect language
            const language = this.detectLanguage(filePath);
            // Check if it's a test file
            const isTestFile = this.isTestFile(filePath, relativePath);
            // Check if it's a config file
            const isConfigFile = this.isConfigFile(filePath, relativePath);
            // Check if it's binary
            const isBinary = await this.isBinaryFile(filePath);
            // Calculate checksum for caching
            const checksum = await this.calculateChecksum(filePath);
            return {
                path: filePath,
                relativePath,
                size: stats.size,
                modified: stats.mtime,
                language,
                isBinary,
                isTestFile,
                isConfigFile,
                checksum,
            };
        }
        catch (error) {
            throw new Error(`Failed to process file ${filePath}: ${error.message}`);
        }
    }
    detectLanguage(filePath) {
        const extension = path.extname(filePath).toLowerCase();
        for (const [language, extensions] of this.languageExtensions.entries()) {
            if (extensions.includes(extension)) {
                return language;
            }
        }
        // Special cases
        const fileName = path.basename(filePath).toLowerCase();
        if (fileName === 'dockerfile' || fileName.endsWith('.dockerfile')) {
            return 'dockerfile';
        }
        if (fileName === 'makefile' || fileName === 'gnumakefile') {
            return 'makefile';
        }
        if (fileName === 'cmakelists.txt') {
            return 'cmake';
        }
        return undefined;
    }
    isTestFile(filePath, relativePath) {
        const fileName = path.basename(filePath);
        const dirName = path.dirname(relativePath);
        // Check file name patterns
        const fileNameMatch = this.testFilePatterns.some(pattern => pattern.test(fileName) || pattern.test(relativePath));
        // Check directory patterns
        const dirMatch = dirName.includes('test') ||
            dirName.includes('spec') ||
            dirName.includes('__tests__') ||
            dirName.includes('__specs__');
        return fileNameMatch || dirMatch;
    }
    isConfigFile(filePath, relativePath) {
        const fileName = path.basename(filePath).toLowerCase();
        const dirName = path.dirname(relativePath).toLowerCase();
        // Check exact file names
        for (const configFile of this.configFilePatterns) {
            const configFileLower = configFile.toLowerCase();
            if (fileName === configFileLower ||
                fileName.startsWith(configFileLower + '.') ||
                dirName.includes(configFileLower)) {
                return true;
            }
        }
        // Check patterns
        if (fileName.startsWith('.') && fileName.includes('rc')) {
            return true; // .eslintrc, .prettierrc, etc.
        }
        if (fileName.includes('config') || fileName.includes('conf')) {
            return true;
        }
        return false;
    }
    async isBinaryFile(filePath) {
        try {
            const buffer = Buffer.alloc(1024);
            const fd = await fs.promises.open(filePath, 'r');
            const { bytesRead } = await fd.read(buffer, 0, 1024, 0);
            await fd.close();
            // Check for null bytes and control characters
            let nullBytes = 0;
            let controlChars = 0;
            for (let i = 0; i < bytesRead; i++) {
                const byte = buffer[i];
                if (byte === 0)
                    nullBytes++;
                if (byte < 32 && byte !== 9 && byte !== 10 && byte !== 13) {
                    controlChars++;
                }
            }
            // If more than 10% are null bytes or control characters, it's likely binary
            return nullBytes / bytesRead > 0.1 || controlChars / bytesRead > 0.3;
        }
        catch (error) {
            console.warn(`Failed to check if file is binary: ${filePath}`, error);
            return false;
        }
    }
    async calculateChecksum(filePath) {
        try {
            const crypto = require('crypto'); // await import('crypto');
            const hash = crypto.createHash('md5');
            const stream = fs.createReadStream(filePath);
            return new Promise((resolve, reject) => {
                stream.on('data', data => hash.update(data));
                stream.on('end', () => resolve(hash.digest('hex')));
                stream.on('error', reject);
            });
        }
        catch (error) {
            console.warn(`Failed to calculate checksum for ${filePath}:`, error);
            return '';
        }
    }
    async getGitignorePatterns() {
        if (!this.workspaceRoot) {
            return [];
        }
        const gitignorePath = path.join(this.workspaceRoot, '.gitignore');
        try {
            const content = await fs.promises.readFile(gitignorePath, 'utf-8');
            const patterns = content
                .split('\n')
                .map(line => line.trim())
                .filter(line => line && !line.startsWith('#'))
                .map(pattern => `**/${pattern}/**`);
            return patterns;
        }
        catch (error) {
            // .gitignore doesn't exist or can't be read
            return [];
        }
    }
    async getFileContent(filePath) {
        try {
            const content = await fs.promises.readFile(filePath, 'utf-8');
            return content;
        }
        catch (error) {
            throw new Error(`Failed to read file ${filePath}: ${error.message}`);
        }
    }
    async getFileLines(filePath) {
        try {
            const content = await this.getFileContent(filePath);
            return content.split('\n');
        }
        catch (error) {
            console.warn(`Failed to get lines for ${filePath}:`, error);
            return [];
        }
    }
    async estimateComplexity(filePath) {
        try {
            const content = await this.getFileContent(filePath);
            const language = this.detectLanguage(filePath);
            if (!language) {
                return 1; // Default complexity for unknown languages
            }
            // Simple complexity estimation based on lines and patterns
            const lines = content.split('\n');
            let complexity = 1;
            // Different complexity estimation for different languages
            switch (language) {
                case 'javascript':
                case 'typescript':
                case 'java':
                case 'csharp':
                    // Count control structures
                    const controlPatterns = [
                        /if\s*\(/,
                        /else\s*if/,
                        /for\s*\(/,
                        /while\s*\(/,
                        /switch\s*\(/,
                        /try\s*\{/,
                        /catch\s*\(/,
                        /throw\s+/,
                        /return\s+/,
                    ];
                    controlPatterns.forEach(pattern => {
                        const matches = content.match(new RegExp(pattern.source, 'g'));
                        if (matches)
                            complexity += matches.length * 0.5;
                    });
                    break;
                case 'python':
                    const pythonPatterns = [
                        /if\s+/,
                        /elif\s+/,
                        /for\s+/,
                        /while\s+/,
                        /try:/,
                        /except\s+/,
                        /raise\s+/,
                        /return\s+/,
                    ];
                    pythonPatterns.forEach(pattern => {
                        const matches = content.match(new RegExp(pattern.source, 'g'));
                        if (matches)
                            complexity += matches.length * 0.5;
                    });
                    break;
            }
            // Add based on file size
            complexity += Math.log(lines.length) * 0.3;
            return Math.min(Math.round(complexity * 10) / 10, 10); // Cap at 10
        }
        catch (error) {
            console.warn(`Failed to estimate complexity for ${filePath}:`, error);
            return 1;
        }
    }
    async getProjectStructure() {
        if (!this.workspaceRoot) {
            return {};
        }
        try {
            const structure = {
                root: this.workspaceRoot,
                files: [],
                directories: [],
                size: 0,
            };
            const scanDir = async (dirPath, depth = 0) => {
                if (depth > 5)
                    return null; // Limit depth for performance
                const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
                const dirInfo = {
                    name: path.basename(dirPath),
                    path: dirPath,
                    files: [],
                    subdirectories: [],
                };
                for (const entry of entries) {
                    const fullPath = path.join(dirPath, entry.name);
                    if (entry.isDirectory()) {
                        // Skip common excluded directories
                        if (['node_modules', '.git', 'dist', 'build', 'out', 'target'].includes(entry.name)) {
                            continue;
                        }
                        const subDir = await scanDir(fullPath, depth + 1);
                        if (subDir) {
                            dirInfo.subdirectories.push(subDir);
                        }
                    }
                    else if (entry.isFile()) {
                        try {
                            const stats = await fs.promises.stat(fullPath);
                            dirInfo.files.push({
                                name: entry.name,
                                path: fullPath,
                                size: stats.size,
                                modified: stats.mtime,
                                extension: path.extname(entry.name),
                            });
                        }
                        catch (error) {
                            // Skip files we can't stat
                        }
                    }
                }
                return dirInfo;
            };
            structure.rootDir = await scanDir(this.workspaceRoot);
            return structure;
        }
        catch (error) {
            console.warn('Failed to get project structure:', error);
            return {};
        }
    }
    async getLanguageDistribution() {
        const result = await this.scanProject();
        return result.stats.languages;
    }
    async getLargestFiles(count = 10) {
        const result = await this.scanProject();
        return result.files.sort((a, b) => b.size - a.size).slice(0, count);
    }
    async getMostRecentFiles(count = 10) {
        const result = await this.scanProject();
        return result.files.sort((a, b) => b.modified.getTime() - a.modified.getTime()).slice(0, count);
    }
    async getTestFiles() {
        const result = await this.scanProject();
        return result.files.filter(file => file.isTestFile);
    }
    async getConfigFiles() {
        const result = await this.scanProject();
        return result.files.filter(file => file.isConfigFile);
    }
    async getSourceFiles() {
        const result = await this.scanProject();
        return result.files.filter(file => !file.isTestFile && !file.isConfigFile && !file.isBinary && file.language !== undefined);
    }
    clearCache() {
        // Clear any cached data if needed
    }
}
exports.ProjectScanner = ProjectScanner;
//# sourceMappingURL=ProjectScanner.js.map