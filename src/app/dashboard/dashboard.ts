import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LoaderComponent } from '../shared/component/loader.component';
import { DashboardStats } from './models/dashboard.models';
import { DashboardService } from './services/dashboard-api.service';
import { DashboardCharts } from './components/dashboard-charts/dashboard-charts';
import { PendingAttendanceModal } from './components/pending-attendance-modal/pending-attendance-modal';
import { ToastService } from '../shared/services/toast.service';
import { AuthService } from '../auth/auth.service';
import { SchoolConfigService } from '../school/school-config.service';
import { CalendarService, WorkingDaysSummary } from '../calendar/holidays/calendar.service';
import { AttendanceApiService } from '../attendance/services/attendance-api.service';

function greetingFor(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [LoaderComponent, RouterLink, DecimalPipe, DatePipe, DashboardCharts, PendingAttendanceModal],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard implements OnInit {
  // Signals State Management
  stats = signal<DashboardStats | null>(null);
  isLoading = signal<boolean>(true);
  hasError = signal<boolean>(false);
  isPendingModalOpen = signal<boolean>(false);
  // Optional extra: if it can't be loaded the dashboard simply shows no strip.
  yearSummary = signal<WorkingDaysSummary | null>(null);
  teacherMissing = signal<number>(0);

  private dashboardService = inject(DashboardService);
  private attendanceApi = inject(AttendanceApiService);
  private calendarService = inject(CalendarService);
  private toast = inject(ToastService);
  protected auth = inject(AuthService);
  protected school = inject(SchoolConfigService);

  protected readonly isMockDashboard = inject(ActivatedRoute).snapshot.data['mockDashboard'] === true;
  protected readonly greeting = greetingFor(new Date().getHours());
  // "admin" is shown as "Admin" in the welcome line.
  protected readonly displayName = computed(() => {
    const name = this.auth.currentUser()?.trim();
    return name ? name.charAt(0).toUpperCase() + name.slice(1) : 'there';
  });

  ngOnInit(): void {
    this.fetchDashboardStats();
    this.calendarService.getSummary().subscribe({
      next: summary => this.yearSummary.set(summary),
      error: () => this.yearSummary.set(null),
    });
    // Teachers' attendance is an admin-only page, so only admins are told about gaps in it.
    if (this.auth.isAdmin() && !this.isMockDashboard) {
      this.attendanceApi.getTeacherMissingDays().subscribe({
        next: m => this.teacherMissing.set(m.daysAttendanceMissing),
        error: () => this.teacherMissing.set(0),
      });
    }
  }

  fetchDashboardStats(): void {
    this.isLoading.set(true);
    this.hasError.set(false);

    this.dashboardService.getDashboardStats().subscribe({
      next: (data) => {
        this.stats.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.toast.show('Failed to load dashboard statistics. Please try again.', 'error');
        this.hasError.set(true);
        this.isLoading.set(false);
      }
    });
  }

  // Share of the school year's working days that have passed, kept within 0-100 for the progress bar.
  protected yearProgress(y: WorkingDaysSummary): number {
    if (y.workingDaysTotal <= 0) return 0;
    return Math.min(100, Math.max(0, Math.round((y.workingDaysElapsed / y.workingDaysTotal) * 100)));
  }

  openPendingModal(): void {
    const currentStats = this.stats();
    if (currentStats?.pendingClasses && currentStats.pendingClasses.length > 0) {
      this.isPendingModalOpen.set(true);
    }
  }

  closePendingModal(): void {
    this.isPendingModalOpen.set(false);
  }
}