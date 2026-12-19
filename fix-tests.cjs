const fs = require('fs');

// Fix assessmentService.test.ts
let content = fs.readFileSync('server/assessmentService.test.ts', 'utf8');

// Replace all calls to startAssessment to handle new return type
// Pattern: const session = await service.startAssessment(...)
// Replace with: const { session } = await service.startAssessment(...)

content = content.replace(
  /const session = await service\.startAssessment\(/g,
  'const { session } = await service.startAssessment('
);

// Also fix the generationCalls assertions that check for 0 but now it's 1 due to the new return type
// Actually the generationCalls should still work the same way

fs.writeFileSync('server/assessmentService.test.ts', content);
console.log('Fixed assessmentService.test.ts');

// Fix roadmapDeletionService.test.ts
let content2 = fs.readFileSync('server/roadmapDeletionService.test.ts', 'utf8');

content2 = content2.replace(
  /const session = await assessmentService\.startAssessment\(/g,
  'const { session } = await assessmentService.startAssessment('
);

fs.writeFileSync('server/roadmapDeletionService.test.ts', content2);
console.log('Fixed roadmapDeletionService.test.ts');