import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../shared/services/toast.service';
import { LoaderComponent } from '../../shared/component/loader.component';
import { ConfirmDialogComponent } from '../../shared/component/confirm-dialog.component';
import { InrPipe } from '../../fees/utils/inr.pipe';
import { PayrollEmployee, PayrollEmployeeRequest, PayrollService } from '../payroll.service';

interface Draft extends PayrollEmployeeRequest {
  id: number | null;
}

const blank = (): Draft => ({
  id: null, name: '', designation: '', mobileNo: '', joiningDate: null, basic: 0, allowances: 0, fixedDeductions: 0,
  bankDetails: '', active: true,
});

@Component({
  imports: [FormsModule, RouterLink, InrPipe, LoaderComponent, ConfirmDialogComponent],
  selector: 'app-payroll-staff',
  styleUrl: './payroll-staff.scss',
  templateUrl: './payroll-staff.html',
})
export class PayrollStaff implements OnInit {
  private api = inject(PayrollService);
  private toast = inject(ToastService);

  employees = signal<PayrollEmployee[]>([]);
  loading = signal(true);
  draft = signal<Draft | null>(null);
  isSaving = signal(false);
  deleting = signal<PayrollEmployee | null>(null);
  importing = signal(false);

  monthlyTotal = computed(() => this.employees().filter(e => e.active)
    .reduce((sum, e) => sum + e.basic + e.allowances - e.fixedDeductions, 0));

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getEmployees().subscribe({
      next: list => {
        this.employees.set(list);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.toast.showError(err, 'Failed to load staff');
      },
    });
  }

  net(e: { basic: number; allowances: number; fixedDeductions: number }): number {
    return e.basic + e.allowances - e.fixedDeductions;
  }

  add(): void {
    this.draft.set(blank());
  }

  edit(e: PayrollEmployee): void {
    this.draft.set({
      id: e.id, name: e.name, designation: e.designation ?? '', mobileNo: e.mobileNo ?? '', joiningDate: e.joiningDate,
      basic: e.basic, allowances: e.allowances, fixedDeductions: e.fixedDeductions, bankDetails: e.bankDetails ?? '',
      active: e.active,
    });
  }

  patch(change: Partial<Draft>): void {
    const d = this.draft();
    if (d) this.draft.set({ ...d, ...change });
  }

  save(): void {
    const d = this.draft();
    if (!d) return;
    if (!d.name.trim()) {
      this.toast.show('Enter the name.', 'error');
      return;
    }
    const body: PayrollEmployeeRequest = {
      name: d.name.trim(), designation: d.designation?.trim() || null, mobileNo: d.mobileNo?.trim() || null,
      joiningDate: d.joiningDate || null, basic: Number(d.basic) || 0, allowances: Number(d.allowances) || 0,
      fixedDeductions: Number(d.fixedDeductions) || 0, bankDetails: d.bankDetails?.trim() || null, active: d.active,
    };
    this.isSaving.set(true);
    const call = d.id ? this.api.updateEmployee(d.id, body) : this.api.createEmployee(body);
    call.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.draft.set(null);
        this.load();
      },
      error: err => {
        this.isSaving.set(false);
        this.toast.showError(err, 'Could not save');
      },
    });
  }

  importTeachers(): void {
    this.importing.set(true);
    this.api.importTeachers().subscribe({
      next: result => {
        this.importing.set(false);
        this.toast.show(result.added === 0 ? 'All active teachers are already here.' : `${result.added} teacher(s) added. Now enter their salaries.`);
        this.load();
      },
      error: err => {
        this.importing.set(false);
        this.toast.showError(err, 'Could not add teachers');
      },
    });
  }

  confirmDelete(): void {
    const e = this.deleting();
    this.deleting.set(null);
    if (!e) return;
    this.api.deleteEmployee(e.id).subscribe({
      next: () => this.load(),
      error: err => this.toast.showError(err, 'Could not delete'),
    });
  }
}
