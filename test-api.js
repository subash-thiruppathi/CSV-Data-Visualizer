const { GoogleGenerativeAI } = require('@google/generative-ai');

async function testGeminiAPI() {
  const apiKey = 'AIzaSyB74wnr3VJV5bp8UnsD-RwPXLGEzLuLU0I';
  const sampleData = `slNo,chitRefNo,totalAmount,amount,description,creditDue,bankCharges,branchName,chitStatus,creditDate,ecCharges,incidentalCharges,vcCharges,payFromInstallment,payToInstallment,toMonthInstallmentDate,fromMonthInstallmentDate,penalty,customer_name,customer_contact,customer_userId
1,FT101W C 31,2353,110,For Chit no : FT101W C 31,-30.50,0.00,CHIKKADAPALLI,NPS,19/08/2025,0.00,0.00,0.00,6,6,23-Aug-2025,23-Aug-2025,0,Customer 1,9849264201,61681
2,FT102W C 32,2406,120,For Chit no : FT102W C 32,-31.00,0.00,CHIKKADAPALLI,NPS,19/08/2025,0.00,0.00,0.00,6,6,23-Aug-2025,23-Aug-2025,0,Customer 2,9849264202,61682
3,FT103W C 33,2459,130,For Chit no : FT103W C 33,-31.50,0.00,CHIKKADAPALLI,NPS,19/08/2025,0.00,0.00,0.00,6,6,23-Aug-2025,23-Aug-2025,0,Customer 3,9849264203,61683
4,FT104W C 34,2512,140,For Chit no : FT104W C 34,-32.00,0.00,CHIKKADAPALLI,NPS,19/08/2025,0.00,0.00,0.00,6,6,23-Aug-2025,23-Aug-2025,0,Customer 4,9849264204,61684`;

  const analysisQuery = 'Show the total amount by branch';

  const promptText = `You are a data analysis assistant. Given the following CSV data sample and user request, generate JavaScript code that creates an analysisResult object.

CSV Data Sample (first 5 rows):
${sampleData}

User Request: ${analysisQuery}

Requirements:
- Choose the most appropriate visualization type based on the analysis
- For numeric aggregations (sum, average, count), use 'count' type
- For comparisons between categories, use 'bar_chart'
- For trends over time, use 'line_chart'
- For detailed data inspection or pivot tables use 'table'
- Include meaningful labels and titles where appropriate
- Handle edge cases gracefully (empty data, missing values, etc.)

Generate JavaScript code that:
1. Parses the CSV data (available in the 'csvData' variable as an array of lines)
2. Performs the requested analysis
3. Creates an object called 'analysisResult' with this structure:

analysisResult = {
  type: 'bar_chart' | 'line_chart' | 'table' | 'count',
  data: <appropriate data structure>,
  config: <optional configuration object>
};

Data structure requirements by type:
- bar_chart: { labels: string[], values: number[], title?: string }
- line_chart: { labels: string[], values: number[], title?: string }
- table: { headers: string[], rows: any[][] }
- count: { value: number, label?: string }

Return ONLY the JavaScript code, no explanations or markdown formatting.`;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash-exp',
      generationConfig: {
        maxOutputTokens: 16000,
      }
    });

    console.log('Calling Gemini API...');
    const result = await model.generateContent(promptText);
    const response = await result.response;
    let code = response.text();

    console.log('\n=== RAW RESPONSE ===');
    console.log(code);

    // Clean up code
    code = code.replace(/```javascript\n?/g, '').replace(/```\n?/g, '').trim();

    console.log('\n=== CLEANED CODE ===');
    console.log(code);

    // Test execution
    const csvData = sampleData.split('\n');
    const executeCode = new Function('csvData', code + '\nreturn analysisResult;');
    const analysisResult = executeCode(csvData);

    console.log('\n=== ANALYSIS RESULT ===');
    console.log(JSON.stringify(analysisResult, null, 2));

  } catch (error) {
    console.error('Error:', error.message);
  }
}

testGeminiAPI();
