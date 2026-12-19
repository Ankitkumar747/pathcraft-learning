const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');
const lines = content.split('\n');

// Replace lines 585-643 (0-indexed: 584-642) with simplified version
// Line 585 (index 584): let generatedResult...
// Line 643 (index 642): return { questions: generatedResult.value, attempts: generatedResult.attempts };

const newLines = [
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

// Replace lines 585-643 (indices 584-642) with newLines
const before = lines.slice(0, 584);
const after = lines.slice(643);
const finalLines = before.concat(newLines).concat(after);

fs.writeFileSync('server.ts', finalLines.join('\n'));
console.log('Fixed successfully');