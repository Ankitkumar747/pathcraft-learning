import { deserializeTopicContentFromFirestore } from '../src/utils/topicContentSerialization';
import { Type } from '@google/genai';
import { getTopicLessonDomain, getTopicContentQualityFailure, type QualityFailureDetails, type TopicContentContext } from '../src/utils/topicContentQuality';

export const TOPIC_CONTENT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    lesson: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        description: { type: Type.STRING },
        learningObjectives: { type: Type.ARRAY, items: { type: Type.STRING } },
        prerequisites: { type: Type.ARRAY, items: { type: Type.STRING } },
        sections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              explanation: { type: Type.STRING },
              steps: { type: Type.ARRAY, items: { type: Type.STRING } },
              formula: { type: Type.STRING },
              table: {
                type: Type.OBJECT,
                properties: {
                  headers: { type: Type.ARRAY, items: { type: Type.STRING } },
                  rows: {
                    type: Type.ARRAY,
                    items: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                },
                required: ['headers', 'rows'],
              },
            },
            required: ['title', 'explanation'],
          },
        },
        commonMistakes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              mistake: { type: Type.STRING },
              correction: { type: Type.STRING },
              explanation: { type: Type.STRING },
            },
            required: ['mistake', 'correction', 'explanation'],
          },
        },
      },
      required: [
        'title',
        'description',
        'learningObjectives',
        'prerequisites',
        'sections',
        'commonMistakes',
      ],
    },
    overview: {
      type: Type.OBJECT,
      properties: {
        curiosityHook: { type: Type.STRING },
        introduction: { type: Type.STRING },
        detailedExplanation: { type: Type.STRING },
        importantConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['curiosityHook', 'introduction', 'detailedExplanation', 'importantConcepts'],
    },
    whyLearn: {
      type: Type.OBJECT,
      properties: {
        importance: { type: Type.STRING },
        knowledgeProvided: { type: Type.STRING },
        goalContribution: { type: Type.STRING },
        dependentFutureTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
        problemItSolves: { type: Type.STRING },
        whyItWasNeeded: { type: Type.STRING },
        whatIfMissing: { type: Type.STRING },
      },
      required: [
        'importance',
        'knowledgeProvided',
        'goalContribution',
        'dependentFutureTopics',
        'problemItSolves',
        'whyItWasNeeded',
        'whatIfMissing',
      ],
    },
    realLifeApplications: {
      type: Type.OBJECT,
      properties: {
        useCases: { type: Type.ARRAY, items: { type: Type.STRING } },
        industryApplications: { type: Type.STRING },
        projectExamples: { type: Type.STRING },
      },
      required: ['useCases', 'industryApplications', 'projectExamples'],
    },
    practicalExamples: {
      type: Type.OBJECT,
      properties: {
        isProgramming: { type: Type.BOOLEAN },
        examples: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              explanation: { type: Type.STRING },
              codeLanguage: { type: Type.STRING },
              codeSnippet: { type: Type.STRING },
              codeExplanation: { type: Type.STRING },
              expectedOutput: { type: Type.STRING },
              scenarioContext: { type: Type.STRING },
              workedSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['title', 'explanation'],
          },
        },
      },
      required: ['isProgramming', 'examples'],
    },
    studyMaterials: {
      type: Type.OBJECT,
      properties: {
        topicNotes: { type: Type.STRING },
        revisionPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['topicNotes', 'revisionPoints'],
    },
    practiceExercises: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          prompt: { type: Type.STRING },
          hint: { type: Type.STRING },
          sampleSolution: { type: Type.STRING },
        },
        required: ['title', 'prompt', 'hint', 'sampleSolution'],
      },
    },
  },
  required: [
    'lesson',
    'overview',
    'whyLearn',
    'realLifeApplications',
    'practicalExamples',
    'studyMaterials',
    'practiceExercises',
  ],
};

export function getTopicResponseSchema(context: TopicContentContext) {
  const domain = getTopicLessonDomain(context);
  if (domain !== 'programming' && domain !== 'data-structures') return TOPIC_CONTENT_SCHEMA;

  // Keep concurrent academic requests independent of programming requirements.
  const schema = structuredClone(TOPIC_CONTENT_SCHEMA);
  const example = schema.properties.practicalExamples.properties.examples.items;
  example.required.push('codeLanguage', 'codeSnippet', 'codeExplanation', 'expectedOutput');
  Object.assign(example.properties.codeExplanation, {
    description: 'Explain how the key lines produce the output in a separate sentence of at least 30 characters.',
    minLength: '30',
  });
  return schema;
}

export function withTopicSchema(prompt: string, schema = TOPIC_CONTENT_SCHEMA): string {
  return prompt + '\nResponse schema (uppercase type names):\n' + JSON.stringify(schema);
}

export class TopicContentQualityError extends Error {
  constructor() {
    super('Generated lesson did not meet the required quality checks.');
    this.name = 'TopicContentQualityError';
  }
}

export function parseTopicResponse(
  { raw, finish }: { raw?: string; finish?: string },
  provider: 'gemini' | 'groq',
  context: TopicContentContext,
): unknown {
  function reject(failedRule: string, details?: QualityFailureDetails): never {
    console.warn(JSON.stringify({ event: 'topic_content_quality_rejected', provider, failedRule, ...details }));
    throw new TopicContentQualityError();
  }

  if (finish === 'length' || finish === 'MAX_TOKENS') reject('response.truncated');
  if (finish && finish !== 'stop' && finish !== 'STOP') reject('response.incomplete');
  if (!raw?.trim()) reject('response.empty');
  const json = raw.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    reject(json.startsWith('{') && !json.endsWith('}') ? 'json.incomplete' : 'json.malformed');
  }
  let details: QualityFailureDetails | undefined;
  const failure = getTopicContentQualityFailure(value, context, {
    strictGenerated: true,
    onFailureDetails: (info) => { details = info; },
  });
  if (failure) reject(failure, details);
  // Validation also accepts persisted { cells } rows. The client expects arrays
  // before it can serialize the lesson for its cache.
  return deserializeTopicContentFromFirestore(value);
}
