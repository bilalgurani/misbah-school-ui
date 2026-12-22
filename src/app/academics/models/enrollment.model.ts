export interface StudentEnrollment {
  id: number;
  studentId: number;
  academicYearId: number;
  classSectionId: number;
  rollNo: string;
  status: 'ACTIVE' | 'PROMOTED' | 'DETAINED' | 'LEFT' | 'TRANSFERRED_OUT';
  enrolledOn: string;
  statusUpdatedOn?: string;
  classSectionName?: string; 
  sectionName?: string;
  className?: string;
  name?: string;
  academicYearName?: string; 
}

export interface PromotionItemDto {
  studentId: number;
  currentEnrollmentId: number;
  targetClassSectionId: number | null;
  targetRollNo: string;
  outcome: 'PROMOTED' | 'DETAINED' | 'PASSED_OUT';
}

export interface PromotionRequestDto {
  targetAcademicYearId: number;
  items: PromotionItemDto[];
}

export interface SectionMove {
  studentId: number;
  targetClassSectionId: number;
  targetRollNo: string;
}