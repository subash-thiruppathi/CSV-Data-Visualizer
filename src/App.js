import React, { useState, useEffect, useRef } from 'react';
import { Bar, Line, Pie, Doughnut, Radar, PolarArea } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  RadialLinearScale,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { GoogleGenerativeAI } from '@google/generative-ai';
import * as XLSX from 'xlsx';
import './App.css';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  RadialLinearScale,
  Title,
  Tooltip,
  Legend
);

function App() {
  const [csvData, setCsvData] = useState(null);
  const [headers, setHeaders] = useState([]);
  const [previewRows, setPreviewRows] = useState([]);
  const [allRows, setAllRows] = useState([]);
  const [analysisQuery, setAnalysisQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [apiKey, setApiKey] = useState(process.env.REACT_APP_GEMINI_API_KEY || '');
  const [analysisCount, setAnalysisCount] = useState(0);
  const [showSuccess, setShowSuccess] = useState(false);
  const [viewMode, setViewMode] = useState('table'); // 'table' or 'chart'

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const fileExtension = file.name.split('.').pop().toLowerCase();

    if (fileExtension === 'csv') {
      // Handle CSV file
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target.result;
        const lines = text.split('\n').filter(line => line.trim());

        if (lines.length === 0) return;

        const headers = lines[0].split(',').map(h => h.trim());
        const previewRows = lines.slice(1, 6).map(line =>
          line.split(',').map(cell => cell.trim())
        );
        const allDataRows = lines.slice(1).map(line =>
          line.split(',').map(cell => cell.trim())
        );

        setHeaders(headers);
        setPreviewRows(previewRows);
        setAllRows(allDataRows);
        setCsvData(lines);
        setResult(null);
        setError(null);
      };
      reader.readAsText(file);
    } else if (fileExtension === 'xlsx' || fileExtension === 'xls') {
      // Handle Excel file
      const reader = new FileReader();
      reader.onload = (e) => {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });

        // Get first sheet
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];

        // Convert to CSV
        const csv = XLSX.utils.sheet_to_csv(worksheet);
        const lines = csv.split('\n').filter(line => line.trim());

        if (lines.length === 0) return;

        const headers = lines[0].split(',').map(h => h.trim());
        const previewRows = lines.slice(1, 6).map(line =>
          line.split(',').map(cell => cell.trim())
        );
        const allDataRows = lines.slice(1).map(line =>
          line.split(',').map(cell => cell.trim())
        );

        setHeaders(headers);
        setPreviewRows(previewRows);
        setAllRows(allDataRows);
        setCsvData(lines);
        setResult(null);
        setError(null);
      };
      reader.readAsArrayBuffer(file);
    }
  };

  const runAnalysis = async () => {
    if (!csvData || !analysisQuery.trim()) return;

    let currentApiKey = apiKey;
    if (!currentApiKey) {
      const key = prompt('Please enter your Google Gemini API key:');
      if (!key) return;
      currentApiKey = key;
      setApiKey(key);
    }

    setLoading(true);
    setLoadingStage('Planning analysis');
    setError(null);
    setResult(null);

    try {
      const sampleData = csvData.slice(0, 5).join('\n');

      const promptText = `You are a JavaScript code generator for data analysis. Your task is to generate ONLY executable JavaScript code, with NO explanations, NO markdown formatting, and NO text outside the code.

CSV Data Sample (first 5 rows):
${sampleData}

User Request: ${analysisQuery}

CRITICAL Requirements:
- Choose the most appropriate visualization type based on the analysis
- For numeric aggregations (sum, average, count), use 'count' type
- For comparisons between categories, use 'bar_chart'
- For trends over time, use 'line_chart'
- For parts of a whole or percentages, use 'pie_chart' or 'doughnut_chart'
- For comparing multiple variables, use 'radar_chart'
- For data distribution, use 'polar_area_chart'
- For detailed data inspection or pivot tables use 'table'
- Include meaningful labels and titles where appropriate
- Handle edge cases gracefully (empty data, missing values, etc.)

Generate JavaScript code that:
1. Parses the CSV data (available in the 'csvData' variable as an array of lines)
2. Performs the requested analysis
3. Creates a variable called 'analysisResult' (NOT a function) with this structure:

const analysisResult = {
  type: 'bar_chart' | 'line_chart' | 'pie_chart' | 'doughnut_chart' | 'radar_chart' | 'polar_area_chart' | 'table' | 'count',
  data: <appropriate data structure>,
  config: <optional configuration object>
};

Data structure requirements by type:
- bar_chart: { labels: string[], values: number[], title?: string }
- line_chart: { labels: string[], values: number[], title?: string }
- pie_chart: { labels: string[], values: number[], title?: string }
- doughnut_chart: { labels: string[], values: number[], title?: string }
- radar_chart: { labels: string[], values: number[], title?: string }
- polar_area_chart: { labels: string[], values: number[], title?: string }
- table: { headers: string[], rows: any[][] }
- count: { value: number, label?: string }

IMPORTANT INSTRUCTIONS:
1. Return ONLY executable JavaScript code
2. Do NOT include any explanations, comments, or text
3. Do NOT use markdown code blocks (no \`\`\`javascript or \`\`\`)
4. Do NOT wrap the code in a function
5. Write inline code that directly creates the analysisResult variable
6. The variable MUST be called exactly 'analysisResult'
7. Start your response with parsing the CSV data

Example format your code should follow:
const lines = csvData;
const headers = lines[0].split(',');
// ... your analysis logic ...
const analysisResult = { type: 'bar_chart', data: { labels: [...], values: [...], title: '...' } };

NOW GENERATE THE CODE:`;

      const genAI = new GoogleGenerativeAI(currentApiKey);
      const model = genAI.getGenerativeModel({
        model: 'gemini-2.0-flash-exp',
        generationConfig: {
          maxOutputTokens: 16000,
        }
      });

      const result = await model.generateContent(promptText);
      const response = await result.response;
      let code = response.text();

      // Clean up code - remove markdown formatting if present
      code = code.replace(/```javascript\n?/g, '').replace(/```\n?/g, '').replace(/```\n?/g, '').trim();

      // Remove any JSON output that might be appended after the code
      // Look for patterns like "}.{" or "}.\n{" which indicate JSON output after code
      const jsonOutputPattern = /\}\s*\.\s*\{[\s\S]*$/;
      if (jsonOutputPattern.test(code)) {
        code = code.replace(jsonOutputPattern, '}');
      }

      // Also remove standalone JSON blocks that start with just {
      const standaloneJsonPattern = /\}\s*;?\s*\n\s*\{[\s\S]*$/;
      if (standaloneJsonPattern.test(code)) {
        code = code.replace(standaloneJsonPattern, '};');
      }

      // Remove any const/let/var declarations of csvData from generated code
      code = code.replace(/(?:const|let|var)\s+csvData\s*=/g, 'csvData =');

      console.log('Cleaned Code:', code);

      setLoadingStage('Calculating results');

      // Execute the generated code in isolated scope
      let analysisResult;
      try {
        const executeCode = new Function('csvData', `
          ${code}
          return analysisResult;
        `);
        analysisResult = executeCode(csvData);
        console.log('Analysis Result:', analysisResult);
      } catch (execError) {
        console.error('Execution Error:', execError);
        throw new Error(`Code execution failed: ${execError.message}`);
      }

      // Validate result structure
      if (!analysisResult || !analysisResult.type || !analysisResult.data) {
        throw new Error('Invalid analysis result structure. Please try a different query.');
      }

      setResult(analysisResult);
      setAnalysisCount(prev => prev + 1);
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);

      // Create confetti effect
      createConfetti();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setLoadingStage('');
    }
  };

  const createConfetti = () => {
    for (let i = 0; i < 30; i++) {
      setTimeout(() => {
        const confetti = document.createElement('div');
        confetti.className = 'particle';
        confetti.style.left = Math.random() * 100 + '%';
        confetti.style.animationDelay = Math.random() * 2 + 's';
        confetti.style.background = `hsl(${Math.random() * 360}, 70%, 60%)`;
        document.body.appendChild(confetti);

        setTimeout(() => confetti.remove(), 4000);
      }, i * 50);
    }
  };

  const renderResult = () => {
    if (!result) return null;

    console.log('Rendering result with type:', result.type);
    console.log('Result data:', result.data);

    switch (result.type) {
      case 'count':
        return (
          <div className="count-display">
            <div className="count-value">{result.data.value}</div>
            {result.data.label && (
              <div className="count-label">{result.data.label}</div>
            )}
          </div>
        );

      case 'table':
        return (
          <div className="table-wrapper">
            <table className="result-table">
              <thead>
                <tr>
                  {result.data.headers.map((header, i) => (
                    <th key={i}>{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.data.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td key={j}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      case 'bar_chart':
        console.log('Rendering Bar chart with labels:', result.data.labels);
        console.log('Rendering Bar chart with values:', result.data.values);
        return (
          <div>
            <h3 style={{ marginBottom: '20px', textAlign: 'center', fontSize: '20px', fontWeight: '600', color: '#1e293b' }}>
              {result.data.title}
            </h3>
            <Bar
              data={{
                labels: result.data.labels,
                datasets: [{
                  label: 'Amount',
                  data: result.data.values,
                  backgroundColor: '#3b82f6',
                  borderColor: '#2563eb',
                  borderWidth: 1,
                  borderRadius: 4
                }]
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    display: false
                  },
                  title: {
                    display: false
                  },
                  tooltip: {
                    enabled: true,
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    titleFont: {
                      size: 14,
                      weight: 'bold'
                    },
                    bodyFont: {
                      size: 13
                    },
                    padding: 12,
                    cornerRadius: 8,
                    displayColors: true,
                    callbacks: {
                      label: function(context) {
                        return 'Amount: ' + context.parsed.y.toLocaleString();
                      }
                    }
                  }
                },
                scales: {
                  x: {
                    ticks: {
                      font: {
                        size: 12,
                        weight: '500'
                      },
                      color: '#475569'
                    },
                    grid: {
                      display: false
                    }
                  },
                  y: {
                    ticks: {
                      font: {
                        size: 12,
                        weight: '500'
                      },
                      color: '#475569',
                      callback: function(value) {
                        return value.toLocaleString();
                      }
                    },
                    grid: {
                      color: '#e2e8f0'
                    }
                  }
                }
              }}
            />
          </div>
        );

      case 'line_chart':
        return (
          <div>
            <h3 style={{ marginBottom: '20px', textAlign: 'center', fontSize: '20px', fontWeight: '600', color: '#1e293b' }}>
              {result.data.title}
            </h3>
            <Line
              data={{
                labels: result.data.labels,
                datasets: [{
                  label: 'Value',
                  data: result.data.values,
                  backgroundColor: 'rgba(59, 130, 246, 0.1)',
                  borderColor: '#3b82f6',
                  borderWidth: 2,
                  tension: 0.4,
                  fill: true,
                  pointBackgroundColor: '#3b82f6',
                  pointBorderColor: '#fff',
                  pointBorderWidth: 2,
                  pointRadius: 4,
                  pointHoverRadius: 6
                }]
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  title: { display: false },
                  tooltip: {
                    enabled: true,
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    titleFont: { size: 14, weight: 'bold' },
                    bodyFont: { size: 13 },
                    padding: 12,
                    cornerRadius: 8,
                    displayColors: true,
                    callbacks: {
                      label: function(context) {
                        return 'Value: ' + context.parsed.y.toLocaleString();
                      }
                    }
                  }
                },
                scales: {
                  x: {
                    ticks: {
                      font: { size: 12, weight: '500' },
                      color: '#475569'
                    },
                    grid: { display: false }
                  },
                  y: {
                    ticks: {
                      font: { size: 12, weight: '500' },
                      color: '#475569',
                      callback: function(value) {
                        return value.toLocaleString();
                      }
                    },
                    grid: { color: '#e2e8f0' }
                  }
                }
              }}
            />
          </div>
        );

      case 'pie_chart':
        return (
          <div>
            <h3 style={{ marginBottom: '20px', textAlign: 'center', fontSize: '20px', fontWeight: '600', color: '#1e293b' }}>
              {result.data.title}
            </h3>
            <Pie
              data={{
                labels: result.data.labels,
                datasets: [{
                  data: result.data.values,
                  backgroundColor: [
                    '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
                    '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16'
                  ],
                  borderColor: '#ffffff',
                  borderWidth: 3
                }]
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: {
                    display: true,
                    position: 'bottom',
                    labels: {
                      font: { size: 12, weight: '500' },
                      color: '#475569',
                      padding: 15,
                      usePointStyle: true,
                      pointStyle: 'circle'
                    }
                  },
                  title: { display: false },
                  tooltip: {
                    enabled: true,
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    titleFont: { size: 14, weight: 'bold' },
                    bodyFont: { size: 13 },
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                      label: function(context) {
                        const label = context.label || '';
                        const value = context.parsed || 0;
                        const total = context.dataset.data.reduce((a, b) => a + b, 0);
                        const percentage = ((value / total) * 100).toFixed(1);
                        return label + ': ' + value.toLocaleString() + ' (' + percentage + '%)';
                      }
                    }
                  }
                }
              }}
            />
          </div>
        );

      case 'doughnut_chart':
        return (
          <Doughnut
            data={{
              labels: result.data.labels,
              datasets: [{
                data: result.data.values,
                backgroundColor: [
                  '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
                  '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16'
                ],
                borderColor: '#ffffff',
                borderWidth: 2
              }]
            }}
            options={{
              responsive: true,
              maintainAspectRatio: true,
              plugins: {
                legend: {
                  display: true,
                  position: 'bottom'
                },
                title: {
                  display: !!result.data.title,
                  text: result.data.title || '',
                  font: { size: 16, weight: '600' }
                }
              }
            }}
          />
        );

      case 'radar_chart':
        return (
          <Radar
            data={{
              labels: result.data.labels,
              datasets: [{
                label: result.data.title || 'Data',
                data: result.data.values,
                backgroundColor: 'rgba(59, 130, 246, 0.2)',
                borderColor: '#3b82f6',
                borderWidth: 2,
                pointBackgroundColor: '#3b82f6',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: '#3b82f6'
              }]
            }}
            options={{
              responsive: true,
              maintainAspectRatio: true,
              plugins: {
                legend: { display: false },
                title: {
                  display: !!result.data.title,
                  text: result.data.title || '',
                  font: { size: 16, weight: '600' }
                }
              }
            }}
          />
        );

      case 'polar_area_chart':
        return (
          <PolarArea
            data={{
              labels: result.data.labels,
              datasets: [{
                data: result.data.values,
                backgroundColor: [
                  'rgba(59, 130, 246, 0.6)',
                  'rgba(16, 185, 129, 0.6)',
                  'rgba(245, 158, 11, 0.6)',
                  'rgba(239, 68, 68, 0.6)',
                  'rgba(139, 92, 246, 0.6)',
                  'rgba(236, 72, 153, 0.6)',
                  'rgba(20, 184, 166, 0.6)',
                  'rgba(249, 115, 22, 0.6)',
                  'rgba(99, 102, 241, 0.6)',
                  'rgba(132, 204, 22, 0.6)'
                ],
                borderColor: '#ffffff',
                borderWidth: 2
              }]
            }}
            options={{
              responsive: true,
              maintainAspectRatio: true,
              plugins: {
                legend: {
                  display: true,
                  position: 'bottom'
                },
                title: {
                  display: !!result.data.title,
                  text: result.data.title || '',
                  font: { size: 16, weight: '600' }
                }
              }
            }}
          />
        );

      default:
        return null;
    }
  };

  return (
    <div className="container">
      {loading && (
        <div className="progress-bar">
          <div className="progress-bar-fill"></div>
        </div>
      )}

      <h1>CSV Data Visualizer</h1>

      <div className="upload-section">
        <div className="file-input-wrapper">
          <label htmlFor="file-upload" className="btn">
            📂 Upload CSV or Excel File
          </label>
          <input
            id="file-upload"
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileUpload}
            style={{ display: 'none' }}
          />
        </div>
      </div>

      {previewRows.length > 0 && (
        <>
          <div className="toggle-container">
            <button
              className={`toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
            >
              📋 Table View
            </button>
            <button
              className={`toggle-btn ${viewMode === 'chart' ? 'active' : ''}`}
              onClick={() => setViewMode('chart')}
            >
              📊 Analysis View
            </button>
          </div>

          {viewMode === 'table' && (
            <div className="table-wrapper">
              <div style={{ marginBottom: '12px', color: '#64748b', fontSize: '14px', textAlign: 'right' }}>
                Showing {allRows.length} rows
              </div>
              <table className="preview-table">
                <thead>
                  <tr>
                    {headers.map((header, i) => (
                      <th key={i}>{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {allRows.map((row, i) => (
                    <tr key={i}>
                      {row.map((cell, j) => (
                        <td key={j}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {viewMode === 'chart' && (
            <div className="analysis-section">
            <h2>Analysis Request</h2>
            <textarea
              value={analysisQuery}
              onChange={(e) => setAnalysisQuery(e.target.value)}
              placeholder="Describe the analysis you want to run (e.g., 'Show the sum of sales by category', 'Plot revenue over time', 'Count the number of unique customers')"
            />
            <button className="btn" onClick={runAnalysis} disabled={loading}>
              {loading ? 'Running Analysis...' : 'Run Analysis'}
            </button>

            {error && (
              <div className="error-message">
                Error: {error}
              </div>
            )}
          </div>
          )}
        </>
      )}

      {loading && viewMode === 'chart' && (
        <div className="spinner-container">
          <div className="spinner"></div>
          <div className="spinner-label">{loadingStage}</div>
        </div>
      )}

      {result && !loading && viewMode === 'chart' && (
        <div className="result-container">
          {showSuccess && (
            <div style={{ textAlign: 'center', marginBottom: '20px' }}>
              <span className="success-badge">
                ✅ Analysis Complete!
              </span>
            </div>
          )}
          {renderResult()}
        </div>
      )}
    </div>
  );
}

export default App;
