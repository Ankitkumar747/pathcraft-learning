const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');
const lines = content.split('\n');

// Find and remove the try/catch wrapper around callGeminiWithRetry in assessment service
// Lines 585-643 (0-indexed: 584-642)

let inTryBlock = false;
let tryStart = -1;
let tryEnd = -1;
let braceCount = 0;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  
  // Look for the start of the try block
  if (!inTryBlock && line.trim() === 'let generatedResult: GeminiRetryResult<import(\'./server/assessmentService\').GeneratedQuestion[]>;') {
    inTryBlock = true;
    tryStart = i;
    continue;
  }
  
  if (inTryBlock && line.trim() === 'try {') {
    tryStart = i;
    continue;
  }
  
  // Track braces to find the end of the catch block
  if (inTryBlock) {
    for (const ch of line) {
      if (ch === '{') braceCount++;
      if (ch === '}') braceCount--;
    }
    
    // When braceCount returns to 0 after the try block, we're at the end
    if (braceCount === 0 && line.trim() === '}') {
      // Check if next line is the return statement
      if (i + 1 < lines.length && lines[i + 1].trim().startsWith('return { questions: generatedResult.value')) {
        tryEnd = i + 1; // Include the return line
        break;
      }
    }
  }
}

console.log('tryStart:', tryStart);
console.log('tryEnd:', tryEnd);

if (tryStart >= 0 && tryEnd >= 0) {
  // Remove lines from tryStart to tryEnd
  const newLines = lines.slice(0, tryStart).concat(lines.slice(tryEnd + 1));
  
  // Now insert the simplified version at tryStart
  const simplified = [
    '        const generatedResult = await callGeminiWithRetry(async () => {',
    '          const response = await ai.models.generateContent({',
    '            model: MODEL_NAME,',
    '            contents: prompt,',
    '            config: {',
    '              systemInstruction:',
    '                \'You are an academic assessment designer. Return unambiguous 4-option multiple-choice questions with exact 0-based correctIndex and clear pedagogical explanations.\',',
    '              responseMimeType: \'application/json\',',
    '              responseSchema: {',
    '                type: Type.OBJECT,',
    '                properties: {',
    '                  questions: {',
    '                    type: Type.ARRAY,',
    '                    items: {',
    '                      type: Type.OBJECT,',
    '                      properties: {',
    '                        prompt: { type: Type.STRING },',
    '                        questionType: { type: Type.STRING },',
    '                        options: { type: Type.ARRAY, items: { type: Type.STRING } },',
    '                        correctIndex: { type: Type.INTEGER },',
    '                        explanation: { type: Type.STRING },',
    '                        conceptTag: { type: Type.STRING },',
    '                      },',
    '                      required: [',
    '                        \'prompt\',',
    '                        \'questionType\',',
    '                        \'options\',',
    '                        \'correctIndex\',',
    '                        \'explanation\',',
    '                        \'conceptTag\',',
    '                      ],',
    '                    },',
    '                  },',
    '                },',
    '              },',
    '            },',
    '          });',
    '          const parsed = safeJsonParse<{',
    '            questions: import(\'./server/assessmentService\').GeneratedQuestion[];',
    '          }>(response.text);',
    '          assertGeneratedShape(',
    '            isRecord(parsed) && Array.isArray(parsed.questions),',
    '            \'Assessment response did not match its schema.\',',
    '          );',
    '          return parsed.questions;',
    '        }, securityConfig.geminiMaxRetries);',
    '',
    '        return { questions: generatedResult.value, attempts: generatedResult.attempts };'
  ];
  
  const finalLines = newLines.slice(0, tryStart).concat(simplified).concat(newLines.slice(tryEnd + 1));
  fs.writeFileSync('server.ts', finalLines.join('\n'));
  console.log('Fixed successfully');
} else {
  console.log('Could not locate try block');
}