namespace employee;

using { managed } from '@sap/cds/common';

// Simple enums for skill data
type SkillLevel : Integer enum {
  Beginner = 1;
  Basic = 2;
  Intermediate = 3;
  Advanced = 4;
  Expert = 5;
}

type SkillCategory : String enum {
  Technical = 'Technical';
  SoftSkills = 'Soft Skills';
  DomainKnowledge = 'Domain Knowledge';
}

entity Employee : managed {
  key ID                : Integer;
      name              : String;
      role              : String;
      performanceScore  : Integer;
      skills            : Composition of many Skill on skills.employee = $self;
      suggestedCourses  : Composition of many SuggestedCourse on suggestedCourses.employee = $self;
}

entity Skill : managed {
  key ID        : Integer;
      name      : String;
      level     : SkillLevel; // Using enum: 1-5
      category  : SkillCategory; // Using enum for categories
      employee  : Association to Employee;
}


entity SuggestedCourse : managed {
  key ID              : Integer;
      course          : Association to TrainingRecommendation;
      employee        : Association to Employee;
      isCompleted     : Boolean default false;
      completedAt     : DateTime;
      completionScore : Integer; // Score gained from completing this course
}

entity TrainingRecommendation : managed {
  key ID         : Integer;
      courseName : String;
      platform   : String;
      link       : String;
      skillName  : String;
}
