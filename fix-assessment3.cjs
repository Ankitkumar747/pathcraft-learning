const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

// Find the assessment service block and replace the try/catch pattern
const searchPattern = /let generatedResult: GeminiRetryResult<import\('\.\/server\/assessmentService'\)\.GeneratedQuestion\[\]>\;\s*try \{\s*generatedResult = await callGeminiWithRetry\(async \(\) => \{[\s\S]*?\}\);\s*\} catch \(err\) \{\s*if \(err instanceof GeminiRetryError\) \{\s*throw new AssessmentServiceError\([\s\S]*?\}\);[\s\S]*?\}\s*\}\s*return \{ questions: generatedResult\.value, attempts: generatedResult\.attempts \};/;

const replacement = `const generatedResult = await callGeminiWithRetry(async () => {
            const response = await ai.models.generateContent({
              model: MODEL_NAME,
              contents: prompt,
              config: {
                systemInstruction:
                  'You are an academic assessment designer. Return unambiguous 4-option multiple-choice questions with exact 0-based correctIndex and clear pedagogical explanations.',
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    questions: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          prompt: { type: Type.STRING },
                          questionType: { type: Type.STRING },
                          options: { type: Type.ARRAY, items: { type: Type.STRING } },
                          correctIndex: { type: Type.INTEGER },
                          explanation: { type: Type.STRING },
                          conceptTag: { type: Type.STRING },
                        },
                        required: [
                          'prompt',
                          'questionType',
                          'options',
                          'correctIndex',
                          'explanation',
                          'conceptTag',
                        ],
                      },
                    },
                  },
                },
              },
            });
            const parsed = safeJsonParse<{
              questions: import('./server/assessmentService').GeneratedQuestion[];
            }>(response.text);
            assertGeneratedShape(
              isRecord(parsed) && Array.isArray(parsed.questions),
              'Assessment response did not match its schema.',
            );
            return parsed.questions;
          }, securityConfig.geminiMaxRetries);

        return { questions: generatedResult.value, attempts: generatedResult.attempts };`;

if (searchPattern.test(content)) {
  content = content.replace(searchPattern, replacement);
  fs.writeFileSync('server.ts', content);
  console.log('Replaced successfully');
} else {
  console.log('Pattern not found');
}