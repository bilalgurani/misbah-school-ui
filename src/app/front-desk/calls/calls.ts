import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../shared/services/toast.service';
import { LoaderComponent } from '../../shared/component/loader.component';
import { ConfirmDialogComponent } from '../../shared/component/confirm-dialog.component';
import { todayIso } from '../../shared/utils/date.util';
import { CallEntry, CallForm, FrontDeskService } from '../front-desk.service';

const blank = (): CallForm => ({ direction: 'IN', callerName: '', mobileNo: '', purpose: '', notes: '', followUpDate: null });

@Component({
  imports: [FormsModule, DatePipe, LoaderComponent, ConfirmDialogComponent],
  selector: 'app-calls',
  styleUrl: './calls.scss',
  templateUrl: './calls.html',
})
export class Calls implements OnInit {
  private api = inject(FrontDeskService);
  private toast = inject(ToastService);

  readonly today = todayIso();

  date = signal(todayIso());
  calls = signal<CallEntry[]>([]);
  followUps = signal<CallEntry[]>([]);
  loading = signal(true);
  form = signal<CallForm>(blank());
  isSaving = signal(false);
  deleting = signal<CallEntry | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getCalls(this.date()).subscribe({
      next: list => {
        this.calls.set(list);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.toast.showError(err, 'Failed to load the call log');
      },
    });
    this.api.getFollowUps().subscribe({ next: list => this.followUps.set(list), error: () => this.followUps.set([]) });
  }

  onDate(value: string): void {
    this.date.set(value);
    this.load();
  }

  patch(change: Partial<CallForm>): void {
    this.form.set({ ...this.form(), ...change });
  }

  add(): void {
    const f = this.form();
    if (!f.callerName.trim() || !f.purpose.trim()) {
      this.toast.show('Enter the caller\'s name and the purpose.', 'error');
      return;
    }
    this.isSaving.set(true);
    this.api.addCall({ ...f, callerName: f.callerName.trim(), purpose: f.purpose.trim(), followUpDate: f.followUpDate || null }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.form.set(blank());
        this.date.set(todayIso());
        this.load();
      },
      error: err => {
        this.isSaving.set(false);
        this.toast.showError(err, 'Could not save');
      },
    });
  }

  done(c: CallEntry): void {
    this.api.markDone(c.id).subscribe({ next: () => this.load(), error: err => this.toast.showError(err, 'Could not update') });
  }

  confirmDelete(): void {
    const c = this.deleting();
    this.deleting.set(null);
    if (!c) return;
    this.api.deleteCall(c.id).subscribe({ next: () => this.load(), error: err => this.toast.showError(err, 'Could not delete') });
  }
}
