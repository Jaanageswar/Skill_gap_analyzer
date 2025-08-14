using { employee as db } from '../db/schema';

service EmployeeService {

  // Project the main Employee entity and attach an action to it
  entity Employee as projection on db.Employee actions {
    action analyzeSkillGap() returns String;
  }

  // Other projected entities
  entity Skill              as projection on db.Skill;
  entity SuggestedCourse    as projection on db.SuggestedCourse;
  entity TrainingRecommendation as projection on db.TrainingRecommendation;

  // Global action to analyze all skill gaps
  action analyzeAllSkillGaps() returns String;

  // New action to add training recommendations to suggested courses
  action addTrainingRecommendationsToSuggestedCourses(employeeID: Integer, skillName: String) returns String;

  // Intelligent action to add personalized training recommendations
  action addIntelligentTrainingRecommendations(employeeID: Integer) returns String;

  // Action to mark course completion and update performance score
  action markCourseCompleted(suggestedCourseID: Integer) returns String;

  // RAG Chat action to handle AI queries with employee data
  action chatWithAI(userMessage: String) returns String;
}
