import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AttendanceApiService } from '../../attendance/services/attendance-api.service';
import { ClassSection } from '../../attendance/models/attendance.models';
import { ToastService } from '../../shared/services/toast.service';
import { LoaderComponent } from '../../shared/component/loader.component';
import { ConfirmDialogComponent } from '../../shared/component/confirm-dialog.component';
import { DemandBill, FeeInstallment, FeeService } from '../fee.service';
import { InrPipe } from '../utils/inr.pipe';
import { todayIso } from '../../shared/utils/date.util';

@Component({
  imports: [FormsModule, RouterLink, DatePipe, InrPipe, LoaderComponent, ConfirmDialogComponent],
  selector: 'app-demand-bill',
  styleUrl: './demand-bill.scss',
  templateUrl: './demand-bill.html',
})
export class DemandBillPage implements OnInit {
  private feeService = inject(FeeService);
  private attendanceApi = inject(AttendanceApiService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);

  sections = signal<ClassSection[]>([]);
  sectionId = signal<number | null>(null);
  studentId = signal<number | null>(null);
  bills = signal<DemandBill[]>([]);
  loading = signal(false);
  loaded = signal(false);

  installments = signal<FeeInstallment[]>([]);
  fineInstallmentId = signal<number | null>(null);
  fineMode = signal<'FLAT' | 'PERCENT'>('FLAT');
  fineValue = signal<number | null>(null);
  fineReason = signal('Late fee');
  confirmFine = signal(false);
  isSaving = signal(false);

  overdueInstallments = computed(() => {
    const today = todayIso();
    return this.installments().filter(i => i.dueDate < today);
  });

  ngOnInit(): void {
    this.attendanceApi.getClassSections().subscribe({
      next: list => this.sections.set(list),
      error: err => this.toast.showError(err, 'Failed to load classes'),
    });
    this.feeService.getInstallments().subscribe({
      next: list => this.installments.set(list),
      error: err => this.toast.showError(err, 'Failed to load installments'),
    });
    this.route.queryParamMap.subscribe(params => {
      const id = Number(params.get('studentId'));
      if (id > 0) {
        this.studentId.set(id);
        this.load();
      }
    });
  }

  onSection(value: number | string | null): void {
    this.sectionId.set(value ? Number(value) : null);
    this.studentId.set(null);
    this.bills.set([]);
    this.loaded.set(false);
  }

  load(): void {
    if (!this.studentId() && !this.sectionId()) {
      this.toast.show('Choose a class.', 'error');
      return;
    }
    this.loading.set(true);
    this.feeService.getDemandBills(this.studentId(), this.studentId() ? null : this.sectionId()).subscribe({
      next: list => {
        this.bills.set(list);
        this.loading.set(false);
        this.loaded.set(true);
      },
      error: err => {
        this.loading.set(false);
        this.toast.showError(err, 'Failed to load the bills');
      },
    });
  }

  billsWithDues(): DemandBill[] {
    return this.bills().filter(b => b.lines.length > 0);
  }

  print(): void {
    window.print();
  }

  askFine(): void {
    if (!this.fineInstallmentId() || !this.fineValue() || this.fineValue()! <= 0) {
      this.toast.show('Choose an overdue installment and enter the fine.', 'error');
      return;
    }
    this.confirmFine.set(true);
  }

  applyFine(): void {
    this.isSaving.set(true);
    this.feeService.applyLateFine({
      installmentId: this.fineInstallmentId()!,
      mode: this.fineMode(),
      value: Number(this.fineValue()),
      reason: this.fineReason().trim() || null,
    }).subscribe({
      next: result => {
        this.isSaving.set(false);
        this.confirmFine.set(false);
        this.toast.show(result.students === 0
          ? 'No student needed a fine (everyone has paid, or was already fined).'
          : `Fine added for ${result.students} student(s), total ${result.total}.`);
        if (this.loaded()) this.load();
      },
      error: err => {
        this.isSaving.set(false);
        this.confirmFine.set(false);
        this.toast.showError(err, 'Could not apply the fine');
      },
    });
  }
}
