import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../shared/services/toast.service';
import { LoaderComponent } from '../../shared/component/loader.component';
import { ConfirmDialogComponent } from '../../shared/component/confirm-dialog.component';
import { todayIso } from '../../shared/utils/date.util';
import { FrontDeskService, Visitor, VisitorForm } from '../front-desk.service';

const blank = (): VisitorForm => ({ visitorName: '', mobileNo: '', purpose: '', meetingWith: '', people: 1, notes: '' });

@Component({
  imports: [FormsModule, DatePipe, LoaderComponent, ConfirmDialogComponent],
  selector: 'app-visitors',
  styleUrl: './visitors.scss',
  templateUrl: './visitors.html',
})
export class Visitors implements OnInit {
  private api = inject(FrontDeskService);
  private toast = inject(ToastService);

  date = signal(todayIso());
  visitors = signal<Visitor[]>([]);
  loading = signal(true);
  form = signal<VisitorForm>(blank());
  isSaving = signal(false);
  deleting = signal<Visitor | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getVisitors(this.date()).subscribe({
      next: list => {
        this.visitors.set(list);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.toast.showError(err, 'Failed to load the visitor book');
      },
    });
  }

  onDate(value: string): void {
    this.date.set(value);
    this.load();
  }

  patch(change: Partial<VisitorForm>): void {
    this.form.set({ ...this.form(), ...change });
  }

  inside(): number {
    return this.visitors().filter(v => !v.outTime).length;
  }

  add(): void {
    const f = this.form();
    if (!f.visitorName.trim() || !f.purpose.trim()) {
      this.toast.show('Enter the visitor\'s name and purpose.', 'error');
      return;
    }
    this.isSaving.set(true);
    this.api.addVisitor({ ...f, visitorName: f.visitorName.trim(), purpose: f.purpose.trim(), people: Number(f.people) || 1 }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.form.set(blank());
        if (this.date() !== todayIso()) this.date.set(todayIso());
        this.load();
      },
      error: err => {
        this.isSaving.set(false);
        this.toast.showError(err, 'Could not save');
      },
    });
  }

  out(v: Visitor): void {
    this.api.checkOut(v.id).subscribe({ next: () => this.load(), error: err => this.toast.showError(err, 'Could not mark out') });
  }

  confirmDelete(): void {
    const v = this.deleting();
    this.deleting.set(null);
    if (!v) return;
    this.api.deleteVisitor(v.id).subscribe({ next: () => this.load(), error: err => this.toast.showError(err, 'Could not delete') });
  }
}
