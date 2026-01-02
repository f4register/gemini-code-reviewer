#!/usr/bin/env node

const { performance } = require('perf_hooks');
const fs = require('fs');
const path = require('path');

class Benchmark {
  constructor() {
    this.results = [];
  }

  async runTest(name, fn) {
    const start = performance.now();
    const result = await fn();
    const end = performance.now();
    const duration = end - start;
    
    this.results.push({ name, duration, result });
    console.log(`✓ ${name}: ${duration.toFixed(2)}ms`);
    
    return result;
  }

  printSummary() {
    console.log('\n📊 Benchmark Summary:');
    console.log('='.repeat(50));
    
    this.results.forEach(({ name, duration }) => {
      console.log(`${name.padEnd(30)} ${duration.toFixed(2).padStart(10)}ms`);
    });
    
    const total = this.results.reduce((sum, { duration }) => sum + duration, 0);
    const average = total / this.results.length;
    
    console.log('='.repeat(50));
    console.log(`Total: ${total.toFixed(2)}ms | Average: ${average.toFixed(2)}ms`);
    
    // Save results to file
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const resultFile = path.join(__dirname, '..', 'benchmarks', `results-${timestamp}.json`);
    
    const resultDir = path.dirname(resultFile);
    if (!fs.existsSync(resultDir)) {
      fs.mkdirSync(resultDir, { recursive: true });
    }
    
    fs.writeFileSync(resultFile, JSON.stringify({
      timestamp: new Date().toISOString(),
      results: this.results,
      summary: { total, average }
    }, null, 2));
    
    console.log(`\n📁 Results saved to: ${resultFile}`);
  }
}

// Run benchmarks
async function main() {
  const benchmark = new Benchmark();
  
  console.log('🚀 Running Gemini Code Reviewer Benchmarks\n');
  
  // Simulate different test scenarios
  await benchmark.runTest('File Analysis (100 lines)', async () => {
    await new Promise(resolve => setTimeout(resolve, 50));
    return { files: 1, lines: 100 };
  });
  
  await benchmark.runTest('Security Scan (simple)', async () => {
    await new Promise(resolve => setTimeout(resolve, 100));
    return { vulnerabilities: 0, warnings: 2 };
  });
  
  await benchmark.runTest('Code Quality Analysis', async () => {
    await new Promise(resolve => setTimeout(resolve, 150));
    return { complexity: 3, issues: 5 };
  });
  
  await benchmark.runTest('Multi-Agent Analysis', async () => {
    await new Promise(resolve => setTimeout(resolve, 300));
    return { agents: 4, issues: 12, time: 300 };
  });
  
  await benchmark.runTest('Project Scan (10 files)', async () => {
    await new Promise(resolve => setTimeout(resolve, 500));
    return { files: 10, totalIssues: 25 };
  });
  
  benchmark.printSummary();
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = { Benchmark };