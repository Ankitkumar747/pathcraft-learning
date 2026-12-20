import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LessonCodeBlock } from '../components/LessonCodeBlock';
import { buildTopicContentPrompt } from '../../server/topicContentPrompt';
import type { TopicContent } from '../types/models';
import {
  getExpectedCodeLanguage,
  getTopicLessonDomain,
  getTopicContentQualityFailure,
  isQualityTopicContent,
  type TopicContentContext,
} from './topicContentQuality';

function makeContent(subject: string, title: string, isProgramming = false): TopicContent {
  return {
    lesson: {
      title,
      description: `${title} explains a focused idea and how to apply it in ${subject}.`,
      learningObjectives: [
        `Explain the main mechanism behind ${title}.`,
        `Apply ${title} to a realistic ${subject} example.`,
      ],
      prerequisites: ['Recognize basic terms used in the subject.'],
      sections: [
        {
          title: `Core idea of ${title}`,
          explanation: `${title} describes a distinct mechanism. It connects the important parts, defines when each part applies, and lets a learner predict the result before using it in a real example.`,
          steps: ['Identify the input and relevant condition.', 'Apply the rule and check the resulting value.'],
        },
        {
          title: `How ${title} behaves`,
          explanation: `The behavior depends on the state of the input and the rule being applied. Follow each transition in order, then compare the result with the intended behavior in this ${subject} scenario.`,
          steps: ['Inspect the current state.', 'Apply the rule once and record the result.'],
        },
        {
          title: `Choosing when to use ${title}`,
          explanation: `Choose this approach when its stated condition matches the real requirement. Check the trade-off, communicate the outcome, and prefer a clearer alternative when it better fits the task.`,
        },
      ],
      commonMistakes: [
        {
          mistake: `Applying ${title} without checking the input condition first.`,
          correction: `Check the input and the relevant condition before applying ${title}.`,
          explanation: 'The condition determines which behavior is valid and prevents an incorrect conclusion.',
        },
      ],
    },
    overview: {
      curiosityHook: `How would a learner predict this ${subject} behavior before trying it?`,
      introduction: `${title} is a specific concept in ${subject}. It provides a rule for handling a defined situation.`,
      detailedExplanation: `${title} works by examining the current situation, applying a known rule, and producing a predictable result. Understanding each step helps learners choose a suitable implementation and explain its effect.`,
      importantConcepts: [
        `The condition that activates ${title}.`,
        `The result produced by ${title}.`,
      ],
    },
    whyLearn: {
      importance: `Understanding ${title} helps learners make a reliable decision in a real ${subject} task.`,
      knowledgeProvided: `The learner can explain the rule and predict its result in context.`,
      goalContribution: `This knowledge supports the learner's goal of applying ${subject} concepts independently.`,
      dependentFutureTopics: [],
      problemItSolves: `${title} addresses uncertainty about how a defined input or condition should be handled.`,
      whyItWasNeeded: `A consistent rule is needed so different cases produce predictable and explainable outcomes.`,
      whatIfMissing: `Without this rule, learners may choose inconsistent actions for the same situation.`,
    },
    realLifeApplications: {
      useCases: [
        `Use ${title} when a ${subject} application must process a concrete user or system scenario.`,
        `Apply ${title} when reviewing a result and deciding whether it matches the requirement.`,
      ],
      industryApplications: `${title} is useful in production ${subject} work when teams need predictable behavior and clear review criteria.`,
      projectExamples: `A small ${subject} project can demonstrate ${title} with normal and boundary cases.`,
    },
    practicalExamples: {
      isProgramming,
      examples: [
        {
          title: `${title} in a concrete case`,
          explanation: `This example applies ${title} to a realistic case and traces the important decision.`,
          ...(isProgramming
            ? {
                codeLanguage: 'Kotlin',
                codeSnippet:
                  'fun displayName(name: String?) {\n  val label = name?.let { it.trim() } ?: \"Guest\"\n  println(label)\n}',
                codeExplanation:
                  'The safe call enters let only for a non-null name, trim removes surrounding spaces, and Elvis returns Guest when the name is absent.',
                expectedOutput: 'Guest',
              }
            : {
                scenarioContext: `A team applies ${title} to a real ${subject} requirement and checks the resulting behavior.`,
              }),
          workedSteps: [
            'Check the input and identify which condition applies.',
            'Apply the concept, then verify the result against the requirement.',
          ],
        },
      ],
    },
    studyMaterials: {
      topicNotes: `${title} gives a clear method for handling a specific case. Check the condition, apply the rule, and verify that the result satisfies the requirement.`,
      revisionPoints: [
        `State what ${title} means in this lesson.`,
        'Identify the condition before applying the rule.',
        'Check the result against a concrete example.',
      ],
    },
    practiceExercises: [
      {
        title: `Explain ${title}`,
        prompt: `Describe the condition that makes ${title} useful and explain the result it produces in this example.`,
        hint: 'First identify the input condition, then state the rule and its result.',
        sampleSolution: `The condition is checked first. ${title} applies its rule to that case, and the result can then be compared with the requirement.`,
      },
      {
        title: `Apply the concept`,
        prompt: `Create a second ${subject} case for ${title} and explain how you would verify its result.`,
        hint: 'Choose a different input or condition and trace the rule one step at a time.',
        sampleSolution: `Use a distinct case, apply the same rule to its actual condition, and verify that the outcome meets the stated requirement.`,
      },
    ],
  };
}

