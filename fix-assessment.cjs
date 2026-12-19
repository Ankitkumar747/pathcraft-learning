const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

const oldCode = `  const assessmentService =
    dependencies.assessmentService ||
    new AssessmentService(
      firestore!,
      async (input: AssessmentGenerationInput): Promise<GenerateQuestionsResult> => {
        const ai = aiClientFactory();
        const prompt = \`Create a rigorous \${input.questionCount}-question assessment for the topic "\${input.topicTitle.slice(0, 180)}".\`;
Subtopics: \${input.subtopics.slice(0, 10).join(', ')}.
Learning Objectives: \${input.learningObjectives.slice(0, 8).join('; ')}.

Include a balanced mix of multiple-choice conceptual, scenario-based, and practical application questions. Each question must have exactly four distinct options, a valid 0-based correctIndex, a clear explanation, and a concise conceptTag.\`;

        let generatedResult: GeminiRetryResult<import('./server/assessmentService').GeneratedQuestion[]>;
        try {
          generatedResult = await callGeminiWithRetry(async () => {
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
        } catch (err) {
          if (err instanceof GeminiRetryError) {
            throw new AssessmentServiceError(
              formatGeminiError(err.lastError).message,
              formatGeminiError(err.lastError).status,
            );
          }
          const formatted = formatGeminiError(err);
          throw new AssessmentServiceError(formatted.message, formatted.status);
        }

        return { questions: generatedResult.value, attempts: generatedResult.attempts };
      },
    );`;

const newCode = `  async function generateAssessmentQuestions(input: AssessmentGenerationInput): Promise<GenerateQuestionsResult> {
    const ai = aiClientFactory();
    const prompt = \`Create a rigorous \${input.questionCount}-question assessment for the topic "\${input.topicTitle.slice(0, 180)}".\`;
Subtopics: \${input.subtopics.slice(0, 10).join(', ')}.
Learning Objectives: \${input.learningObjectives.slice(0, 8).join('; ')}.

Include a balanced mix of multiple-choice conceptual, scenario-based, and practical application questions. Each question must have exactly four distinct options, a valid 0-based correctIndex, a clear explanation, and a concise conceptTag.\`;

    try {
      const result = await callGeminiWithRetry(async () => {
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
      return { questions: result.value, attempts: result.attempts };
    } catch (err) {
      if (err instanceof GeminiRetryError) {
        throw new AssessmentServiceError(
          formatGeminiError(err.lastError).message,
          formatGeminiError(err.lastError).status,
        );
      }
      const formatted = formatGeminiError(err);
      throw new AssessmentServiceError(formatted.message, formatted.status);
    }
  }

  const assessmentService =
    dependencies.assessmentService ||
    new AssessmentService(firestore!, generateAssessmentQuestions);`;

if (content.includes(oldCode)) {
  content = content.replace(oldCode, newCode);
  fs.writeFileSync('server.ts', content);
  console.log('Replaced successfully');
} else {
  console.log('Old code not found');
  // Debug: find the assessmentService line
  const idx = content.indexOf('const assessmentService =');
  if (idx >= 0) {
    console.log('Found at:', idx);
    console.log(content.substring(idx, idx + 5000));
  }
}