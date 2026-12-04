// src/app/app.routes.ts
import { Routes } from '@angular/router';
import { StudentAttendance } from './attendance/components/student-attendance/student-attendance';
import { TeacherAttendance } from './attendance/components/teacher-attendance/teacher-attendance';
import { AddStudent } from './students/components/add-student/add-student';
import { AddTeacher } from './teachers/components/add-teacher/add-teacher';
import { AddTeachersBulk } from './teachers/components/add-teachers-bulk/add-teachers-bulk';
import { StudentDirectory } from './students/components/student-directory/student-directory';
import { TeacherDirectory } from './teachers/components/teacher-directory/teacher-directory';
import { Dashboard } from './dashboard/dashboard';
import { Login } from './auth/login/login';
import { ChangePassword } from './auth/change-password/change-password';
import { AuthGuards } from './auth/auth.guard';
import { Shell } from './shell/shell';
import { Register } from './auth/register/register';
import { UserManagement } from './user-management/user-management';
import { AcademicYears } from './academics/components/academic-years/academic-years';
import { PromoteStudents } from './academics/components/promote-students/promote-students';
import { StudentHistoryTab } from './academics/components/student-history-tab/student-history-tab';
import { ExitRecords } from './academics/components/exit-records/exit-records';
import { ClassManagement } from './classes/components/class-management/class-management';
import { AttendanceReportComponent } from './reports/components/attendance-report/attendance-report';
import { environment } from '../environments/environment';