const kotlinContext: TopicContentContext = {
  roadmapTitle: 'Kotlin Android Development',
  roadmapMode: 'skill',
  subjectOrSkill: 'Kotlin',
  skillLevel: 'Beginner',
  learningGoal: 'Build reliable Android applications',
  preferredLanguage: 'English',
  topicTitle: 'Kotlin Type System',
  subtopicTitle: 'Null Safety in Kotlin',
  subtopics: ['Nullable types', 'Safe calls', 'Elvis operator'],
  parentLearningObjectives: ['Understand the broad Kotlin type system.'],
};

test('accepts a Kotlin lesson with relevant null-safety concepts and code', () => {
  const content = makeContent('Kotlin', 'Null Safety in Kotlin', true);
  content.lesson!.sections[0].explanation =
    'A nullable type, such as String?, can hold null, while String cannot. Kotlin checks this distinction at compile time so code must handle absence explicitly before accessing a value.';
  content.lesson!.sections[1].title = 'Safe call, Elvis, and let';
  content.lesson!.sections[1].explanation =
    'The safe call operator ?. accesses a member only when its receiver exists. The Elvis operator ?: supplies a fallback for null, while ?.let runs a block only for a non-null value.';
  content.lesson!.sections[2].title = 'The not-null assertion';
  content.lesson!.sections[2].explanation =
    'The !! operator forces a nullable value into a non-null context. If the value is null at runtime, it throws NullPointerException, so prefer a safe call or an explicit fallback.';
  content.lesson!.commonMistakes[0] = {
    mistake: 'Using !! because a nullable value is expected to be present.',
    correction: 'Use ?. or ?: and handle the missing-value case explicitly.',
    explanation: 'The value can still be null at runtime, and !! converts that case into a crash.',
  };

  assert.equal(getExpectedCodeLanguage(kotlinContext), 'Kotlin');
  assert.equal(isQualityTopicContent(content, kotlinContext), true);
});

test('accepts valid JavaScript code without mistaking it for invalid TypeScript', () => {
  const context: TopicContentContext = {
    roadmapTitle: 'JavaScript Fundamentals',
    roadmapMode: 'skill',
    subjectOrSkill: 'JavaScript',
    skillLevel: 'Beginner',
    learningGoal: 'Build browser applications',
    preferredLanguage: 'English',
    topicTitle: 'JavaScript Values',
    subtopicTitle: 'Defaulting a missing value',
  };
  const content = makeContent('JavaScript', 'Defaulting a missing value', true);
  Object.assign(content.practicalExamples.examples[0], {
    codeLanguage: 'JavaScript',
    codeSnippet: 'const label = input || \"Guest\";\\nconsole.log(label);',
    codeExplanation: 'The OR operator chooses Guest when input is empty, and console.log prints the selected label.',
    expectedOutput: 'Guest',
  });

  assert.equal(isQualityTopicContent(content, context), true);
});

