import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { AttendanceApiService } from '../../../attendance/services/attendance-api.service';
import { ClassSection } from '../../../attendance/models/attendance.models';
import { attendanceConcernText, normalizePhone, smsLink, whatsappLink } from '../../../messaging/utils/parent-message.util';
import { SchoolConfigService } from '../../../school/school-config.service';
import { ToastService } from '../../../shared/services/toast.service';
import { LoaderComponent } from '../../../shared/component/loader.component';
import { PagerComponent } from '../../../shared/component/pager.component';
import { createPaging } from '../../../shared/utils/paging.util';
import { AttendanceWatchService, GenderSummary, WatchReport, WatchStudent } from '../../services/attendance-watch.service';

const SCHOLARSHIP_KEY = 'scholarshipNote';

@Component({
  imports: [FormsModule, DatePipe, LoaderComponent, PagerComponent],
  selector: 'app-attendance-watch',
  styleUrl: './attendance-watch.scss',
  templateUrl: './attendance-watch.html',
})
export class AttendanceWatch implements OnInit {
  private api = inject(AttendanceWatchService);
  private attendanceApi = inject(AttendanceApiService);
  private toast = inject(ToastService);
  private sanitizer = inject(DomSanitizer);
  protected school = inject(SchoolConfigService);

  sections = signal<ClassSection[]>([]);
  sectionId = signal<number | null>(null);
  gender = signal<string>('');
  riskFilter = signal<'ALL' | 'HIGH'>('ALL');
  minPercent = signal<number>(this.school.lowAttendancePct() || 75);
  streakDays = signal<number>(3);

  report = signal<WatchReport | null>(null);
  loading = signal(true);
  failed = signal(false);

  shown = computed(() => {
    const r = this.report();
    if (!r) return [];
    return r.students.filter(s => this.riskFilter() === 'ALL' || s.risk === 'HIGH');
  });
  paging = createPaging(() => this.shown(), () => [this.riskFilter(), this.report()], 15);

  girls = computed(() => this.summary('F'));
  boys = computed(() => this.summary('M'));

  // Outreach dialog
  target = signal<WatchStudent | null>(null);
  message = signal('');
  addScholarship = signal(false);
  scholarshipNote = signal(localStorage.getItem(SCHOLARSHIP_KEY) ?? '');

  phone = computed(() => normalizePhone(this.target()?.mobileNo));
  whatsapp = computed<SafeUrl | null>(() => this.link(p => whatsappLink(p, this.fullMessage())));
  sms = computed<SafeUrl | null>(() => this.link(p => smsLink(p, this.fullMessage())));

  ngOnInit(): void {
    this.attendanceApi.getClassSections().subscribe({
      next: list => this.sections.set(list),
      error: () => this.sections.set([]),
    });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.api.get({
      classSectionId: this.sectionId(),
      gender: this.gender() || null,
      minPercent: this.minPercent(),
      streakDays: this.streakDays(),
    }).subscribe({
      next: r => {
        this.report.set(r);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.failed.set(true);
        this.toast.showError(err, 'Could not load the attendance watch list');
      },
    });
  }

  onSection(value: number | string | null): void {
    this.sectionId.set(value ? Number(value) : null);
    this.load();
  }

  onGender(value: string): void {
    this.gender.set(value);
    this.load();
  }

  onNumber(kind: 'min' | 'streak', value: number | string): void {
    const n = Math.round(Number(value));
    if (kind === 'min') this.minPercent.set(Math.min(100, Math.max(1, n || 75)));
    else this.streakDays.set(Math.min(30, Math.max(2, n || 3)));
    this.load();
  }

  private summary(gender: string): GenderSummary | null {
    return this.report()?.byGender.find(g => g.gender === gender) ?? null;
  }

  genderLabel(g: string | null): string {
    return g === 'F' ? 'Girl' : g === 'M' ? 'Boy' : g === 'O' ? 'Other' : '-';
  }

  // ---- parent outreach

  openMessage(s: WatchStudent): void {
    this.target.set(s);
    this.addScholarship.set(false);
    this.message.set(attendanceConcernText(s.name, s.streak, s.percent, this.school.schoolName()));
  }

  closeMessage(): void {
    this.target.set(null);
  }

  saveScholarship(value: string): void {
    this.scholarshipNote.set(value);
    localStorage.setItem(SCHOLARSHIP_KEY, value);
  }

  fullMessage(): string {
    const extra = this.addScholarship() ? this.scholarshipNote().trim() : '';
    return extra ? `${this.message()}\n\n${extra}` : this.message();
  }

  // The phone is digits only and the text is URL-encoded, so these links are safe to trust.
  private link(build: (phone: string) => string): SafeUrl | null {
    const p = this.phone();
    return p ? this.sanitizer.bypassSecurityTrustUrl(build(p)) : null;
  }
}
