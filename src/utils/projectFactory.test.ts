import { describe, expect, it } from "vitest";

import { buildProject, validateProject } from "@/utils/projectFactory";

describe("projectFactory", () => {
  it("creates a research project with default sections", () => {
    const project = buildProject("research_general_v1");
    expect(project.document.template).toBe("research_general_v1");
    expect(project.sections.length).toBeGreaterThan(1);
  });

  it("returns validation issues when abstract is empty", () => {
    const project = buildProject("technical_solution_v1");
    const issues = validateProject(project);
    expect(issues.some((issue) => issue.message.includes("摘要"))).toBe(true);
  });
});