test('accepts an academic networking lesson without forcing programming code', () => {
  const context: TopicContentContext = {
    roadmapTitle: 'Computer Networks',
    roadmapMode: 'academic',
    subjectOrSkill: 'Computer Networks',
    skillLevel: 'Academic',
    learningGoal: 'Understand network architecture',
    preferredLanguage: 'English',
    topicTitle: 'Network Models',
    subtopicTitle: 'OSI Model',
  };
  const content = makeContent('Computer Networks', 'The OSI Model');
  content.lesson!.sections[0].title = 'Seven layers and their roles';
  content.lesson!.sections[1].title = 'How data moves between layers';
  content.lesson!.sections[2].title = 'Encapsulation at the sender';
  content.practicalExamples.examples[0].scenarioContext =
    'When a browser requests a web page, each layer contributes its service as data moves toward the physical medium.';

  assert.equal(getTopicLessonDomain(context), 'networks');
  assert.equal(isQualityTopicContent(content, context), true);
});

test('accepts an academic theory lesson without invented programming examples', () => {
  const context: TopicContentContext = {
    roadmapTitle: 'Theoretical Computer Science',
    roadmapMode: 'academic',
    subjectOrSkill: 'Theoretical Computer Science',
    skillLevel: 'Academic',
    learningGoal: 'Understand formal models of computation',
    preferredLanguage: 'English',
    topicTitle: 'Automata Theory',
    subtopicTitle: 'Finite-State Machines',
  };
  const content = makeContent('Theoretical Computer Science', 'Finite-State Machines');
  content.lesson!.sections[0].title = 'States and transitions';
  content.lesson!.sections[1].title = 'Input strings and acceptance';
  content.lesson!.sections[2].title = 'Designing a machine for a language';
  content.practicalExamples.examples[0].scenarioContext =
    'A finite-state machine can model a turnstile that changes between locked and unlocked states after coin and push inputs.';

  assert.equal(getTopicLessonDomain(context), 'theory');
  assert.equal(isQualityTopicContent(content, context), true);
});

test('classifies SQL examples as DBMS content instead of generic programming', () => {
  const context: TopicContentContext = {
    roadmapTitle: 'Database Systems',
    roadmapMode: 'academic',
    subjectOrSkill: 'Database Management Systems',
    skillLevel: 'Academic',
    learningGoal: 'Query relational data',
    preferredLanguage: 'English',
    topicTitle: 'Relational Queries',
    subtopicTitle: 'SQL Inner Join',
  };
  const content = makeContent('Database Management Systems', 'SQL Inner Join');
  Object.assign(content.practicalExamples.examples[0], {
    codeLanguage: 'SQL',
    codeSnippet:
      'SELECT students.name, grades.score\\nFROM students\\nINNER JOIN grades ON grades.student_id = students.id;',
    codeExplanation:
      'The join matches each grade to its student by ID, and SELECT returns the requested name and score columns.',
    expectedOutput: 'name | score\\nAda | 95',
  });

  assert.equal(getTopicLessonDomain(context), 'dbms');
  assert.equal(getExpectedCodeLanguage(context), 'SQL');
  assert.equal(isQualityTopicContent(content, context), true);
});

test('accepts a mathematics lesson with a formula and worked numerical steps', () => {
  const context: TopicContentContext = {
    roadmapTitle: 'Algebra',
    roadmapMode: 'academic',
    subjectOrSkill: 'Mathematics',
    skillLevel: 'Academic',
    learningGoal: 'Solve quadratic equations',
    preferredLanguage: 'English',
    topicTitle: 'Quadratic Equations',
    subtopicTitle: 'Quadratic Formula',
  };
  const content = makeContent('Mathematics', 'The Quadratic Formula');
  content.lesson!.sections[0].formula = 'x = (-b ± √(b² - 4ac)) / 2a';
  content.lesson!.sections[0].explanation =
    'For an equation ax² + bx + c = 0, the quadratic formula finds its roots from the coefficients. The discriminant b² - 4ac determines whether the roots are real or complex.';
  content.practicalExamples.examples[0].workedSteps = [
    'For x² - 5x + 6 = 0, identify a = 1, b = -5, and c = 6.',
    'Compute the discriminant: (-5)² - 4(1)(6) = 1.',
    'Substitute into the formula to obtain x = 2 or x = 3.',
  ];

  assert.equal(getTopicLessonDomain(context), 'mathematics');
  assert.equal(isQualityTopicContent(content, context), true);
});