export const routes: Routes = [
  // Public Route
  { 
    path: 'login', 
    component: Login, 
    canActivate: [AuthGuards.redirectIfAuthenticatedGuard] 
  },
  // Public admission form for parents; needs no login.
  { path: 'apply', loadComponent: () => import('./admission/apply/apply').then(m => m.Apply) },

  {
    path: '',
    component: Shell,
    canActivate: [AuthGuards.authGuard],   // guard runs once, on the parent
    canActivateChild: [AuthGuards.passwordChangeGuard, AuthGuards.moduleGuard],
    children: [
      {path: 'register', component: Register, canActivate: [AuthGuards.roleGuard('ADMIN')]},
      { path: 'change-password', component: ChangePassword },
      { path: 'profile', loadComponent: () => import('./profile/profile').then(m => m.Profile) },
      { path: 'help', loadComponent: () => import('./help/help').then(m => m.Help) },
      !environment.production && environment.mockDashboard
        ? { path: 'dashboard', loadChildren: () => import('./dashboard/dashboard-sample.routes').then(m => m.dashboardSampleRoutes) }
        : { path: 'dashboard', component: Dashboard },
      { path: 'reset-password', component: UserManagement, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'admin', component: Dashboard, canActivate: [AuthGuards.roleGuard('ADMIN')] },

      // Academic Management Routes
      { path: 'classes', component: ClassManagement, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'academic-years', component: AcademicYears, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'promote-students', component: PromoteStudents, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'students/history', component: StudentHistoryTab, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'students/:studentId/history', component: StudentHistoryTab, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'students/exit-history', component: ExitRecords, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      

      { path: 'students', component: StudentDirectory },
      { path: 'students/move', loadComponent: () => import('./students/components/move-students/move-students').then(m => m.MoveStudents) },
      { path: 'student-attendance', component: StudentAttendance },
      { path: 'students/add', component: AddStudent, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'students/edit/:id', component: AddStudent, canActivate: [AuthGuards.roleGuard('ADMIN')] },

      { path: 'teachers', component: TeacherDirectory, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'teacher-attendance', component: TeacherAttendance, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'teachers/add', component: AddTeacher, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'teachers/add-many', component: AddTeachersBulk, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'teachers/edit/:id', component: AddTeacher, canActivate: [AuthGuards.roleGuard('ADMIN')] },

      { path: 'financials', loadComponent: () => import('./financial/financial-ledger/financial-ledger').then(m => m.FinancialLedger), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'reports/attendance', component: AttendanceReportComponent, canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'reports/attendance/monthly', loadComponent: () => import('./reports/components/monthly-attendance-report/monthly-attendance-report').then(m => m.MonthlyAttendanceReport) },
      { path: 'reports/attendance/student', loadComponent: () => import('./reports/components/student-attendance-report/student-attendance-report').then(m => m.StudentAttendanceReport) },
      { path: 'reports/attendance/watch', loadComponent: () => import('./reports/components/attendance-watch/attendance-watch').then(m => m.AttendanceWatch) },

      { path: 'calendar/holidays', loadComponent: () => import('./calendar/holidays/holidays').then(m => m.Holidays) },
      { path: 'admin/audit-log', loadComponent: () => import('./admin-tools/audit-log/audit-log').then(m => m.AuditLog), canActivate: [AuthGuards.roleGuard('ADMIN')] },

      { path: 'students/import', loadComponent: () => import('./students/components/student-import/student-import').then(m => m.StudentImport), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'fees/setup', loadComponent: () => import('./fees/fee-setup/fee-setup').then(m => m.FeeSetup), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'fees/collect', loadComponent: () => import('./fees/fee-collection/fee-collection').then(m => m.FeeCollection), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'fees/receipt/:id', loadComponent: () => import('./fees/fee-receipt/fee-receipt').then(m => m.FeeReceipt), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'fees/dues', loadComponent: () => import('./fees/fee-dues/fee-dues').then(m => m.FeeDues), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'fees/demand-bill', loadComponent: () => import('./fees/demand-bill/demand-bill').then(m => m.DemandBillPage), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'admin/backup', loadComponent: () => import('./admin-tools/backup/backup').then(m => m.DatabaseBackup), canActivate: [AuthGuards.roleGuard('ADMIN')] },

      { path: 'leave/my', loadComponent: () => import('./leave/my-leave/my-leave').then(m => m.MyLeave) },
      { path: 'leave/requests', loadComponent: () => import('./leave/leave-approvals/leave-approvals').then(m => m.LeaveApprovals), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'leave/settings', loadComponent: () => import('./leave/leave-settings/leave-settings').then(m => m.LeaveSettings), canActivate: [AuthGuards.roleGuard('ADMIN')] },

      { path: 'timetable', loadComponent: () => import('./timetable/timetable-view/timetable-view').then(m => m.TimetableView) },
      { path: 'timetable/setup', loadComponent: () => import('./timetable/timetable-setup/timetable-setup').then(m => m.TimetableSetup), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'timetable/substitutions', loadComponent: () => import('./timetable/substitutions/substitutions').then(m => m.Substitutions), canActivate: [AuthGuards.roleGuard('ADMIN')] },

      { path: 'payroll', loadComponent: () => import('./payroll/payroll-runs/payroll-runs').then(m => m.PayrollRuns), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'payroll/staff', loadComponent: () => import('./payroll/payroll-staff/payroll-staff').then(m => m.PayrollStaff), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'payroll/payslips/:id', loadComponent: () => import('./payroll/payslips/payslips').then(m => m.Payslips), canActivate: [AuthGuards.roleGuard('ADMIN')] },

      { path: 'admission', loadComponent: () => import('./admission/admission-list/admission-list').then(m => m.AdmissionList), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'front-desk/visitors', loadComponent: () => import('./front-desk/visitors/visitors').then(m => m.Visitors), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'front-desk/calls', loadComponent: () => import('./front-desk/calls/calls').then(m => m.Calls), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'stock', loadComponent: () => import('./stock/stock').then(m => m.Stock), canActivate: [AuthGuards.roleGuard('ADMIN')] },

      { path: 'platform/modules', loadComponent: () => import('./platform/platform-modules/platform-modules').then(m => m.PlatformModules), canActivate: [AuthGuards.roleGuard('ADMIN'), AuthGuards.superAdminGuard] },

      { path: 'exams/setup', loadComponent: () => import('./exams/exam-setup/exam-setup').then(m => m.ExamSetup), canActivate: [AuthGuards.roleGuard('ADMIN')] },
      { path: 'exams/marks', loadComponent: () => import('./exams/marks-entry/marks-entry').then(m => m.MarksEntry) },
      { path: 'exams/results', loadComponent: () => import('./exams/exam-results/exam-results').then(m => m.ExamResults) },
      { path: 'exams/report-card', loadComponent: () => import('./exams/report-card/report-card').then(m => m.ReportCard) },

      { path: 'progress/assess', loadComponent: () => import('./progress/assessment-entry/assessment-entry').then(m => m.AssessmentEntry) },
      { path: 'progress/card', loadComponent: () => import('./progress/progress-card/progress-card').then(m => m.ProgressCard) },
      { path: 'progress/cards', loadComponent: () => import('./progress/class-cards/class-cards').then(m => m.ClassCards) },
      { path: 'progress/criteria', loadComponent: () => import('./progress/criteria-management/criteria-management').then(m => m.CriteriaManagement), canActivate: [AuthGuards.roleGuard('ADMIN')] },

      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: '**', redirectTo: 'dashboard' }
    ]
  },

  { path: '**', redirectTo: 'login' } 
];