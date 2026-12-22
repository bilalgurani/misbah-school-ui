import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { concatMap, from, Subscription, toArray } from 'rxjs';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { ClassDue, FeeDueRow, FeeService, FeeSummary } from '../fee.service';
import { MessagingService, NotificationConfig } from '../../messaging/messaging.service';
import { AttendanceApiService } from '../../attendance/services/attendance-api.service';
import { ClassSection } from '../../attendance/models/attendance.models';
import { ToastService } from '../../shared/services/toast.service';
import { PagerComponent } from '../../shared/component/pager.component';
import { LoaderComponent } from '../../shared/component/loader.component';
import { InrPipe } from '../utils/inr.pipe';
import { FeeDuesCharts } from './fee-dues-charts';
import { downloadCsv, toCsv } from '../../shared/utils/csv.util';
import { todayIso } from '../../shared/utils/date.util';
import { feeText, normalizePhone, smsLink, whatsappLink } from '../../messaging/utils/parent-message.util';

@Component({
  imports: [FormsModule, RouterLink, DatePipe, InrPipe, LoaderComponent, FeeDuesCharts, PagerComponent],
  selector: 'app-fee-dues',
  styleUrl: './fee-dues.scss',
  templateUrl: './fee-dues.html',
})
export class FeeDues implements OnInit {
  private feeService = inject(FeeService);
  private messaging = inject(MessagingService);
  private attendanceApi = inject(AttendanceApiService);
  private toast = inject(ToastService);
  private sanitizer = inject(DomSanitizer);

  summary = signal<FeeSummary | null>(null);
  config = signal<NotificationConfig | null>(null);
  classSections = signal<ClassSection[]>([]);
  dues = signal<FeeDueRow[]>([]);
  isLoading = signal<boolean>(true);

  classSectionId = signal<number | null>(null);
  overdueOnly = signal<boolean>(false);
  searchQuery = signal<string>('');

  removing = signal<FeeDueRow | null>(null);
  removeReason = '';
  isRemoving = signal(false);

  /** Waives what is still owed with a recorded discount, which can be removed again in Collect Fee. */
  confirmRemove(): void {
    const row = this.removing();
    const reason = this.removeReason.trim();
    if (!row || !reason) return;
    this.isRemoving.set(true);
    this.feeService.getStudentFees(row.studentId).pipe(
      concatMap(d => from(d.installments.filter(i => i.balance > 0))),
      concatMap(i => this.feeService.addAdjustment({
        studentId: row.studentId, installmentId: i.installmentId, kind: 'DISCOUNT',
        amount: i.balance, percent: null, reason,
      })),
      toArray(),
    ).subscribe({
      next: () => {
        this.isRemoving.set(false);
        this.removing.set(null);
        this.toast.show(`Pending fee removed for ${row.name}.`);
        this.reload();
      },
      error: err => {
        this.isRemoving.set(false);
        this.removing.set(null);
        this.toast.showError(err, 'Could not remove all of the pending fee');
        this.reload();
      },
    });
  }

  private reload(): void {
    this.feeService.getSummary().subscribe({ next: s => this.summary.set(s), error: () => undefined });
    // Step back a page if the only row on this one has just been removed.
    if (this.dues().length === 1 && this.page() > 1) this.page.update(p => p - 1);
    this.loadDues();
  }

  page = signal(1);
  pageSize = signal(25);
  total = signal(0);
  classTotals = signal<ClassDue[]>([]);
  private request?: Subscription;
  private searchTimer?: ReturnType<typeof setTimeout>;

  // Free click-to-send links that open the user's own WhatsApp / SMS app with the message filled in.
  quickLinks = computed(() => {
    const school = this.config()?.schoolName || 'School';
    const links = new Map<number, { whatsapp: SafeUrl; sms: SafeUrl }>();
    for (const d of this.dues()) {
      const phone = normalizePhone(d.mobileNo);
      if (!phone) continue;
      const text = feeText(d.name, d.balance, d.oldestDueDate, school);
      // The phone is digits only and the text is URL-encoded, so these links are safe to trust.
      links.set(d.studentId, {
        whatsapp: this.sanitizer.bypassSecurityTrustUrl(whatsappLink(phone, text)),
        sms: this.sanitizer.bypassSecurityTrustUrl(smsLink(phone, text)),
      });
    }
    return links;
  });

  ngOnInit(): void {
    this.feeService.getSummary().subscribe({
      next: (data) => this.summary.set(data),
      error: (err) => this.toast.showError(err, 'Failed to load fee summary'),
    });
    this.messaging.getConfig().subscribe({
      next: (data) => this.config.set(data),
      error: () => this.config.set(null),
    });
    this.attendanceApi.getClassSections().subscribe({
      next: (data) => this.classSections.set(data),
      error: (err) => this.toast.showError(err, 'Failed to load class sections'),
    });
    this.loadDues();
  }

  loadDues(): void {
    this.request?.unsubscribe();
    this.isLoading.set(true);
    this.request = this.feeService.getDuesPage(this.classSectionId(), this.overdueOnly(),
      this.searchQuery().trim(), this.page() - 1, this.pageSize()).subscribe({
      next: (data) => {
        this.dues.set(data.items);
        this.total.set(data.total);
        this.classTotals.set(data.classTotals);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.dues.set([]);
        this.total.set(0);
        this.classTotals.set([]);
        this.isLoading.set(false);
        this.toast.showError(err, 'Failed to load fee dues');
      },
    });
  }

  goTo(page: number): void {
    this.page.set(page);
    this.loadDues();
  }

  setPageSize(size: number): void {
    this.pageSize.set(size);
    this.goTo(1);
  }

  onSearch(value: string): void {
    this.searchQuery.set(value);
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.goTo(1), 300);
  }

  onSectionChange(value: number | null): void {
    this.classSectionId.set(value ? Number(value) : null);
    this.goTo(1);
  }

  onOverdueChange(value: boolean): void {
    this.overdueOnly.set(value);
    this.goTo(1);
  }

  /** Exports every matching student, not only the page on screen. */
  exportCsv(): void {
    this.feeService.getDues(this.classSectionId(), this.overdueOnly()).subscribe({
      next: all => this.downloadRows(all),
      error: err => this.toast.showError(err, 'Failed to export dues'),
    });
  }

  private downloadRows(all: FeeDueRow[]): void {
    const query = this.searchQuery().toLowerCase().trim();
    const rows = all.filter(d => !query || [d.name, d.fatherName, d.mobileNo, d.rollNo]
      .some(v => String(v ?? '').toLowerCase().includes(query)));
    if (rows.length === 0) {
      this.toast.show('No dues to export.', 'error');
      return;
    }
    const csv = toCsv([
      ['Name', 'Roll No', 'Class', 'Father Name', 'Mobile', 'Total', 'Paid', 'Balance', 'Overdue Amount', 'Oldest Due Date'],
      ...rows.map(d => [
        d.name, d.rollNo, d.className, d.fatherName, d.mobileNo,
        d.totalAmount, d.totalPaid, d.balance, d.overdueAmount, d.oldestDueDate,
      ]),
    ]);
    downloadCsv(`fee-dues-${todayIso()}.csv`, csv);
  }
}