test('rejects TypeScript syntax mislabeled as Kotlin and generic fallback filler', () => {
  const wrongLanguage = makeContent('Kotlin', 'Null Safety in Kotlin', true);
  wrongLanguage.practicalExamples.examples[0].codeSnippet =
    'const name: string | null = null; console.log(name ?? \"Guest\");';
  assert.equal(isQualityTopicContent(wrongLanguage, kotlinContext), false);

  const genericFallback = makeContent('Kotlin', 'Null Safety in Kotlin', true);
  genericFallback.overview.detailedExplanation =
    'It helps solve a problem in this topic. Learn one rule at a time.';
  assert.equal(isQualityTopicContent(genericFallback, kotlinContext), false);

  const copiedObjective = makeContent('Kotlin', 'Null Safety in Kotlin', true);
  copiedObjective.lesson!.learningObjectives[0] =
    kotlinContext.parentLearningObjectives![0];
  assert.equal(isQualityTopicContent(copiedObjective, kotlinContext), false);

  const repeatedExercise = makeContent('Kotlin', 'Null Safety in Kotlin', true);
  repeatedExercise.practiceExercises[1].prompt = repeatedExercise.practiceExercises[0].prompt;
  assert.equal(isQualityTopicContent(repeatedExercise, kotlinContext), false);
});

