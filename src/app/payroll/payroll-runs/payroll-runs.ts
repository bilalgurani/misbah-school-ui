import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../shared/services/toast.service';
import { LoaderComponent } from '../../shared/component/loader.component';
import { ConfirmDialogComponent } from '../../shared/component/confirm-dialog.component';
import { InrPipe } from '../../fees/utils/inr.pipe';
import { todayIso } from '../../shared/utils/date.util';
import { PayrollItem, PayrollRun, PayrollRunDetail, PayrollService } from '../payroll.service';

interface Edit {
  item: PayrollItem;
  bonus: number;
  otherDeductions: number;
  lopDays: number;
  remarks: string;
}

type Confirm = { message: string; label: string; tone: 'danger' | 'primary'; action: () => void };

const MODES = ['BANK', 'CASH', 'UPI', 'CHEQUE'];

@Component({
  imports: [FormsModule, RouterLink, DatePipe, InrPipe, LoaderComponent, ConfirmDialogComponent],
  selector: 'app-payroll-runs',
  styleUrl: './payroll-runs.scss',
  templateUrl: './payroll-runs.html',
})
export class PayrollRuns implements OnInit {
  private api = inject(PayrollService);
  private toast = inject(ToastService);

  readonly modes = MODES;

  runs = signal<PayrollRun[]>([]);
  loading = signal(true);
  month = signal<string>(todayIso().slice(0, 7));
  detail = signal<PayrollRunDetail | null>(null);
  detailLoading = signal(false);
  isSaving = signal(false);
  edit = signal<Edit | null>(null);
  confirm = signal<Confirm | null>(null);

  selected = signal<ReadonlySet<number>>(new Set());
  payMode = signal('BANK');
  payDate = signal(todayIso());

  isDraft = computed(() => this.detail()?.run.status === 'DRAFT');
  unpaid = computed(() => (this.detail()?.items ?? []).filter(i => !i.paidOn));
  totalNet = computed(() => (this.detail()?.items ?? []).reduce((s, i) => s + i.net, 0));

  ngOnInit(): void {
    this.loadRuns();
  }

  loadRuns(): void {
    this.loading.set(true);
    this.api.getRuns().subscribe({
      next: list => {
        this.runs.set(list);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.toast.showError(err, 'Failed to load payroll');
      },
    });
  }

  open(run: PayrollRun): void {
    this.detailLoading.set(true);
    this.selected.set(new Set());
    this.api.getRun(run.id).subscribe({
      next: d => {
        this.detail.set(d);
        this.detailLoading.set(false);
      },
      error: err => {
        this.detailLoading.set(false);
        this.toast.showError(err, 'Failed to open the payroll');
      },
    });
  }

  close(): void {
    this.detail.set(null);
    this.loadRuns();
  }

  create(): void {
    if (!this.month()) return;
    this.isSaving.set(true);
    this.api.createRun(this.month()).subscribe({
      next: d => {
        this.isSaving.set(false);
        this.detail.set(d);
        this.selected.set(new Set());
        this.loadRuns();
        this.toast.show('Payroll created. Review each person, then finalise.');
      },
      error: err => {
        this.isSaving.set(false);
        this.toast.showError(err, 'Could not create the payroll');
      },
    });
  }

  private apply(d: PayrollRunDetail): void {
    this.detail.set(d);
    this.selected.set(new Set());
    this.loadRuns();
  }

  openEdit(item: PayrollItem): void {
    this.edit.set({ item, bonus: item.bonus, otherDeductions: item.otherDeductions, lopDays: item.lopDays, remarks: item.remarks ?? '' });
  }

  patchEdit(change: Partial<Edit>): void {
    const e = this.edit();
    if (e) this.edit.set({ ...e, ...change });
  }

  saveEdit(): void {
    const e = this.edit();
    if (!e) return;
    this.isSaving.set(true);
    this.api.updateItem(e.item.id, {
      bonus: Number(e.bonus) || 0, otherDeductions: Number(e.otherDeductions) || 0, lopDays: Number(e.lopDays) || 0,
      remarks: e.remarks.trim() || null,
    }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.edit.set(null);
        this.reload();
      },
      error: err => {
        this.isSaving.set(false);
        this.toast.showError(err, 'Could not save');
      },
    });
  }

  private reload(): void {
    const d = this.detail();
    if (!d) return;
    this.api.getRun(d.run.id).subscribe({ next: x => this.apply(x), error: err => this.toast.showError(err, 'Failed to refresh') });
  }

  askRemove(item: PayrollItem): void {
    this.confirm.set({
      message: `Remove ${item.employeeName} from this month's payroll?`, label: 'Remove', tone: 'danger',
      action: () => this.api.deleteItem(item.id).subscribe({ next: () => this.reload(), error: err => this.toast.showError(err, 'Could not remove') }),
    });
  }

  askFinalize(): void {
    const d = this.detail();
    if (!d) return;
    this.confirm.set({
      message: `Finalise payroll for ${d.run.month}? Amounts can't be changed afterwards.`, label: 'Finalise', tone: 'primary',
      action: () => this.api.finalizeRun(d.run.id).subscribe({ next: x => this.apply(x), error: err => this.toast.showError(err, 'Could not finalise') }),
    });
  }

  askDeleteRun(): void {
    const d = this.detail();
    if (!d) return;
    const paid = d.items.filter(i => i.paidOn).length;
    const message = d.run.status === 'DRAFT'
      ? `Delete the draft payroll for ${d.run.month}? You can create it again.`
      : paid > 0
        ? `Delete the finalised payroll for ${d.run.month}? ${paid} salary payment(s) are marked as paid. They will be removed from the Accounts Ledger too. This cannot be undone.`
        : `Delete the finalised payroll for ${d.run.month}? All its payslips are removed. You can create it again.`;
    this.confirm.set({
      message, label: 'Delete', tone: 'danger',
      action: () => this.api.deleteRun(d.run.id).subscribe({ next: () => this.close(), error: err => this.toast.showError(err, 'Could not delete') }),
    });
  }

  runConfirm(): void {
    const c = this.confirm();
    this.confirm.set(null);
    c?.action();
  }

  toggle(id: number): void {
    this.selected.update(set => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  toggleAllUnpaid(): void {
    const ids = this.unpaid().map(i => i.id);
    this.selected.set(this.selected().size === ids.length ? new Set() : new Set(ids));
  }

  markPaid(): void {
    const d = this.detail();
    if (!d || this.selected().size === 0) return;
    this.isSaving.set(true);
    this.api.markPaid(d.run.id, [...this.selected()], this.payDate(), this.payMode()).subscribe({
      next: x => {
        this.isSaving.set(false);
        this.apply(x);
        this.toast.show('Marked as paid.');
      },
      error: err => {
        this.isSaving.set(false);
        this.toast.showError(err, 'Could not mark as paid');
      },
    });
  }

  monthLabel(month: string): string {
    const [y, m] = month.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }
}
