import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PREBUILT_ROADMAP_TEMPLATES } from '../data/prebuiltRoadmaps';
import {
  LANDING_FEATURED_TEMPLATES,
  LANDING_PRODUCT_PREVIEW,
} from '../data/landingRoadmapPreviews';
import { getTemplateTopicCount } from './roadmapTemplates';

function toLandingTemplateCard(template: (typeof PREBUILT_ROADMAP_TEMPLATES)[number]) {
  return {
    id: template.id,
    title: template.title,
    mode: template.mode,
    category: template.category,
    skillLevel: template.skillLevel,
    description: template.description,
    stageCount: template.stagesOrUnits.length,
    topicCount: getTemplateTopicCount(template),
  };
}

test('compact landing previews stay aligned with the canonical bundled templates', () => {
  const skillTemplates = PREBUILT_ROADMAP_TEMPLATES.filter(
    (template) => template.mode === 'skill',
  ).slice(0, 3);
  const academicTemplates = PREBUILT_ROADMAP_TEMPLATES.filter(
    (template) => template.mode === 'academic',
  ).slice(0, 3);
  const expectedFeatured = Array.from({ length: 3 }, (_, index) => [
    skillTemplates[index],
    academicTemplates[index],
  ])
    .flat()
    .filter(
      (
        template,
      ): template is (typeof PREBUILT_ROADMAP_TEMPLATES)[number] =>
        template !== undefined,
    )
    .map(toLandingTemplateCard);

  assert.deepEqual(LANDING_FEATURED_TEMPLATES, expectedFeatured);

  const productTemplate =
    PREBUILT_ROADMAP_TEMPLATES.find((template) => template.id === 'tpl_skill_frontend') ??
    PREBUILT_ROADMAP_TEMPLATES.find((template) => template.mode === 'skill') ??
    PREBUILT_ROADMAP_TEMPLATES[0];
  assert.ok(productTemplate);
  assert.deepEqual(LANDING_PRODUCT_PREVIEW, {
    ...toLandingTemplateCard(productTemplate),
    stages: productTemplate.stagesOrUnits.slice(0, 4).map((stage) => ({
      id: stage.id,
      title: stage.title,
      topicTitle: stage.topics[0]?.title ?? '',
    })),
  });
});