test('renders generated code using its declared language and copy affordance', () => {
  const markup = renderToStaticMarkup(
    createElement(LessonCodeBlock, {
      code: 'val label = name?.let { it.trim() } ?: \"Guest\"',
      language: 'Kotlin',
      title: 'Safe call and Elvis operator',
    }),
  );

  assert.match(markup, /lesson-code-language\">Kotlin</);
  assert.match(markup, /Safe call and Elvis operator/);
  assert.match(markup, /Copy code/);
});

test('builds a lesson prompt from roadmap level, goal, language, and subtopic context', () => {
  const prompt = buildTopicContentPrompt({
    ...kotlinContext,
    preferredLanguage: 'Hindi',
  });

  assert.match(prompt, /Level: Beginner/);
  assert.match(prompt, /Goal: Build reliable Android applications/);
  assert.match(prompt, /Language: Hindi/);
  assert.match(prompt, /Code language: Kotlin/);
  assert.match(prompt, /Current: Null Safety in Kotlin/);
  assert.match(prompt, /250–450 words/);
  assert.match(prompt, /WHAT: Give a short precise conceptual explanation/);
  assert.match(prompt, /PRACTICE: Include exactly 2 focused exercises/);
  assert.match(prompt, /2–4 short revision points/);
  assert.doesNotMatch(prompt, /Roadmap:|Other subtopics/);
});

test('strict generated content applies concise lesson limits without invalidating cache validation', () => {
  const context: TopicContentContext = {
    roadmapTitle: 'Software Architecture',
    roadmapMode: 'academic',
    subjectOrSkill: 'Software Architecture',
    skillLevel: 'Academic',
    learningGoal: 'Understand design principles',
    preferredLanguage: 'English',
    topicTitle: 'Software Engineering',
    subtopicTitle: 'Basic Software Design Principles',
  };
  const content = makeContent('Software Architecture', 'Basic Software Design Principles');
  content.realLifeApplications.useCases = [
    'Use it during code reviews to identify hidden coupling.',
    'Use it when designing modules.',
    'Use it for a maintainable service.',
  ];
  content.practiceExercises.push({
    title: 'Extra exercise',
    prompt: 'Describe one additional use of the concept in a software project.',
    hint: 'Choose a concrete module and trace the responsibility.',
    sampleSolution: 'The module owns one responsibility and is easier to change independently.',
  });
  content.studyMaterials.revisionPoints = [
    'State the concept.',
    'Check the responsibility.',
    'Use the rule.',
    'Review the result.',
    'Avoid an extra concern.',
  ];

  assert.equal(getTopicContentQualityFailure(content, context), null);
  assert.equal(getTopicContentQualityFailure(content, context, { strictGenerated: true }), 'practiceExercises.concise');
});

// --- Regression tests for empty optional field handling (topicContentQuality fix) ---

test('accepts theoretical lesson with empty optional code fields', () => {
  const context: TopicContentContext = {
    roadmapTitle: 'Software Architecture',
    roadmapMode: 'academic',
    subjectOrSkill: 'Software Architecture',
    skillLevel: 'Academic',
    learningGoal: 'Understand design principles',
    preferredLanguage: 'English',
    topicTitle: 'Software Engineering',
    subtopicTitle: 'Basic Software Design Principles',
    subtopics: ['SOLID', 'DRY', 'KISS'],
    parentLearningObjectives: ['Understand core principles'],
  };
  const content = makeContent('Software Architecture', 'Basic Software Design Principles');
  // Override with empty optional code fields
  content.practicalExamples.isProgramming = false;
  content.practicalExamples.examples = [
    {
      title: 'Applying SRP',
      explanation: 'Each module should have one reason to change.',
      scenarioContext: '',
      codeSnippet: '',
      codeLanguage: '',
      codeExplanation: '',
      expectedOutput: '',
      workedSteps: [],
    },
  ];
  assert.equal(getTopicLessonDomain(context), 'theory');
  assert.equal(isQualityTopicContent(content, context), true);
});

test('accepts Basic Software Design Principles with persisted table row objects', () => {
  const context: TopicContentContext = {
    roadmapTitle: 'Software Architecture',
    roadmapMode: 'academic',
    subjectOrSkill: 'Software Architecture',
    skillLevel: 'Academic',
    learningGoal: 'Understand design principles',
    preferredLanguage: 'English',
    topicTitle: 'Software Engineering',
    subtopicTitle: 'Basic Software Design Principles',
    subtopics: ['SOLID', 'DRY', 'KISS'],
    parentLearningObjectives: ['Understand core principles'],
  };
  const content = makeContent('Software Architecture', 'Basic Software Design Principles');
  content.practicalExamples.isProgramming = false;
  content.lesson!.sections[0].table = {
    headers: ['Principle', 'Effect'],
    rows: [['SOLID', 'Clear responsibilities']],
  };
  const serialized = structuredClone(content) as unknown as Record<string, unknown>;
  const lesson = serialized.lesson as Record<string, unknown>;
  const sections = lesson.sections as Array<Record<string, unknown>>;
  sections[0].table = {
    headers: ['Principle', 'Effect'],
    rows: [
      { cells: ['SOLID', 'Clear responsibilities'] },
    ],
  };

  assert.equal(isQualityTopicContent(serialized, context), true);
});

test('accepts theoretical lesson with empty optional scenarioContext and workedSteps', () => {
  const context: TopicContentContext = {
    roadmapTitle: 'Computer Science Theory',
    roadmapMode: 'academic',
    subjectOrSkill: 'Theoretical Computer Science',
    skillLevel: 'Academic',
    learningGoal: 'Understand automata',
    preferredLanguage: 'English',
    topicTitle: 'Automata Theory',
    subtopicTitle: 'Finite-State Machines',
  };
  const content = makeContent('Theoretical Computer Science', 'Finite-State Machines');
  content.practicalExamples.isProgramming = false;
  content.practicalExamples.examples = [
    {
      title: 'FSM example',
      explanation: 'A turnstile is a classic FSM example.',
      scenarioContext: '',
      workedSteps: [],
    },
  ];
  assert.equal(getTopicLessonDomain(context), 'theory');
  assert.equal(isQualityTopicContent(content, context), true);
});

test('rejects programming lesson missing required code fields', () => {
  const context: TopicContentContext = {
    roadmapTitle: 'JavaScript Fundamentals',
    roadmapMode: 'skill',
    subjectOrSkill: 'JavaScript',
    skillLevel: 'Beginner',
    learningGoal: 'Build web apps',
    preferredLanguage: 'English',
    topicTitle: 'JavaScript Functions',
    subtopicTitle: 'Arrow Functions',
  };
  const content = makeContent('JavaScript', 'Arrow Functions', true);
  // Empty code fields should fail for programming content
  content.practicalExamples!.examples = [
    {
      title: 'Arrow function example',
      explanation: 'Arrow functions provide concise syntax.',
      codeSnippet: '',
      codeLanguage: 'JavaScript',
      codeExplanation: 'Arrow function syntax',
      expectedOutput: '42',
    },
  ];
  assert.equal(getExpectedCodeLanguage(context), 'JavaScript');
  assert.equal(isQualityTopicContent(content, context), false);
});

test('rejects programming lesson with invalid code syntax for declared language', () => {
  const context: TopicContentContext = {
    roadmapTitle: 'Python Basics',
    roadmapMode: 'skill',
    subjectOrSkill: 'Python',
    skillLevel: 'Beginner',
    learningGoal: 'Learn Python',
    preferredLanguage: 'English',
    topicTitle: 'Python Functions',
    subtopicTitle: 'Defining Functions',
  };
  const content = makeContent('Python', 'Defining Functions', true);
  content.practicalExamples!.examples = [
    {
      title: 'Python function',
      explanation: 'Define a function with def.',
      codeLanguage: 'Python',
      codeSnippet: 'function greet() { return "Hello"; }', // JavaScript syntax, not Python
      codeExplanation: 'Defines a greeting function.',
      expectedOutput: 'Hello',
    },
  ];
  assert.equal(getExpectedCodeLanguage(context), 'Python');
  assert.equal(isQualityTopicContent(content, context), false);
});

test('rejects lesson with empty mandatory educational sections', () => {
  const context: TopicContentContext = {
    roadmapTitle: 'Test Subject',
    roadmapMode: 'skill',
    subjectOrSkill: 'Test Subject',
    skillLevel: 'Beginner',
    learningGoal: 'Learn test subject',
    preferredLanguage: 'English',
    topicTitle: 'Test Topic',
  };
  const content = makeContent('Test Subject', 'Test Topic');
  // Empty mandatory fields
  content.lesson!.title = '';
  content.overview.introduction = '';
  content.whyLearn.importance = '';
  content.practiceExercises = [];
  assert.equal(isQualityTopicContent(content, context), false);
});

test('previously valid lesson content remains accepted', () => {
  // Re-verify the original passing test cases still work
  const kotlinContent = makeContent('Kotlin', 'Null Safety in Kotlin', true);
  kotlinContent.lesson!.sections[0].explanation =
    'A nullable type, such as String?, can hold null, while String cannot. Kotlin checks this distinction at compile time so code must handle absence explicitly before accessing a value.';
  kotlinContent.lesson!.sections[1].title = 'Safe call, Elvis, and let';
  kotlinContent.lesson!.sections[1].explanation =
    'The safe call operator ?. accesses a member only when its receiver exists. The Elvis operator ?: supplies a fallback for null, while ?.let runs a block only for a non-null value.';
  kotlinContent.lesson!.sections[2].title = 'The not-null assertion';
  kotlinContent.lesson!.sections[2].explanation =
    'The !! operator forces a nullable value into a non-null context. If the value is null at runtime, it throws NullPointerException, so prefer a safe call or an explicit fallback.';
  kotlinContent.lesson!.commonMistakes[0] = {
    mistake: 'Using !! because a nullable value is expected to be present.',
    correction: 'Use ?. or ?: and handle the missing-value case explicitly.',
    explanation: 'The value can still be null at runtime, and !! converts that case into a crash.',
  };

  assert.equal(getExpectedCodeLanguage(kotlinContext), 'Kotlin');
  assert.equal(isQualityTopicContent(kotlinContent, kotlinContext), true);
});
